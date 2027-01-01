<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class StudentResource extends JsonResource
{
    public function toArray($request): array
    {
        $totalFees = $this->classroom ? $this->classroom->fees->sum('amount') : 0;
        $totalPaid = $this->payments->sum('amount');
        $previousDebt = $this->previous_debt ?? 0;
        $totalExpected = $totalFees + $previousDebt;
        $balance = $totalExpected - $totalPaid;

        return [
            'id' => $this->id,
            'full_name' => $this->full_name,
            'father_name' => $this->father_name,
            'admission_number' => $this->admission_number,
            'classroom_id' => $this->classroom_id,
            'classroom' => $this->classroom ? ['id' => $this->classroom->id, 'name' => $this->classroom->name] : null,
            'image' => $this->image ? Storage::disk('public')->url($this->image) : null,
            'date_of_birth' => $this->date_of_birth,
            'gender' => $this->gender,
            'gender_label' => $this->gender === 'male' ? 'ذكر' : 'أنثى',
            'address' => $this->address,
            'phone_number' => $this->phone_number,
            'is_active' => $this->is_active,
            'previous_debt' => (float) ($this->previous_debt ?? 0),
            'previous_study_year' => $this->previous_study_year,
            'payments' => $this->whenLoaded('payments', fn() => $this->payments->map(fn($p) => [
                'id' => $p->id,
                'amount' => $p->amount,
                'payment_date' => $p->payment_date,
                'receipt_number' => $p->receipt_number,
                'payment_method' => $p->payment_method,
            ])),
            'total_expected' => (float) $totalExpected,
            'total_paid' => (float) $totalPaid,
            'balance' => (float) $balance,
            'created_at' => $this->created_at,
        ];
    }
}
