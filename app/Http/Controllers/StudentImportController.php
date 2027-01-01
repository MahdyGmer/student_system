<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Models\Classroom;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class StudentImportController extends Controller
{
    // الأعمدة المتوقعة في ملف CSV (بالترتيب)
    private const EXPECTED_COLUMNS = [
        'الاسم الكامل',
        'رقم القيد',
        'الجنس (male/female)',
        'تاريخ الميلاد (YYYY-MM-DD)',
        'اسم الأب',
        'رقم الهاتف',
    ];

    public function index()
    {
        return Inertia::render('Students/Import', [
            'classrooms'       => Classroom::orderBy('level_order')->get(),
            'expectedColumns'  => self::EXPECTED_COLUMNS,
        ]);
    }

    public function upload(Request $request)
    {
        $request->validate([
            'file'         => 'required|mimes:csv,txt|max:5120',
            'classroom_id' => 'required|exists:classrooms,id',
        ]);

        $file = $request->file('file');

        // قراءة الملف مع دعم BOM (للملفات العربية من Excel)
        $content = file_get_contents($file->getRealPath());
        $content = ltrim($content, "\xEF\xBB\xBF"); // إزالة BOM

        $lines = preg_split('/\r\n|\r|\n/', trim($content));
        if (empty($lines)) {
            return back()->withErrors(['file' => 'الملف فارغ.']);
        }

        // تجاهل سطر الترويسة
        array_shift($lines);

        $imported = 0;
        $skipped  = 0;
        $errors   = [];

        // جمع كل أرقام القيد دفعة واحدة لتجنب N+1
        $existingAdmissionNumbers = Student::whereIn('admission_number', array_map(function ($line) {
            $row = str_getcsv(trim($line), ',');
            return trim($row[1] ?? '');
        }, $lines))->pluck('admission_number')->toArray();
        $existingSet = array_flip($existingAdmissionNumbers);

        DB::beginTransaction();
        try {
            foreach ($lines as $lineNum => $line) {
                $line = trim($line);
                if (empty($line)) continue;

                $row = str_getcsv($line, ',');
                if (count($row) < 3) {
                    $errors[] = "السطر " . ($lineNum + 2) . ": عدد الأعمدة غير كافٍ (يجب 3 على الأقل).";
                    $skipped++;
                    continue;
                }

                // التأكد من وجود الحقلين الإلزاميين على الأقل
                if (empty(trim($row[0] ?? ''))) {
                    $errors[] = "السطر " . ($lineNum + 2) . ": الاسم الكامل مطلوب.";
                    $skipped++;
                    continue;
                }

                $fullName        = trim($row[0]);
                $admissionNumber = trim($row[1] ?? '');
                $gender          = strtolower(trim($row[2] ?? 'male'));
                $dateOfBirth     = trim($row[3] ?? '');
                $fatherName      = trim($row[4] ?? '');
                $phoneNumber     = trim($row[5] ?? '');

                // التحقق من رقم القيد
                if (empty($admissionNumber)) {
                    $admissionNumber = 'AUTO-' . strtoupper(substr(uniqid(), -6));
                }

                // التحقق من تكرار رقم القيد (في قاعدة البيانات)
                if (isset($existingSet[$admissionNumber])) {
                    $errors[] = "السطر " . ($lineNum + 2) . ": رقم القيد [{$admissionNumber}] مكرر — تم التخطي.";
                    $skipped++;
                    continue;
                }

                // التحقق من الجنس
                if (!in_array($gender, ['male', 'female'])) {
                    $errors[] = "السطر " . ($lineNum + 2) . ": قيمة الجنس [{$gender}] غير صالحة، تم استخدام القيمة الافتراضية 'male'.";
                    $gender = 'male';
                }

                // التحقق من تاريخ الميلاد
                if (!$this->isValidDate($dateOfBirth)) {
                    $errors[] = "السطر " . ($lineNum + 2) . ": تاريخ الميلاد [{$dateOfBirth}] غير صالح، تم استخدام التاريخ الافتراضي.";
                    $dateOfBirth = now()->subYears(6)->format('Y-m-d');
                }

                // استخراج اسم الأب من الاسم الكامل إن لم يُحدد
                if (empty($fatherName)) {
                    $nameParts  = explode(' ', $fullName);
                    $fatherName = $nameParts[1] ?? $nameParts[0];
                }

                $studentObj = Student::create([
                    'full_name'        => $fullName,
                    'father_name'      => $fatherName,
                    'admission_number' => $admissionNumber,
                    'classroom_id'     => $request->classroom_id,
                    'gender'           => $gender,
                    'date_of_birth'    => $dateOfBirth,
                    'phone_number'     => $phoneNumber ?: null,
                    'is_active'        => true,
                ]);

                $activeYear = \App\Models\AcademicYear::where('is_active', true)->first();
                if ($activeYear) {
                    \App\Models\StudentEnrollment::create([
                        'student_id' => $studentObj->id,
                        'classroom_id' => $request->classroom_id,
                        'academic_year_id' => $activeYear->id,
                        'status' => 'active',
                    ]);
                }

                $imported++;
            }

            DB::commit();

            Log::channel('daily')->info('Student import completed', [
                'user_id'    => auth()->id(),
                'classroom'  => $request->classroom_id,
                'imported'   => $imported,
                'skipped'    => $skipped,
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Student import failed: ' . $e->getMessage());
            return back()->withErrors(['file' => 'حدث خطأ أثناء الاستيراد: ' . $e->getMessage()]);
        }

        $message = "تم استيراد {$imported} طالباً بنجاح.";
        if ($skipped > 0) {
            $message .= " تم تخطي {$skipped} سطر.";
        }

        return redirect()->route('students.index')
            ->with('success', $message)
            ->with('import_errors', $errors);
    }

    /**
     * التحقق من صحة تاريخ الميلاد
     */
    private function isValidDate(string $date): bool
    {
        if (empty($date)) return false;

        try {
            $d = \DateTime::createFromFormat('Y-m-d', $date);
            return $d && $d->format('Y-m-d') === $date;
        } catch (\Exception $e) {
            return false;
        }
    }
}
