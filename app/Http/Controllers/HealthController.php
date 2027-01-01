<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class HealthController extends Controller
{
    public function index()
    {
        $dbOk = false;
        try {
            DB::select('SELECT 1');
            $dbOk = true;
        } catch (\Exception $e) {}

        $manifestExists = file_exists(public_path('build/manifest.json'));

        $diskFree = 0;
        try {
            $diskFree = disk_free_space(storage_path());
        } catch (\Exception $e) {}

        return response()->json([
            'status' => $dbOk && $manifestExists ? 'healthy' : 'unhealthy',
            'database' => $dbOk,
            'frontend_built' => $manifestExists,
            'disk_free_mb' => $diskFree ? round($diskFree / 1024 / 1024) : 0,
            'timestamp' => now()->toIso8601String(),
        ]);
    }
}
