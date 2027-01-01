<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('student_enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('classroom_id')->constrained()->cascadeOnDelete();
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->string('status')->default('active'); // active, promoted, failed, etc.
            $table->timestamps();

            $table->unique(['student_id', 'academic_year_id']);
        });

        // ترحيل البيانات الحالية لربطها بالعام الدراسي النشط
        $activeYear = DB::table('academic_years')->where('is_active', 1)->first();
        if ($activeYear) {
            $students = DB::table('students')->whereNull('deleted_at')->whereNotNull('classroom_id')->get();
            $now = now();
            foreach ($students as $student) {
                DB::table('student_enrollments')->insertOrIgnore([
                    'student_id' => $student->id,
                    'classroom_id' => $student->classroom_id,
                    'academic_year_id' => $activeYear->id,
                    'status' => 'active',
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('student_enrollments');
    }
};
