<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->index('classroom_id');
            $table->index('admission_number');
            $table->index('full_name');
            $table->index('is_active');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->index('student_id');
            $table->index('payment_date');
            $table->index('receipt_number');
            $table->index('created_by');
        });

        Schema::table('grades', function (Blueprint $table) {
            $table->index('student_id');
            $table->index('subject_id');
            $table->index('term_id');
        });

        Schema::table('fees', function (Blueprint $table) {
            $table->index('classroom_id');
        });

        Schema::table('subjects', function (Blueprint $table) {
            $table->index('classroom_id');
        });

        Schema::table('terms', function (Blueprint $table) {
            $table->index('academic_year_id');
            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropIndex(['classroom_id']);
            $table->dropIndex(['admission_number']);
            $table->dropIndex(['full_name']);
            $table->dropIndex(['is_active']);
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropIndex(['student_id']);
            $table->dropIndex(['payment_date']);
            $table->dropIndex(['receipt_number']);
            $table->dropIndex(['created_by']);
        });

        Schema::table('grades', function (Blueprint $table) {
            $table->dropIndex(['student_id']);
            $table->dropIndex(['subject_id']);
            $table->dropIndex(['term_id']);
        });

        Schema::table('fees', function (Blueprint $table) {
            $table->dropIndex(['classroom_id']);
        });

        Schema::table('subjects', function (Blueprint $table) {
            $table->dropIndex(['classroom_id']);
        });

        Schema::table('terms', function (Blueprint $table) {
            $table->dropIndex(['academic_year_id']);
            $table->dropIndex(['is_active']);
        });
    }
};
