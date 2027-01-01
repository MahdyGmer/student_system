<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('classrooms', function (Blueprint $table) {
            $table->index('level_order');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->index('role');
        });

        Schema::table('academic_years', function (Blueprint $table) {
            $table->index('is_active');
        });

        Schema::table('terms', function (Blueprint $table) {
            $table->unique(['academic_year_id', 'name']);
        });
    }

    public function down(): void
    {
        Schema::table('classrooms', function (Blueprint $table) {
            $table->dropIndex(['level_order']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role']);
        });

        Schema::table('academic_years', function (Blueprint $table) {
            $table->dropIndex(['is_active']);
        });

        Schema::table('terms', function (Blueprint $table) {
            $table->dropUnique(['academic_year_id', 'name']);
        });
    }
};
