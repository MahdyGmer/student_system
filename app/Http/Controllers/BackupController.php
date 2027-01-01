<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Inertia\Inertia;

class BackupController extends Controller
{
    public function index()
    {
        $backups = [];
        $backupDir = storage_path('app/backups');
        if (is_dir($backupDir)) {
            $files = [];
            foreach (['sqlite', 'zip'] as $ext) {
                $matches = glob($backupDir . "/*.$ext");
                if ($matches) $files = array_merge($files, $matches);
            }
            foreach ($files as $file) {
                $backups[] = [
                    'name' => basename($file),
                    'size' => filesize($file),
                    'date' => date('Y-m-d H:i:s', filemtime($file)),
                ];
            }
            rsort($backups);
        }

        return Inertia::render('Backup/Index', [
            'backups' => $backups,
        ]);
    }

    public function export()
    {
        if (auth()->user()->role !== 'admin') {
            return redirect()->back()->with('error', 'فقط المدير يمكنه تصدير قاعدة البيانات!');
        }

        $dbConnection = config('database.default');
        $filename = "backup_" . date('Y-m-d_H-i-s');

        Log::channel('daily')->info('Database export initiated', [
            'user_id' => auth()->id(),
            'user'    => auth()->user()?->name,
            'ip'      => request()->ip(),
        ]);
        if ($dbConnection === 'sqlite') {
            $dbPath = config('database.connections.sqlite.database');

            if (!file_exists($dbPath)) {
                return redirect()->back()->with('error', 'ملف قاعدة البيانات غير موجود!');
            }

            $imagesPath = Storage::disk('public')->path('students');
            $hasImages = is_dir($imagesPath) && count(glob($imagesPath . '/*')) > 0;

            if ($hasImages && class_exists('ZipArchive')) {
                $zipPath = sys_get_temp_dir() . '/' . $filename . '.zip';
                $zip = new \ZipArchive();
                if ($zip->open($zipPath, \ZipArchive::CREATE) === true) {
                    $zip->addFile($dbPath, 'database/database.sqlite');

                    $files = new \RecursiveIteratorIterator(
                        new \RecursiveDirectoryIterator($imagesPath),
                        \RecursiveIteratorIterator::LEAVES_ONLY
                    );
                    foreach ($files as $file) {
                        if (!$file->isDir()) {
                            $relativePath = 'storage/students/' . $file->getFilename();
                            $zip->addFile($file->getRealPath(), $relativePath);
                        }
                    }

                    $zip->close();

                    $this->cleanOldBackups(storage_path('app/backups'));

                    return response()->download($zipPath, $filename . '.zip', [
                        'Content-Type' => 'application/zip',
                    ])->deleteFileAfterSend(true);
                }
            }

            $this->cleanOldBackups(storage_path('app/backups'));

            return response()->download($dbPath, $filename . '.sqlite', [
                'Content-Type' => 'application/octet-stream',
            ]);
        }

        $dbName = config("database.connections.{$dbConnection}.database");
        $sqlFilename = $filename . '.sql';

        return new StreamedResponse(function () use ($dbName) {
            $handle = fopen('php://output', 'w');
            fwrite($handle, "-- School Management System Backup\n");
            fwrite($handle, "-- Database: $dbName\n");
            fwrite($handle, "-- Date: " . date('Y-m-d H:i:s') . "\n\n");
            fwrite($handle, "SET FOREIGN_KEY_CHECKS=0;\n\n");

            $tables = DB::select('SHOW TABLES');
            $key = "Tables_in_" . $dbName;

            foreach ($tables as $table) {
                $tableName = $table->$key;
                $createTable = DB::select("SHOW CREATE TABLE `$tableName`")[0];

                fwrite($handle, "-- Structure for table `$tableName`\n");
                fwrite($handle, "DROP TABLE IF EXISTS `$tableName`;\n");
                fwrite($handle, $createTable->{'Create Table'} . ";\n\n");

                $rows = DB::table($tableName)->get();

                if ($rows->count() > 0) {
                    fwrite($handle, "-- Dumping data for table `$tableName`\n");

                    foreach ($rows as $row) {
                        $row = (array) $row;
                        $columns = array_keys($row);
                        $values = array_map(function ($value) {
                            if (is_null($value)) return 'NULL';
                            return "'" . addslashes($value) . "'";
                        }, array_values($row));

                        fwrite($handle, "INSERT INTO `$tableName` (`" . implode('`, `', $columns) . "`) VALUES (" . implode(', ', $values) . ");\n");
                    }

                    fwrite($handle, "\n");
                }
            }

            fwrite($handle, "SET FOREIGN_KEY_CHECKS=1;\n");
            fclose($handle);
        }, 200, [
            'Content-Type' => 'application/sql',
            'Content-Disposition' => 'attachment; filename="' . $sqlFilename . '"',
        ]);
    }

