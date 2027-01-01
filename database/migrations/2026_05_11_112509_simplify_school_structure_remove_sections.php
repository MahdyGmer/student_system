<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // إزالة section_id من جدول students (إن وُجد)
        if (Schema::hasColumn('students', 'section_id')) {
            Schema::table('students', function (Blueprint $table) {
                // SQLite: نستخدم dropColumn بدون dropForeign (غير مدعوم في SQLite)
                $table->dropColumn('section_id');
            });
        }

        // إزالة section_id من جدول grades (إن وُجد)
        if (Schema::hasColumn('grades', 'section_id')) {
            Schema::table('grades', function (Blueprint $table) {
                $table->dropColumn('section_id');
            });
        }

        // حذف جدول sections (إن وُجد)
        Schema::dropIfExists('sections');
    }

    public function down(): void
    {
        // لا يمكن التراجع عن هذه العملية
    }
};