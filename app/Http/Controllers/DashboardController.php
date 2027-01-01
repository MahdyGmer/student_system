<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Models\Classroom;
use App\Models\User;
use App\Models\Grade;
use App\Models\Payment;
use App\Services\FinanceService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function __construct(
        protected FinanceService $financeService
    ) {}

    public function index()
    {
        $totalStudents = Student::count();
        $totalTeachers = User::where('role', 'teacher')->count();
        $totalClassrooms = Classroom::count();

        $totalGrades = Grade::count();
        $passedGrades = Grade::where('score', '>=', 50)->count();
        $successRate = $totalGrades > 0 ? round(($passedGrades / $totalGrades) * 100) : 0;

        $financeStats = $this->financeService->getFinanceStats();

        $classroomsStats = Classroom::withCount('students')
            ->orderBy('level_order')
            ->get()
            ->map(fn($classroom) => [
                'name' => $classroom->name,
                'value' => $classroom->students_count,
            ])
            ->toArray();

        $genderCounts = Student::selectRaw("gender, COUNT(*) as count")
            ->groupBy('gender')
            ->pluck('count', 'gender');

        $genderStats = [
            ['name' => 'ذكور', 'value' => $genderCounts['male'] ?? 0, 'color' => '#3b82f6'],
            ['name' => 'إناث', 'value' => $genderCounts['female'] ?? 0, 'color' => '#ec4899'],
        ];

        $recentPayments = Payment::with('student:id,full_name')
            ->latest()
            ->take(5)
            ->get()
            ->map(fn($payment) => [
                'student_name' => $payment->student->full_name,
                'amount' => $payment->amount,
                'date' => $payment->payment_date,
            ]);

        return Inertia::render('Dashboard', [
            'stats' => [
                'total_students' => $totalStudents,
                'total_teachers' => $totalTeachers,
                'total_classrooms' => $totalClassrooms,
                'success_rate' => $successRate,
                'finance' => [
                    'expected' => $financeStats['total_expected'],
                    'collected' => $financeStats['total_collected'],
                    'debt' => $financeStats['total_remaining'],
                    'collection_percentage' => $financeStats['collection_rate'],
                ],
            ],
            'classrooms_stats' => $classroomsStats,
            'gender_stats' => $genderStats,
            'recent_payments' => $recentPayments,
        ]);
    }
}
