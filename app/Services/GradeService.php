<?php

namespace App\Services;

use App\Models\Grade;
use App\Models\Student;
use App\Models\Subject;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class GradeService
{
    public function fetchStudentsWithGrades(int $classroomId, ?int $termId)
    {
        return Student::where('classroom_id', $classroomId)
            ->with(['grades' => function ($query) use ($termId) {
                if ($termId) {
                    $query->where('term_id', $termId);
                }
            }])
            ->select('id', 'full_name', 'admission_number')
            ->orderBy('full_name')
            ->get();
    }

    public function saveGrades(int $termId, array $gradesData): void
    {
        $allSubjectIds = collect($gradesData)->flatMap(fn($s) => array_keys($s))->unique()->all();
        $subjectsMap = Subject::whereIn('id', $allSubjectIds)->get()->keyBy('id');

        // تحميل كل الطلاب دفعة واحدة لتجنب N+1
        $allStudentIds = array_keys($gradesData);
        $studentClassrooms = Student::whereIn('id', $allStudentIds)->pluck('classroom_id', 'id');

        $gradeCount = 0;
        DB::transaction(function () use ($gradesData, $termId, $subjectsMap, $studentClassrooms, &$gradeCount) {
        foreach ($gradesData as $studentId => $subjects) {
            $studentClassroomId = $studentClassrooms->get($studentId);
            foreach ($subjects as $subjectId => $score) {
                if ($score === null || $score === '') continue;

                $subject = $subjectsMap->get($subjectId);
                if (!$subject) continue;
                if ($subject->classroom_id !== $studentClassroomId) continue;
                if ((float)$score > $subject->max_score) continue;

                Grade::updateOrCreate(
                    [
                        'student_id' => $studentId,
                        'subject_id' => $subjectId,
                        'term_id' => $termId,
                    ],
                    [
                        'score' => $score,
                        'max_score' => $subject->max_score,
                    ]
                );
                $gradeCount++;
            }
        }

        Log::channel('daily')->info('Grades saved', [
            'term_id' => $termId,
            'user_id' => auth()->id(),
            'user' => auth()->user()?->name,
            'grades_count' => $gradeCount,
        ]);
        });
    }
}