    public function restore(Request $request)
    {
        if (auth()->user()->role !== 'admin') {
            return redirect()->back()->with('error', 'فقط المدير يمكنه استعادة قاعدة البيانات!');
        }

        $request->validate([
            'backup_file' => 'required|file|mimes:sqlite,db,zip|max:512000',
        ]);

        $dbPath = config('database.connections.sqlite.database');

        if (config('database.default') !== 'sqlite') {
            return redirect()->back()->with('error', 'الاستعادة مدعومة فقط لقاعدة بيانات SQLite.');
        }

        try {
            $file = $request->file('backup_file');
            $tempPath = $file->getPathname();
            $extension = $file->getClientOriginalExtension();

            Log::channel('daily')->info('Database restore initiated', [
                'user_id'   => auth()->id(),
                'user'      => auth()->user()?->name,
                'ip'        => request()->ip(),
                'file_name' => $file->getClientOriginalName(),
                'file_size' => $file->getSize(),
            ]);

            if ($extension === 'zip' && class_exists('ZipArchive')) {
                $extractDir = sys_get_temp_dir() . '/backup_restore_' . uniqid();
                $zip = new \ZipArchive();
                if ($zip->open($tempPath) !== true) {
                    return redirect()->back()->with('error', 'فشل فتح الملف المضغوط. قد يكون تالفاً.');
                }
                // منع Zip Slip: التحقق من عدم وجود مسارات نسبية في أسماء الملفات
                for ($i = 0; $i < $zip->numEntries; $i++) {
                    $name = $zip->getNameIndex($i);
                    if (str_contains($name, '..') || str_starts_with($name, '/')) {
                        $zip->close();
                        return redirect()->back()->with('error', 'ملف ZIP غير صالح — يحتوي على مسارات غير آمنة.');
                    }
                }
                $zip->extractTo($extractDir);
                $zip->close();

                $extractedDb = $extractDir . '/database/database.sqlite';
                $extractedImages = $extractDir . '/storage/students';

                if (!file_exists($extractedDb)) {
                    array_map('unlink', glob($extractDir . '/**/*'));
                    rmdir($extractDir);
                    return redirect()->back()->with('error', 'الملف المضغوط لا يحتوي على قاعدة بيانات صالحة.');
                }

                // Backup current database first
                $backupDir = storage_path('app/backups');
                if (!is_dir($backupDir)) {
                    mkdir($backupDir, 0755, true);
                }
                $preRestoreBackup = $backupDir . '/pre_restore_' . date('Y-m-d_H-i-s') . '.sqlite';
                copy($dbPath, $preRestoreBackup);

                // Restore database
                copy($extractedDb, $dbPath);

                // Restore images if present
                if (is_dir($extractedImages)) {
                    $imagesDest = Storage::disk('public')->path('students');
                    if (!is_dir($imagesDest)) {
                        mkdir($imagesDest, 0755, true);
                    }
                    foreach (glob($extractedImages . '/*') as $imgFile) {
                        copy($imgFile, $imagesDest . '/' . basename($imgFile));
                    }
                }

                // Cleanup temp
                array_map('unlink', glob($extractDir . '/**/*'));
                rmdir($extractDir);

                $this->cleanOldBackups(storage_path('app/backups'));

                Artisan::call('cache:clear');
                Artisan::call('config:clear');
                Artisan::call('view:clear');
                Artisan::call('route:clear');

                Log::channel('daily')->info('Database restore from ZIP completed', [
                    'user_id'   => auth()->id(),
                    'backup_at' => now()->toDateTimeString(),
                ]);

                return redirect()->back()->with('success', 'تمت استعادة النسخة الاحتياطية بنجاح مع الصور! تم إنشاء نسخة احتياطية تلقائية من البيانات السابقة.');
            }

            // Verify it looks like a valid SQLite file
            $header = file_get_contents($tempPath, false, null, 0, 16);
            $isSqlite = str_starts_with($header, 'SQLite format 3');

            if (!$isSqlite) {
                return redirect()->back()->with('error', 'الملف المرفوع ليس قاعدة بيانات SQLite صالحة. يرجى تحميل نسخة احتياطية من النظام.');
            }

            // Backup current database first
            $backupDir = storage_path('app/backups');
            if (!is_dir($backupDir)) {
                mkdir($backupDir, 0755, true);
            }
            $preRestoreBackup = $backupDir . '/pre_restore_' . date('Y-m-d_H-i-s') . '.sqlite';
            copy($dbPath, $preRestoreBackup);

            // تنظيف النسخ الاحتياطية القديمة
            $this->cleanOldBackups($backupDir);

            // Replace database
            copy($tempPath, $dbPath);

            Artisan::call('cache:clear');
            Artisan::call('config:clear');
            Artisan::call('view:clear');
            Artisan::call('route:clear');

            Log::channel('daily')->info('Database restore from SQLite file completed', [
                'user_id'   => auth()->id(),
                'backup_at' => now()->toDateTimeString(),
            ]);

            return redirect()->back()->with('success', 'تمت استعادة قاعدة البيانات بنجاح! تم إنشاء نسخة احتياطية تلقائية من قاعدة البيانات السابقة.');
        } catch (\Exception $e) {
            Log::channel('daily')->error('Database restore failed', [
                'user_id' => auth()->id(),
                'error'   => $e->getMessage(),
            ]);
            return redirect()->back()->with('error', 'فشلت عملية الاستعادة. يرجى مراجعة سجل النظام.');
        }
    }

    private function cleanOldBackups(string $dir): void
    {
        $files = [];
        foreach (['pre_restore_', 'auto_'] as $prefix) {
            $matches = glob($dir . "/{$prefix}*.sqlite");
            if ($matches) $files = array_merge($files, $matches);
        }
        if (count($files) <= 5) return;

        usort($files, function ($a, $b) {
            return filemtime($a) - filemtime($b);
        });

        $toDelete = array_slice($files, 0, count($files) - 5);
        foreach ($toDelete as $file) {
            @unlink($file);
        }
    }
}
