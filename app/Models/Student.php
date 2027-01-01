<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Student extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'full_name', 'father_name', 'classroom_id', 'admission_number',
        'date_of_birth', 'gender', 'address', 'phone_number', 'image',
        'is_active', 'previous_debt', 'previous_study_year',
    ];

    protected function casts(): array
    {
        return [
            'date_of_birth' => 'date:Y-m-d',
            'is_active' => 'boolean',
            'previous_debt' => 'decimal:2',
        ];
    }

    public function classroom()
    {
        return $this->belongsTo(Classroom::class);
    }

    public function enrollments()
    {
        return $this->hasMany(StudentEnrollment::class);
    }

    public function grades()
    {
        return $this->hasMany(Grade::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    public function scopeWithBalances(Builder $query, ?AcademicYear $activeYear = null): Builder
    {
        $paymentsSub = Payment::selectRaw('student_id, COALESCE(SUM(amount), 0) as total_paid')
            ->when($activeYear, fn($q) => $q->whereBetween('payment_date', [$activeYear->start_date, $activeYear->end_date]))
            ->groupBy('student_id');

        $feesSub = Fee::selectRaw('classroom_id, COALESCE(SUM(amount), 0) as total_fees')
            ->groupBy('classroom_id');

        $query = $query
            ->select(['students.*'])
            ->with('classroom:id,name')
            ->leftJoinSub($paymentsSub, 'pay', 'pay.student_id', '=', 'students.id')
            ->leftJoinSub($feesSub, 'fee', 'fee.classroom_id', '=', 'students.classroom_id')
            ->selectRaw('
                COALESCE(fee.total_fees, 0) + COALESCE(students.previous_debt, 0) as total_fees,
                COALESCE(pay.total_paid, 0) as total_paid_sql,
                (COALESCE(fee.total_fees, 0) + COALESCE(students.previous_debt, 0) - COALESCE(pay.total_paid, 0)) as balance
            ');

        // تطبيق فلترة السنة النشطة باستخدام جدول القيود التاريخية لضمان ظهور الطلاب الذين لم يسددوا بعد
        if ($activeYear) {
            $query->whereHas('enrollments', function($q) use ($activeYear) {
                $q->where('academic_year_id', $activeYear->id);
            });
        }

        return $query;
    }
}
