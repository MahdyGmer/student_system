<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Term;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Subject;
use Spatie\Permission\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Create Spatie Roles
        $roleAdmin = Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'teacher', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'registrar', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'auditor', 'guard_name' => 'web']);

        // 2. Create Admin
        $admin = User::create([
            'name' => 'المدير العام',
            'email' => 'admin@school.com',
            'password' => Hash::make('password123'),
            'role' => 'admin',
            'must_change_password' => false,
        ]);
        $admin->assignRole('admin');

        // 3. Create Academic Year and Terms
        $year = AcademicYear::create([
            'name' => date('Y') . '-' . (date('Y') + 1),
            'start_date' => date('Y-01-01'),
            'end_date' => date('Y-12-31'),
            'is_active' => true,
        ]);

        Term::create([
            'name' => 'الفترة الأولى',
            'is_active' => true,
            'academic_year_id' => $year->id,
        ]);

        Term::create([
            'name' => 'الفترة الثانية',
            'is_active' => false,
            'academic_year_id' => $year->id,
        ]);

        // 4. Create Default Classrooms
        $levels = [
            ['name' => 'أولى روضة', 'level_order' => 1],
            ['name' => 'ثانية روضة', 'level_order' => 2],
            ['name' => 'الصف الأول', 'level_order' => 3],
            ['name' => 'الصف الثاني', 'level_order' => 4],
            ['name' => 'الصف الثالث', 'level_order' => 5],
        ];

        $classrooms = [];
        foreach ($levels as $level) {
            $classrooms[$level['name']] = Classroom::create($level);
        }

        // 5. Create Default Subjects
        $basicSubjects = [
            ['name' => 'قرآن كريم', 'code' => 'QUR'],
            ['name' => 'تربية إسلامية', 'code' => 'ISL'],
            ['name' => 'لغة عربية', 'code' => 'ARB'],
            ['name' => 'لغة إنجليزية', 'code' => 'ENG'],
            ['name' => 'رياضيات', 'code' => 'MAT'],
        ];

        $gradeSubjects = array_merge($basicSubjects, [
            ['name' => 'علوم', 'code' => 'SCI'],
        ]);

        // Assign subjects to classrooms
        foreach ($classrooms as $name => $classroom) {
            $isPreschool = str_contains($name, 'روضة');
            $subjectsToCreate = $isPreschool ? $basicSubjects : $gradeSubjects;

            foreach ($subjectsToCreate as $subjectData) {
                $subject = Subject::firstOrCreate(
                    ['code' => $subjectData['code'] . '_' . $classroom->id],
                    [
                        'name' => $subjectData['name'],
                        'classroom_id' => $classroom->id,
                        'max_score' => 100,
                        'pass_score' => 50,
                    ]
                );
            }
        }
        // 6. Database is clean and ready!
        echo "✅ تم إعداد المدرسة بنجاح!\n";
        echo "📧 البريد: admin@school.com\n";
        echo "🔑 كلمة المرور: password123\n";
    }
}