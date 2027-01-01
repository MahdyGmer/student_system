<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Models\Classroom;
use App\Models\Term;
use App\Models\Subject;
use App\Models\AcademicYear;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Illuminate\Support\Facades\DB;

class StudentPromotionController extends Controller
{
    public function index(Request $request)
    {
        $classrooms = Classroom::orderBy('level_order')->get();
        $selectedClassroomId = $request->input('classroom_id');
        $students = [];
        $nextClassroom = null;

        if ($selectedClassroomId) {
            $classroom = Classroom::with('subjects')->find($selectedClassroomId);
            $nextClassroom = $classroom->nextLevel();
            $subjects = $classroom->subjects;

            // جلب جميع الفترات لهذا العام الدراسي (المفترض فترتين)
            $terms = Term::all();

            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            // إصلاح N+1: جلب جميع الدرجات دفعةً واحدة
            // بدلاً من Grade::where() داخل foreach متشعب
            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            $allStudents = Student::where('classroom_id', $selectedClassroomId)
                ->with(['grades' => function ($q) use ($terms) {
                    $q->whereIn('term_id', $terms->pluck('id'));
                }])
                ->get();

            // فهرسة الدرجات: [student_id][term_id][subject_id] => Grade
            $gradeMap = [];
            foreach ($allStudents as $student) {
                foreach ($student->grades as $grade) {
                    $gradeMap[$student->id][$grade->term_id][$grade->subject_id] = $grade;
                }
            }

            $students = $allStudents->filter(function ($student) use ($subjects, $terms, $gradeMap) {
                // يجب وجود فترتين على الأقل
                if ($terms->count() < 2) return false;

                // يجب أن يحتوي المستوى الحالي على مواد دراسية لتفادي تكرار الترقية دون رصد درجات ومواد
                if ($subjects->isEmpty()) return false;

                foreach ($terms as $term) {
                    foreach ($subjects as $subject) {
                        $grade = $gradeMap[$student->id][$term->id][$subject->id] ?? null;

                        // إذا لم توجد درجة أو كانت أقل من درجة النجاح
                        if (!$grade || $grade->score < $subject->pass_score) {
                            return false;
                        }
                    }
                }
                return true;
            })->values();
        }

        return Inertia::render('Students/Promote', [
            'classrooms' => $classrooms,
            'students' => $students,
            'selectedClassroomId' => (int) $selectedClassroomId,
            'nextClassroom' => $nextClassroom,
            'activeTerm' => Term::where('is_active', true)->first(),
        ]);
    }

    public function promote(Request $request)
    {
        $request->validate([
            'student_ids' => 'required|array',
            'next_classroom_id' => 'required|exists:classrooms,id',
        ]);

        DB::transaction(function () use ($request) {
            // 1. تحديث الصف الحالي في جدول الطلاب
            Student::whereIn('id', $request->student_ids)
                ->update(['classroom_id' => $request->next_classroom_id]);

            // 2. تحديث سجلات القيد التاريخية والسنوية
            $activeYear = AcademicYear::where('is_active', true)->first();
            if ($activeYear) {
                // تعيين حالة السجلات للسنوات السابقة إلى "مرفع" (promoted)
                \App\Models\StudentEnrollment::whereIn('student_id', $request->student_ids)
                    ->where('academic_year_id', '!=', $activeYear->id)
                    ->update(['status' => 'promoted']);

                // إدراج أو تحديث قيد السنة النشطة الجديدة بالصف الجديد
                foreach ($request->student_ids as $studentId) {
                    \App\Models\StudentEnrollment::updateOrCreate(
                        [
                            'student_id' => $studentId,
                            'academic_year_id' => $activeYear->id,
                        ],
                        [
                            'classroom_id' => $request->next_classroom_id,
                            'status' => 'active',
                        ]
                    );
                }
            }
        });

        return redirect()->route('students.promotion.index')
            ->with('success', 'تم ترفيع الطلاب الناجحين بنجاح!');
    }
}