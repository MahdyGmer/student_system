<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver !== 'sqlite') {
            DB::statement('ALTER TABLE students ALTER COLUMN is_active SET DEFAULT 1');
        }
    }

    public function down(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver !== 'sqlite') {
            DB::statement('ALTER TABLE students ALTER COLUMN is_active SET DEFAULT 0');
        }
    }
};
