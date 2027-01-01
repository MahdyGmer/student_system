<?php

namespace Tests\Feature;

use App\Models\Classroom;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class StudentControllerTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected User $teacher;
    protected User $registrar;
    protected Classroom $classroom;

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

        $this->teacher = User::factory()->create(['role' => 'teacher', 'must_change_password' => false]);
        $this->teacher->assignRole('teacher');

        $this->registrar = User::factory()->create(['role' => 'registrar', 'must_change_password' => false]);
        $this->registrar->assignRole('registrar');

        // إنشاء صف دراسي
        $this->classroom = Classroom::create(['name' => 'الصف الأول', 'level_order' => 1]);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // اختبارات الوصول (Authorization)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    public function test_unauthenticated_user_cannot_access_students(): void
    {
        $response = $this->get('/students');
        $response->assertRedirect('/login');
    }

    public function test_teacher_can_view_students_list(): void
    {
        $response = $this->actingAs($this->teacher)->get('/students');
        $response->assertOk();
    }

    public function test_teacher_cannot_access_student_create_form(): void
    {
        // CheckRole middleware يعيد redirect إلى dashboard بدلاً من 403
        $response = $this->actingAs($this->teacher)->get('/students/create');
        $response->assertRedirect(route('dashboard'));
        $response->assertSessionHas('error');
    }

    public function test_registrar_can_access_student_create_form(): void
    {
        $response = $this->actingAs($this->registrar)->get('/students/create');
        $response->assertOk();
    }

    public function test_teacher_cannot_delete_student(): void
    {
        $student = Student::create([
            'full_name'        => 'طالب اختبار',
            'father_name'      => 'والد الاختبار',
            'admission_number' => 'TEST-001',
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-01-01',
        ]);

        // CheckRole middleware يعيد redirect إلى dashboard بدلاً من 403
        $response = $this->actingAs($this->teacher)->delete("/students/{$student->id}");
        $response->assertRedirect(route('dashboard'));
        $this->assertDatabaseHas('students', ['id' => $student->id]);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // اختبارات CRUD
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    public function test_admin_can_create_student(): void
    {
        $data = [
            'full_name'        => 'أحمد محمد علي',
            'father_name'      => 'محمد علي',
            'admission_number' => 'STU-2026-001',
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-05-15',
            'phone_number'     => '0912345678',
            // لا نُرسل is_active لأنه يعتمد على قيمة افتراضية
        ];

        $response = $this->actingAs($this->admin)->post('/students', $data);

        $response->assertRedirect('/students');
        $this->assertDatabaseHas('students', [
            'full_name'        => 'أحمد محمد علي',
            'admission_number' => 'STU-2026-001',
        ]);
    }

    public function test_admin_can_update_student(): void
    {
        $student = Student::create([
            'full_name'        => 'الاسم القديم',
            'father_name'      => 'الأب',
            'admission_number' => 'STU-2026-002',
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-01-01',
            'phone_number'     => '0912345678',
        ]);

        $response = $this->actingAs($this->admin)->put("/students/{$student->id}", [
            'full_name'        => 'الاسم الجديد',
            'father_name'      => 'الأب',
            'admission_number' => 'STU-2026-002',
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-01-01',
            'phone_number'     => '0912345678',
        ]);

        $response->assertRedirect('/students');
        $this->assertDatabaseHas('students', ['full_name' => 'الاسم الجديد']);
    }

    public function test_admin_can_soft_delete_student(): void
    {
        $student = Student::create([
            'full_name'        => 'طالب للحذف',
            'father_name'      => 'والد',
            'admission_number' => 'STU-2026-003',
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-01-01',
        ]);

        $response = $this->actingAs($this->admin)->delete("/students/{$student->id}");

        $response->assertRedirect('/students');
        $this->assertSoftDeleted('students', ['id' => $student->id]);
    }

    public function test_student_creation_fails_with_missing_required_fields(): void
    {
        $response = $this->actingAs($this->admin)->post('/students', [
            'full_name' => '', // مطلوب
        ]);

        $response->assertSessionHasErrors(['full_name']);
    }

    public function test_student_creation_fails_with_duplicate_admission_number(): void
    {
        Student::create([
            'full_name'        => 'طالب أول',
            'father_name'      => 'والد',
            'admission_number' => 'DUPLICATE-001',
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-01-01',
        ]);

        $response = $this->actingAs($this->admin)->post('/students', [
            'full_name'        => 'طالب ثان',
            'father_name'      => 'والد',
            'admission_number' => 'DUPLICATE-001', // مكرر
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-01-01',
        ]);

        $response->assertSessionHasErrors(['admission_number']);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // اختبار تصدير CSV
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    public function test_admin_can_export_students_csv(): void
    {
        Student::create([
            'full_name'        => 'طالب CSV',
            'father_name'      => 'والد CSV',
            'admission_number' => 'CSV-001',
            'classroom_id'     => $this->classroom->id,
            'gender'           => 'male',
            'date_of_birth'    => '2015-01-01',
        ]);

        $response = $this->actingAs($this->admin)->get('/students/export-csv');

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // اختبار must_change_password
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    public function test_user_with_must_change_password_is_redirected(): void
    {
        $user = User::factory()->create([
            'role'                 => 'teacher',
            'must_change_password' => true,
        ]);
        $user->assignRole('teacher');

        $response = $this->actingAs($user)->get('/students');

        $response->assertRedirect('/profile');
    }
}
