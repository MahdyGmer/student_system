<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver === 'sqlite') {
            // SQLite: change subjects.max_score from integer to REAL
            DB::statement('PRAGMA foreign_keys=OFF');
            DB::statement('CREATE TABLE subjects_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                code TEXT,
                classroom_id INTEGER REFERENCES classrooms(id) ON DELETE CASCADE,
                max_score REAL NOT NULL DEFAULT 100,
                pass_score REAL NOT NULL DEFAULT 50,
                created_at TEXT,
                updated_at TEXT
            )');
            DB::statement('INSERT INTO subjects_new SELECT * FROM subjects');
            DB::statement('DROP TABLE subjects');
            DB::statement('ALTER TABLE subjects_new RENAME TO subjects');
            DB::statement('PRAGMA foreign_keys=ON');
        } else {
            Schema::table('subjects', function (Blueprint $table) {
                $table->decimal('max_score', 5, 2)->default(100)->change();
                $table->decimal('pass_score', 5, 2)->default(50)->change();
            });
        }
    }

    public function down(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver === 'sqlite') {
            DB::statement('PRAGMA foreign_keys=OFF');
            DB::statement('CREATE TABLE subjects_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                code TEXT,
                classroom_id INTEGER REFERENCES classrooms(id) ON DELETE CASCADE,
                max_score INTEGER NOT NULL DEFAULT 100,
                pass_score INTEGER NOT NULL DEFAULT 50,
                created_at TEXT,
                updated_at TEXT
            )');
            DB::statement('INSERT INTO subjects_new SELECT * FROM subjects');
            DB::statement('DROP TABLE subjects');
            DB::statement('ALTER TABLE subjects_new RENAME TO subjects');
            DB::statement('PRAGMA foreign_keys=ON');
        } else {
            Schema::table('subjects', function (Blueprint $table) {
                $table->integer('max_score')->default(100)->change();
                $table->integer('pass_score')->default(50)->change();
            });
        }
    }
};
