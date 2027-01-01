<?php

namespace Tests\Feature;

use App\Models\Classroom;
use App\Models\Fee;
use App\Models\Payment;
use App\Models\Student;
use App\Models\User;
use App\Models\AcademicYear;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class FinanceControllerTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected User $auditor;
    protected User $teacher;
    protected Classroom $classroom;
    protected Student $student;
    protected AcademicYear $academicYear;

    protected function setUp(): void
    {
        parent::setUp();

        // إنشاء الأدوار
        Role::firstOrCreate(['name' => 'admin',     'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'teacher',   'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'registrar', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'auditor',   'guard_name' => 'web']);

        // إنشاء المستخدمين
        $this->admin = User::factory()->create(['role' => 'admin', 'must_change_password' => false]);
        $this->admin->assignRole('admin');

        $this->auditor = User::factory()->create(['role' => 'auditor', 'must_change_password' => false]);
        $this->auditor->assignRole('auditor');

        $this->teacher = User::factory()->create(['role' => 'teacher', 'must_change_password' => false]);
        $this->teacher->assignRole('teacher');

        // بيانات أساسية
        $this->classroom = Classroom::create(['name' => 'الصف الأول', 'level_order' => 1]);

        $this->student = Student::create([
            'full_name'        => 'طالب الاختبار',
            'father_name'      => 'والد الاختبار',
            'admission_number' => 'FIN-TEST-001',
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-01-01',
            'is_active'        => true,
            'previous_debt'    => 0,
        ]);

        $this->academicYear = AcademicYear::create([
            'name'       => '2026-2027',
            'start_date' => '2026-01-01',
            'end_date'   => '2026-12-31',
            'is_active'  => true,
        ]);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // اختبارات الوصول
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    public function test_teacher_cannot_access_finance_fees(): void
    {
        // CheckRole middleware يعيد redirect إلى dashboard بدلاً من 403
        $response = $this->actingAs($this->teacher)->get('/finance/fees');
        $response->assertRedirect(route('dashboard'));
        $response->assertSessionHas('error');
    }

    public function test_auditor_can_access_finance_fees(): void
    {
        $response = $this->actingAs($this->auditor)->get('/finance/fees');
        $response->assertOk();
    }

    public function test_auditor_can_access_payments_list(): void
    {
        $response = $this->actingAs($this->auditor)->get('/finance/payments');
        $response->assertOk();
    }

    public function test_auditor_can_access_balances(): void
    {
        $response = $this->actingAs($this->auditor)->get('/finance/balances');
        $response->assertOk();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // اختبارات الرسوم الدراسية (Fees)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    public function test_admin_can_create_fee(): void
    {
        $response = $this->actingAs($this->admin)->post('/finance/fees', [
            'classroom_id'  => $this->classroom->id,
            'title'         => 'رسوم الفصل الأول',
            'amount'        => 5000,
            'academic_year' => '2026-2027',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('fees', [
            'classroom_id' => $this->classroom->id,
            'amount'       => 5000,
        ]);
    }

    public function test_fee_creation_requires_valid_classroom(): void
    {
        $response = $this->actingAs($this->admin)->post('/finance/fees', [
            'classroom_id' => 9999, // غير موجود
            'title'        => 'رسوم',
            'amount'       => 1000,
        ]);

        $response->assertSessionHasErrors(['classroom_id']);
    }

    public function test_admin_can_delete_fee(): void
    {
        $fee = Fee::create([
            'classroom_id' => $this->classroom->id,
            'title'        => 'رسوم للحذف',
            'amount'       => 3000,
        ]);

        $response = $this->actingAs($this->admin)->delete("/finance/fees/{$fee->id}");

        $response->assertRedirect();
        $this->assertDatabaseMissing('fees', ['id' => $fee->id]);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // اختبارات المدفوعات (Payments)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    public function test_admin_can_create_payment(): void
    {
        $response = $this->actingAs($this->admin)->post('/finance/payments', [
            'student_id'     => $this->student->id,
            'amount'         => 2500,
            'payment_date'   => '2026-05-23',
            'payment_method' => 'cash',
            'receipt_number' => 'REC-000001',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('payments', [
            'student_id'     => $this->student->id,
            'amount'         => 2500,
            'receipt_number' => 'REC-000001',
        ]);
    }

    public function test_payment_requires_valid_student(): void
    {
        $response = $this->actingAs($this->admin)->post('/finance/payments', [
            'student_id'     => 9999, // غير موجود
            'amount'         => 1000,
            'payment_date'   => '2026-05-23',
            'payment_method' => 'cash',
            'receipt_number' => 'REC-000002',
        ]);

        $response->assertSessionHasErrors(['student_id']);
    }

    public function test_payment_amount_must_be_positive(): void
    {
        $response = $this->actingAs($this->admin)->post('/finance/payments', [
            'student_id'     => $this->student->id,
            'amount'         => -100, // سالب
            'payment_date'   => '2026-05-23',
            'payment_method' => 'cash',
            'receipt_number' => 'REC-000003',
        ]);

        $response->assertSessionHasErrors(['amount']);
    }

    public function test_payments_csv_export_works(): void
    {
        Payment::create([
            'student_id'     => $this->student->id,
            'amount'         => 1000,
            'payment_date'   => '2026-05-23',
            'payment_method' => 'cash',
            'receipt_number' => 'REC-TEST-001',
            'created_by'     => $this->admin->id,
        ]);

        $response = $this->actingAs($this->admin)->get('/finance/payments/export-csv');

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // اختبار كشف الأرصدة
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    public function test_balances_page_shows_correct_data(): void
    {
        Fee::create([
            'classroom_id' => $this->classroom->id,
            'title'        => 'الرسوم السنوية',
            'amount'       => 5000,
        ]);

        Payment::create([
            'student_id'     => $this->student->id,
            'amount'         => 2000,
            'payment_date'   => '2026-05-23',
            'payment_method' => 'cash',
            'receipt_number' => 'REC-BAL-001',
            'created_by'     => $this->admin->id,
        ]);

        $response = $this->actingAs($this->admin)->get('/finance/balances');

        $response->assertOk();
        $response->assertInertia(fn ($page) =>
            $page->component('Finance/Balances')
                ->has('students')
                ->has('stats')
        );
    }
}
