<?php

use App\Http\Controllers\ProfileController;
use App\Http\Controllers\StudentController;
use App\Http\Controllers\GradesController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\ReportsController;
use App\Http\Controllers\ClassroomController;
use App\Http\Controllers\SubjectController;
use App\Http\Controllers\FinanceController;
use App\Http\Controllers\TermController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\StudentPromotionController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\StudentImportController;
use Illuminate\Support\Facades\Route;

// الصفحة الرئيسية → صفحة تسجيل الدخول
Route::get('/', fn () => redirect()->route('login'));

// Health Check (للمستخدمين فقط - للتحقق من تشغيل السيرفر)
Route::get('/api/health', [HealthController::class, 'index'])
    ->middleware('auth');

// لوحة القيادة
Route::get('/dashboard', [DashboardController::class, 'index'])
    ->middleware(['auth'])
    ->name('dashboard');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// مسارات المصادقة العامة (جميع المستخدمين)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Route::middleware('auth')->group(function () {

    // الملف الشخصي
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // مسارات المدير فقط (admin)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    Route::middleware('role:admin')->group(function () {
        // الإعدادات
        Route::get('/settings', [SettingsController::class, 'index'])->name('settings.index');
        Route::patch('/settings', [SettingsController::class, 'update'])->name('settings.update');
        // ترفيع الطلاب
        Route::get('/students/promotion', [StudentPromotionController::class, 'index'])
            ->name('students.promotion.index');
        Route::post('/students/promotion', [StudentPromotionController::class, 'promote'])
            ->name('students.promotion.promote');

        // الفترات الدراسية
        Route::get('/terms', [TermController::class, 'index'])->name('terms.index');
        Route::post('/terms', [TermController::class, 'store'])->name('terms.store');
        Route::post('/terms/{term}/activate', [TermController::class, 'activate'])->name('terms.activate');
        Route::delete('/terms/{term}', [TermController::class, 'destroy'])->name('terms.destroy');

        // النسخ الاحتياطي
        Route::get('/backup', [BackupController::class, 'index'])->name('backup.index');
        Route::get('/backup/export', [BackupController::class, 'export'])->name('backup.export');
        Route::post('/backup/restore', [BackupController::class, 'restore'])
            ->middleware('password.confirm')
            ->name('backup.restore');

        // إدارة المستخدمين
        Route::resource('users', UserController::class);
    });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // مسارات المدير والتسجيل (admin, registrar)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    Route::middleware('role:admin,registrar')->group(function () {
        // إدارة الطلاب (إنشاء، تعديل، حذف)
        Route::get('/students/create', [StudentController::class, 'create'])->name('students.create');
        Route::post('/students', [StudentController::class, 'store'])->name('students.store');
        Route::get('/students/{student}/edit', [StudentController::class, 'edit'])->name('students.edit');
        Route::put('/students/{student}', [StudentController::class, 'update'])->name('students.update');
        Route::delete('/students/{student}', [StudentController::class, 'destroy'])->name('students.destroy');

        // الصفوف الدراسية والمواد
        Route::resource('classrooms', ClassroomController::class);
        Route::resource('subjects', SubjectController::class);

        // استيراد الطلاب
        Route::get('/students-import', [StudentImportController::class, 'index'])->name('students.import.index');
        Route::post('/students-import', [StudentImportController::class, 'upload'])->name('students.import.upload');
    });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // مسارات المدير والتسجيل والمعلم (admin, registrar, teacher)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    Route::middleware('role:admin,registrar,teacher')->group(function () {
        // عرض الطلاب
        Route::get('/students', [StudentController::class, 'index'])->name('students.index');
        Route::get('/students/export-csv', [StudentController::class, 'exportCsv'])->name('students.export-csv');
        Route::get('/students/print-report', [StudentController::class, 'printReport'])->name('students.print-report');
        Route::get('/students/{student}', [StudentController::class, 'show'])->name('students.show');

        // الدرجات
        Route::get('/grades', [GradesController::class, 'index'])->name('grades.index');
        Route::get('/grades/fetch-students', [GradesController::class, 'fetchStudents'])->name('grades.fetch-students');
        Route::post('/grades', [GradesController::class, 'store'])->name('grades.store');
    });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // مسارات المدير والمراجع المالي (admin, auditor)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    Route::middleware('role:admin,auditor')->group(function () {
        // الرسوم الدراسية
        Route::get('/finance/fees', [FinanceController::class, 'feesIndex'])->name('finance.fees.index');
        Route::post('/finance/fees', [FinanceController::class, 'feesStore'])->name('finance.fees.store');
        Route::delete('/finance/fees/{fee}', [FinanceController::class, 'feesDestroy'])->name('finance.fees.destroy');

        // سندات المدفوعات
        Route::get('/finance/payments', [FinanceController::class, 'paymentsIndex'])->name('finance.payments.index');
        Route::get('/finance/payments/export-csv', [FinanceController::class, 'paymentsExportCsv'])->name('finance.payments.export-csv');
        Route::get('/finance/payments/print-report', [FinanceController::class, 'printReport'])->name('finance.payments.print-report');
        Route::get('/finance/payments/create', [FinanceController::class, 'paymentsCreate'])->name('finance.payments.create');
        Route::post('/finance/payments', [FinanceController::class, 'paymentsStore'])->name('finance.payments.store');

        // كشف الأرصدة
        Route::get('/finance/balances', [FinanceController::class, 'balances'])->name('finance.balances');

        // التقارير
        Route::get('/reports', [ReportsController::class, 'index'])->name('reports.index');
        Route::get('/reports/ranking', [ReportsController::class, 'classroomRanking'])->name('reports.ranking');
        Route::get('/reports/certificate/{student}', [ReportsController::class, 'studentCertificate'])->name('reports.certificate');
    });
});

require __DIR__ . '/auth.php';