<?php

namespace App\Services;

use App\Models\AcademicYear;
use App\Models\Student;
use App\Models\Grade;
use App\Models\StudentEnrollment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class StudentService
{
    public function listWithBalances(Request $request)
    {
        $activeYear = AcademicYear::where('is_active', true)->first();
        $query = Student::withBalances($activeYear)->latest('students.created_at');

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('students.full_name', 'like', "%{$search}%")
                  ->orWhere('students.admission_number', 'like', "%{$search}%");
            });
        }

        if ($request->filled('classroom_id')) {
            $query->where('students.classroom_id', $request->classroom_id);
        }

        if ($request->filled('gender')) {
            $query->where('students.gender', $request->gender);
        }

        if ($request->filled('is_active')) {
            $query->where('students.is_active', $request->is_active === '1');
        }

        return $query->paginate(30)->withQueryString()->through(function ($student) {
            $student->total_fees = (float) $student->total_fees;
            $student->total_paid = (float) $student->total_paid_sql;
            $student->balance = (float) $student->balance;
            return $student;
        });
    }

    public function allWithBalances(Request $request)
    {
        $activeYear = AcademicYear::where('is_active', true)->first();
        $query = Student::withBalances($activeYear);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('students.full_name', 'like', "%{$search}%")
                  ->orWhere('students.admission_number', 'like', "%{$search}%");
            });
        }

        if ($request->filled('classroom_id')) {
            $query->where('students.classroom_id', $request->classroom_id);
        }

        if ($request->filled('gender')) {
            $query->where('students.gender', $request->gender);
        }

        if ($request->filled('is_active')) {
            $query->where('students.is_active', $request->is_active === '1');
        }

        return $query->get()->map(function ($student) {
            $student->total_fees = (float) $student->total_fees;
            $student->total_paid = (float) $student->total_paid_sql;
            $student->balance = (float) $student->balance;
            return $student;
        });
    }

    public function createStudent(array $data, $image = null): Student
    {
        $student = DB::transaction(function () use ($data) {
            $newStudent = Student::create($data);
            
            $activeYear = AcademicYear::where('is_active', true)->first();
            if ($activeYear && isset($data['classroom_id'])) {
                StudentEnrollment::create([
                    'student_id' => $newStudent->id,
                    'classroom_id' => $data['classroom_id'],
                    'academic_year_id' => $activeYear->id,
                    'status' => 'active',
                ]);
            }
            
            return $newStudent;
        });

        if ($image) {
            $student->update(['image' => $image->storeAs('students', Str::uuid() . '.' . $image->getClientOriginalExtension(), 'public')]);
        }

        return $student;
    }

    public function updateStudent(Student $student, array $data, $image = null): Student
    {
        if ($image) {
            if ($student->image) {
                Storage::disk('public')->delete($student->image);
            }
            $data['image'] = $image->storeAs('students', Str::uuid() . '.' . $image->getClientOriginalExtension(), 'public');
        }

        $student->update($data);
        return $student->fresh();
    }

    public function deleteStudent(Student $student): array
    {
        $student->load(['classroom.fees', 'payments']);

        $totalFees = $student->classroom ? $student->classroom->fees->sum('amount') : 0;
        $totalFees += ($student->previous_debt ?? 0);
        $totalPaid = $student->payments->sum('amount');
        $balance = $totalFees - $totalPaid;

        $student->delete();

        return ['balance' => $balance];
    }

    public function getAcademicHistory(int $studentId)
    {
        return Grade::where('student_id', $studentId)
            ->with(['term.academicYear', 'subject'])
            ->get()
            ->groupBy(fn($grade) => $grade->term->academicYear->name)
            ->map(fn($yearGrades) => $yearGrades->groupBy('term.name'));
    }
}
