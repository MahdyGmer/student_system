<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Models\Classroom;
use App\Models\AcademicYear;
use App\Http\Requests\StoreStudentRequest;
use App\Services\StudentService;
use App\Http\Resources\StudentResource;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class StudentController extends Controller
{
    public function __construct(
        protected StudentService $studentService
    ) {}

    public function index(Request $request)
    {
        return Inertia::render('StudentsList', [
            'students' => $this->studentService->listWithBalances($request),
            'filters' => $request->only(['search', 'classroom_id', 'gender', 'is_active']),
            'classrooms' => Classroom::all(),
        ]);
    }

    public function exportCsv(Request $request)
    {
        $students = $this->studentService->allWithBalances($request);

        $filename = 'students_' . date('Y-m-d_H-i-s') . '.csv';
        $handle = fopen('php://temp', 'w');
        fwrite($handle, "\xEF\xBB\xBF");

        fputcsv($handle, ['رقم القيد', 'الاسم', 'اسم الأب', 'المستوى', 'الجنس', 'الهاتف', 'الرسوم', 'مسدد', 'الرصيد', 'الحالة']);

        foreach ($students as $student) {
            fputcsv($handle, [
                $student->admission_number,
                $student->full_name,
                $student->father_name,
                $student->classroom?->name ?? '-',
                $student->gender === 'male' ? 'ذكر' : 'أنثى',
                $student->phone_number ?? '-',
                number_format($student->total_fees, 2),
                number_format($student->total_paid, 2),
                number_format($student->balance, 2),
                $student->is_active ? 'نشط' : 'غير نشط',
            ]);
        }

        rewind($handle);
        $csv = stream_get_contents($handle);
        fclose($handle);

        $userProfile = getenv('USERPROFILE') ?: (isset($_SERVER['USERPROFILE']) ? $_SERVER['USERPROFILE'] : '');
        if ($userProfile && is_dir($userProfile . '\Downloads')) {
            $downloadsPath = $userProfile . '\Downloads\\' . $filename;
            if (file_put_contents($downloadsPath, $csv) !== false) {
                return response()->json([
                    'success' => true,
                    'message' => 'تم تصدير ملف الطلاب بنجاح وحفظه في مجلد التنزيلات (Downloads) باسم: ' . $filename,
                    'path' => $downloadsPath
                ]);
            }
        }

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
        ]);
    }

    public function printReport(Request $request)
    {
        $students = $this->studentService->allWithBalances($request);
        $settings = \App\Models\Setting::pluck('value', 'key')->toArray();

        // Calculate totals for report header
        $totalStudents = count($students);
        $totalExpected = $students->sum('total_fees');
        $totalPaid = $students->sum('total_paid');
        $totalBalance = $students->sum('balance');

        $classroomName = 'كل المستويات';
        if ($request->filled('classroom_id')) {
            $classroomName = Classroom::find($request->classroom_id)?->name ?? 'غير محدد';
        }

        return view('print.students', [
            'students' => $students,
            'settings' => $settings,
            'totalStudents' => $totalStudents,
            'totalExpected' => $totalExpected,
            'totalPaid' => $totalPaid,
            'totalBalance' => $totalBalance,
            'classroomName' => $classroomName,
            'filters' => [
                'search' => $request->search,
                'gender' => $request->gender === 'male' ? 'ذكور' : ($request->gender === 'female' ? 'إناث' : 'الكل'),
                'is_active' => $request->is_active === '1' ? 'نشط' : ($request->is_active === '0' ? 'غير نشط' : 'الكل'),
            ]
        ]);
    }

    public function create()
    {
        return Inertia::render('AddStudent', [
            'classrooms' => Classroom::all(),
            'academicYears' => AcademicYear::where('is_active', true)->get(),
        ]);
    }

    public function store(StoreStudentRequest $request)
    {
        $this->studentService->createStudent(
            $request->validated(),
            $request->hasFile('image') ? $request->file('image') : null
        );

        return redirect()->route('students.index')->with('success', 'تم إضافة الطالب بنجاح');
    }

    public function show(Student $student)
    {
        $activeYear = \App\Models\AcademicYear::where('is_active', true)->first();

        $student->load(['classroom.fees', 'payments' => function ($q) use ($activeYear) {
            if ($activeYear) {
                $q->whereBetween('payment_date', [$activeYear->start_date, $activeYear->end_date]);
            }
        }]);

        return Inertia::render('StudentProfile', [
            'student' => StudentResource::make($student)->resolve(),
            'academicHistory' => $this->studentService->getAcademicHistory($student->id),
            'enrollments' => \App\Models\StudentEnrollment::where('student_id', $student->id)
                ->with(['classroom:id,name', 'academicYear:id,name'])
                ->get()
                ->mapWithKeys(fn($e) => [$e->academicYear?->name => $e->classroom?->name]),
        ]);
    }

    public function edit(Student $student)
    {
        return Inertia::render('AddStudent', [
            'student' => $student,
            'classrooms' => Classroom::all(),
            'academicYears' => AcademicYear::where('is_active', true)->get(),
        ]);
    }

    public function update(StoreStudentRequest $request, Student $student)
    {
        $this->studentService->updateStudent(
            $student,
            $request->validated(),
            $request->hasFile('image') ? $request->file('image') : null
        );

        return redirect()->route('students.index')->with('success', 'تم تحديث بيانات الطالب بنجاح');
    }

    public function destroy(Student $student)
    {
        $result = $this->studentService->deleteStudent($student);

        Log::channel('daily')->info('Student deleted', [
            'user_id'          => auth()->id(),
            'user'             => auth()->user()?->name,
            'student_id'       => $student->id,
            'student_name'     => $student->full_name,
            'admission_number' => $student->admission_number,
            'remaining_balance'=> $result['balance'],
        ]);

        if ($result['balance'] > 0) {
            return redirect()->route('students.index')->with(
                'warning',
                "تم حذف الطالب مع وجود رصيد متبقي ({$result['balance']} ج.س). يمكن الاسترجاع إذا لزم."
            );
        }

        return redirect()->route('students.index')->with('success', 'تم حذف الطالب بنجاح.');
    }
}
