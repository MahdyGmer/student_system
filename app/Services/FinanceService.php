<?php

namespace App\Services;

use App\Models\Fee;
use App\Models\Payment;
use App\Models\Student;
use App\Models\AcademicYear;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FinanceService
{
    public function getStudentBalance(Student $student): array
    {
        $activeYear = AcademicYear::where('is_active', true)->first();

        $student->load(['classroom.fees', 'payments' => function ($q) use ($activeYear) {
            if ($activeYear) {
                $q->whereBetween('payment_date', [$activeYear->start_date, $activeYear->end_date]);
            }
        }]);

        $totalFees = $student->classroom ? $student->classroom->fees->sum('amount') : 0;
        $totalPaid = $student->payments->sum('amount');
        $previousDebt = $student->previous_debt ?? 0;

        return [
            'total_fees' => $totalFees + $previousDebt,
            'total_paid' => $totalPaid,
            'balance' => ($totalFees + $previousDebt) - $totalPaid,
            'previous_debt' => $previousDebt,
        ];
    }

    public function getBalancesPaginated(Request $request)
    {
        $activeYear = AcademicYear::where('is_active', true)->first();
        $debtorsOnly = (bool) $request->debtors_only;

        // بناء subquery لحساب الرصيد مباشرةً في قاعدة البيانات
        $paymentsSubquery = Payment::selectRaw('student_id, COALESCE(SUM(amount), 0) as total_paid')
            ->when($activeYear, fn ($q) => $q->whereBetween('payment_date', [
                $activeYear->start_date,
                $activeYear->end_date,
            ]))
            ->groupBy('student_id');

        $feesSubquery = \App\Models\Fee::selectRaw('classroom_id, COALESCE(SUM(amount), 0) as total_fees')
            ->groupBy('classroom_id');

        $query = Student::query()
            ->select([
                'students.id',
                'students.full_name',
                'students.admission_number',
                'students.classroom_id',
                'students.previous_debt',
            ])
            ->with('classroom:id,name')
            ->leftJoinSub($paymentsSubquery, 'pay', 'pay.student_id', '=', 'students.id')
            ->leftJoinSub($feesSubquery, 'fee', 'fee.classroom_id', '=', 'students.classroom_id')
            ->selectRaw('
                COALESCE(fee.total_fees, 0) + COALESCE(students.previous_debt, 0) as total_expected,
                COALESCE(pay.total_paid, 0) as total_paid_sql,
                (COALESCE(fee.total_fees, 0) + COALESCE(students.previous_debt, 0) - COALESCE(pay.total_paid, 0)) as balance_sql
            ')
            ->when($request->classroom_id, fn ($q, $v) => $q->where('students.classroom_id', $v))
            ->orderBy('students.full_name');

        // فلترة المدينين في SQL (WHERE) بدلاً من HAVING لتفادي أخطاء SQLite مع pagination
        if ($debtorsOnly) {
            $query->whereRaw('
                (COALESCE((SELECT SUM(amount) FROM fees WHERE fees.classroom_id = students.classroom_id), 0) 
                + COALESCE(students.previous_debt, 0) 
                - COALESCE((SELECT SUM(amount) FROM payments WHERE payments.student_id = students.id 
                AND payments.deleted_at IS NULL), 0)) > 0
            ');
            // تطبيق فلترة السنة النشطة باستخدام bindings آمنة
            if ($activeYear) {
                $query->whereRaw('EXISTS (
                    SELECT 1 FROM payments WHERE payments.student_id = students.id
                    AND payments.deleted_at IS NULL
                    AND payments.payment_date BETWEEN ? AND ?
                )', [$activeYear->start_date, $activeYear->end_date]);
            }
        }

        $paginated = $query->paginate($request->per_page ?? 20)->withQueryString();

        $mapped = $paginated->getCollection()->map(function ($student) {
            $totalExpected = (float) $student->total_expected;
            $totalPaid     = (float) $student->total_paid_sql;
            $balance       = (float) $student->balance_sql;

            return [
                'id'                 => $student->id,
                'full_name'          => $student->full_name,
                'admission_number'   => $student->admission_number,
                'classroom_name'     => $student->classroom->name ?? 'بدون صف',
                'total_fees'         => $totalExpected,
                'total_paid'         => $totalPaid,
                'balance'            => $balance,
                'payment_percentage' => $totalExpected > 0
                    ? min(round(($totalPaid / $totalExpected) * 100, 1), 100)
                    : 0,
            ];
        });

        $paginated->setCollection($mapped);

        return $paginated;
    }

    public function getFinanceStats(): array
    {
        $activeYear = AcademicYear::where('is_active', true)->first();

        $totalCollected = Payment::when($activeYear, fn($q) => $q->whereBetween('payment_date', [$activeYear->start_date, $activeYear->end_date]))
            ->sum('amount');

        // حساب الإيرادات المتوقعة الصحيحة: مجموع رسوم كل مستوى × عدد طلابه + الديون السابقة
        $totalExpected = Student::query()
            ->whereNull('students.deleted_at')
            ->join('classrooms', 'students.classroom_id', '=', 'classrooms.id')
            ->leftJoin('fees', 'classrooms.id', '=', 'fees.classroom_id')
            ->selectRaw('COALESCE(SUM(fees.amount), 0) + COALESCE(SUM(students.previous_debt), 0) as total')
            ->value('total') ?? 0;

        return [
            'total_expected' => (float) $totalExpected,
            'total_collected' => (float) $totalCollected,
            'total_remaining' => (float) max(0, $totalExpected - $totalCollected),
            'collection_rate' => $totalExpected > 0
                ? round(($totalCollected / $totalExpected) * 100, 1)
                : 0,
        ];
    }

    public function generateReceiptNumber(): string
    {
        $lastReceipt = Payment::withTrashed()
            ->where('receipt_number', 'LIKE', 'REC-%')
            ->orderByRaw('CAST(SUBSTR(receipt_number, 5) AS INTEGER) DESC')
            ->value('receipt_number');
        $lastNum = $lastReceipt ? (int) substr($lastReceipt, 4) : 0;
        return 'REC-' . str_pad($lastNum + 1, 6, '0', STR_PAD_LEFT);
    }
}
