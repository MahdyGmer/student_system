<?php

namespace Database\Seeders;

use App\Models\Classroom;
use App\Models\AcademicYear;
use App\Models\Term;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ClassroomSeeder extends Seeder
{
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        Classroom::truncate();
        AcademicYear::truncate();
        Term::truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        $year = AcademicYear::create([
            'name' => '2025/2026',
            'start_date' => '2025-09-01',
            'end_date' => '2026-06-30',
            'is_active' => true,
        ]);

        Term::create(['academic_year_id' => $year->id, 'name' => 'الفترة الأولى']);
        Term::create(['academic_year_id' => $year->id, 'name' => 'الفترة الثانية']);

        $levels = [
            ['name' => 'الروضة الأولى', 'level_order' => 1],
            ['name' => 'الروضة الثانية', 'level_order' => 2],
            ['name' => 'الصف الأول',    'level_order' => 3],
            ['name' => 'الصف الثاني',   'level_order' => 4],
            ['name' => 'الصف الثالث',   'level_order' => 5],
        ];

        foreach ($levels as $level) {
            Classroom::create($level);
        }
    }
}
