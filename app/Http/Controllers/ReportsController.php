<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Models\Subject;
use App\Models\Grade;
use App\Models\Term;
use App\Models\Classroom;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ReportsController extends Controller
{
    private function fetchTermsAndClassrooms(): array
    {
        return [Term::all(), Classroom::all()];
    }

    public function index(Request $request)
    {
        [$terms, $classrooms] = $this->fetchTermsAndClassrooms();

        return Inertia::render('Reports', [
            'students' => Student::with('classroom')
                ->select('id', 'full_name', 'admission_number', 'classroom_id')
                ->paginate(50)
                ->withQueryString(),
            'terms' => $terms,
            'classrooms' => $classrooms,
        ]);
    }

    public function studentCertificate($studentId, Request $request)
    {
        $termId = $request->query('term_id');
        $student = Student::with('classroom')->findOrFail($studentId);
        $term = Term::findOrFail($termId);
        
        $grades = Grade::where('student_id', $studentId)
            ->where('term_id', $termId)
            ->with('subject')
            ->get();

        if ($grades->isEmpty()) {
            return redirect()->back()->with('error', 'عذراً، لا يمكن استخراج الشهادة لأن الطالب لا يملك أي درجات مدخلة لهذه الفترة.');
        }

        $reportData = $grades->map(function($grade) {
            $score = (float)$grade->score;
            $subject = $grade->subject;
            $passScore = $subject->pass_score ?? 50;
            $maxScore = $subject->max_score ?? 100;
            
            // حساب التقدير بناءً على النسبة المئوية
            $percentage = ($score / $maxScore) * 100;
            
            if ($score === null || $score === '') {
                $appreciation = 'غائب';
            } elseif ($percentage >= 90) {
                $appreciation = 'ممتاز';
            } elseif ($percentage >= 80) {
                $appreciation = 'جيد جداً';
            } elseif ($percentage >= 70) {
                $appreciation = 'جيد';
            } elseif ($percentage >= $passScore) {
                $appreciation = 'مقبول';
            } else {
                $appreciation = 'راسب';
            }

            return [
                'subject_name' => $subject->name,
                'passing_grade' => $passScore,
                'max_grade' => $maxScore,
                'score' => $score,
                'appreciation' => $appreciation,
                'is_pass' => ($score >= $passScore),
            ];
        });

        return Inertia::render('StudentCertificate', [
            'student' => $student,
            'term' => $term,
            'reportData' => $reportData,
            'totalScore' => $reportData->sum('score'),
            'average' => $reportData->count() > 0 ? $reportData->avg('score') : 0,
        ]);
    }

    public function classroomRanking(Request $request)
    {
        $classroomId = $request->query('classroom_id');
        $termId = $request->query('term_id');

        [$terms, $classrooms] = $this->fetchTermsAndClassrooms();

        if (!$classroomId || !$termId) {
            return Inertia::render('Reports/Ranking', [
                'classrooms' => $classrooms,
                'terms' => $terms,
                'rankings' => []
            ]);
        }

        $classroom = Classroom::findOrFail($classroomId);
        $students = Student::where('classroom_id', $classroomId)->paginate(50);
        $subjectsCount = Subject::where('classroom_id', $classroomId)->count();

        $totals = Grade::whereIn('student_id', $students->pluck('id'))
            ->where('term_id', $termId)
            ->groupBy('student_id')
            ->selectRaw('student_id, SUM(score) as total_score')
            ->pluck('total_score', 'student_id');

        $rankings = $students->getCollection()->map(function($student) use ($termId, $subjectsCount, $totals) {
            $totalScore = (float)($totals[$student->id] ?? 0);

            return [
                'id' => $student->id,
                'full_name' => $student->full_name,
                'admission_number' => $student->admission_number,
                'image' => $student->image,
                'total_score' => $totalScore,
                'average' => $subjectsCount > 0 ? $totalScore / $subjectsCount : 0,
            ];
        })->sortByDesc('total_score')->values()->map(function($item, $index) {
            $item['rank'] = $index + 1;
            return $item;
        });

        return Inertia::render('Reports/Ranking', [
            'classrooms' => $classrooms,
            'terms' => $terms,
            'rankings' => $rankings,
            'selectedClassroom' => $classroom,
            'selectedTerm' => Term::find($termId)
        ]);
    }
}