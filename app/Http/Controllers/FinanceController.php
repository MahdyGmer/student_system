<?php

namespace App\Http\Controllers;

use App\Models\Fee;
use App\Models\Payment;
use App\Models\Classroom;
use App\Models\Student;
use App\Http\Requests\StoreFeeRequest;
use App\Http\Requests\StorePaymentRequest;
use App\Services\FinanceService;
use App\Http\Resources\PaymentResource;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class FinanceController extends Controller
{
    public function __construct(
        protected FinanceService $financeService
    ) {}

    public function feesIndex()
    {
        return Inertia::render('Finance/Fees', [
            'classrooms' => Classroom::with('fees')->orderBy('level_order')->get(),
            'totalFees' => Fee::sum('amount'),
        ]);
    }

    public function feesStore(StoreFeeRequest $request)
    {
        Fee::create($request->validated());
        return redirect()->back()->with('success', 'تم إضافة الرسوم بنجاح!');
    }

    public function feesDestroy(Fee $fee)
    {
        $fee->delete();
        return redirect()->back()->with('success', 'تم حذف الرسوم بنجاح!');
    }

    private function buildPaymentsQuery(Request $request)
    {
        $query = Payment::with(['student:id,full_name,admission_number', 'creator:id,name'])
            ->orderBy('payment_date', 'desc');

        if ($request->search) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->whereHas('student', fn($q) => $q->where('full_name', 'like', "%{$search}%"))
                  ->orWhere('receipt_number', 'like', "%{$search}%");
            });
        }

        return $query;
    }

    public function paymentsIndex(Request $request)
    {
        $query = $this->buildPaymentsQuery($request);

        return Inertia::render('Finance/Payments', [
            'payments' => $query->paginate(10)->withQueryString(),
            'filters' => $request->only(['search']),
        ]);
    }

    public function paymentsExportCsv(Request $request)
    {
        $payments = $this->buildPaymentsQuery($request)->get();

        $filename = 'payments_' . date('Y-m-d_H-i-s') . '.csv';
        $handle = fopen('php://temp', 'w');
        fwrite($handle, "\xEF\xBB\xBF");

        fputcsv($handle, ['رقم السند', 'الطالب', 'رقم القيد', 'المبلغ', 'تاريخ الدفع', 'طريقة الدفع', 'ملاحظات', 'أضيف بواسطة']);

        foreach ($payments as $payment) {
            fputcsv($handle, [
                $payment->receipt_number,
                $payment->student?->full_name ?? '-',
                $payment->student?->admission_number ?? '-',
                number_format($payment->amount, 2),
                $payment->payment_date,
                $payment->payment_method === 'cash' ? 'نقداً' : 'تحويل بنكي',
                $payment->notes ?? '-',
                $payment->creator?->name ?? '-',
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
                    'message' => 'تم تصدير سجل المدفوعات بنجاح وحفظه في مجلد التنزيلات (Downloads) باسم: ' . $filename,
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
        $payments = $this->buildPaymentsQuery($request)->get();
        $settings = \App\Models\Setting::pluck('value', 'key')->toArray();

        $totalPaymentsCount = count($payments);
        $totalPaymentsAmount = $payments->sum('amount');

        return view('print.payments', [
            'payments' => $payments,
            'settings' => $settings,
            'totalPaymentsCount' => $totalPaymentsCount,
            'totalPaymentsAmount' => $totalPaymentsAmount,
            'filters' => [
                'search' => $request->search,
            ]
        ]);
    }

    public function paymentsCreate(Request $request)
    {
        $selectedStudent = null;

        if ($request->student_id) {
            $student = Student::find($request->student_id);
            if ($student) {
                $selectedStudent = $this->financeService->getStudentBalance($student);
                $selectedStudent['id'] = $student->id;
                $selectedStudent['full_name'] = $student->full_name;
                $selectedStudent['admission_number'] = $student->admission_number;
                $selectedStudent['image'] = $student->image;
            }
        }

        return Inertia::render('Finance/Collect', [
            'students' => Student::select('id', 'full_name', 'admission_number')->get(),
            'selectedStudent' => $selectedStudent,
            'nextReceiptNumber' => $this->financeService->generateReceiptNumber(),
        ]);
    }

    public function paymentsStore(StorePaymentRequest $request)
    {
        $validated = $request->validated();
        $validated['created_by'] = Auth::id();
        $payment = Payment::create($validated);

        Log::channel('daily')->info('Payment created', [
            'user_id'        => Auth::id(),
            'user'           => Auth::user()?->name,
            'student_id'     => $payment->student_id,
            'amount'         => $payment->amount,
            'receipt_number' => $payment->receipt_number,
            'payment_method' => $payment->payment_method,
            'payment_date'   => $payment->payment_date,
        ]);

        return redirect()->route('finance.payments.index')
            ->with('success', 'تم إضافة سند القبض بنجاح!');
    }

    public function balances(Request $request)
    {
        return Inertia::render('Finance/Balances', [
            'students' => $this->financeService->getBalancesPaginated($request),
            'stats' => $this->financeService->getFinanceStats(),
            'classrooms' => Classroom::select('id', 'name')->with('fees')->get(),
            'filters' => $request->only(['debtors_only', 'classroom_id', 'per_page']),
        ]);
    }
}
