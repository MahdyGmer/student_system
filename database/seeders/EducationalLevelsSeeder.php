<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Classroom;
use Illuminate\Support\Facades\DB;

class EducationalLevelsSeeder extends Seeder
{
    public function run(): void
    {
        $levels = [
            ['name' => 'أولى روضة', 'level_order' => 1],
            ['name' => 'ثانية روضة', 'level_order' => 2],
            ['name' => 'الصف الأول', 'level_order' => 3],
            ['name' => 'الصف الثاني', 'level_order' => 4],
            ['name' => 'الصف الثالث', 'level_order' => 5],
        ];

        foreach ($levels as $level) {
            // Check if exists
            if (!Classroom::where('name', $level['name'])->exists()) {
                // We use the controller's logic by calling the store logic or just replicating it here
                // Replicating logic to ensure subjects are created correctly
                $classroom = Classroom::create($level);
                
                $baseSubjects = [ 'قرآن كريم', 'تربية إسلامية', 'لغة عربية', 'رياضيات', 'لغة انجليزية' ];
                if (!str_contains($classroom->name, 'روضة')) {
                    $baseSubjects[] = 'علوم';
                }

                $subjectCodes = [
                    'قرآن كريم' => 'QURAN',
                    'تربية إسلامية' => 'ISLAM',
                    'لغة عربية' => 'ARAB',
                    'رياضيات' => 'MATH',
                    'لغة انجليزية' => 'ENG',
                    'علوم' => 'SCI',
                ];

                foreach ($baseSubjects as $subjectName) {
                    $code = ($subjectCodes[$subjectName] ?? 'SUB') . '-' . $classroom->id . '-' . rand(10,99);
                    \App\Models\Subject::create([
                        'name' => $subjectName,
                        'classroom_id' => $classroom->id,
                        'code' => $code,
                        'max_score' => 100,
                        'pass_score' => 50
                    ]);
                }
            }
        }
    }
}
