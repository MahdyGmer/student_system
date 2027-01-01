<?php

namespace Database\Seeders;

use App\Models\Subject;
use App\Models\Classroom;
use Illuminate\Database\Seeder;

class SubjectSeeder extends Seeder
{
    public function run(): void
    {
        $basicSubjects = [
            ['name' => 'قرآن كريم', 'code_prefix' => 'QUR'],
            ['name' => 'تربية إسلامية', 'code_prefix' => 'ISL'],
            ['name' => 'لغة عربية', 'code_prefix' => 'ARB'],
            ['name' => 'لغة إنجليزية', 'code_prefix' => 'ENG'],
            ['name' => 'رياضيات', 'code_prefix' => 'MAT'],
        ];

        $gradeSubjects = array_merge($basicSubjects, [
            ['name' => 'علوم', 'code_prefix' => 'SCI'],
        ]);

        $classrooms = Classroom::all();

        foreach ($classrooms as $classroom) {
            $isPreschool = str_contains($classroom->name, 'روضة');
            $subjectsToCreate = $isPreschool ? $basicSubjects : $gradeSubjects;

            foreach ($subjectsToCreate as $subjectData) {
                Subject::firstOrCreate(
                    ['code' => $subjectData['code_prefix'] . '_' . $classroom->id],
                    [
                        'name' => $subjectData['name'],
                        'classroom_id' => $classroom->id,
                        'max_score' => 100,
                        'pass_score' => 50,
                    ]
                );
            }
        }
    }
}
