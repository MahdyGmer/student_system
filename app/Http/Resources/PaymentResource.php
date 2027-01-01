<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class PaymentResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'student_id' => $this->student_id,
            'student_name' => $this->relationLoaded('student') ? $this->student?->full_name : null,
            'admission_number' => $this->relationLoaded('student') ? $this->student?->admission_number : null,
            'amount' => (float) $this->amount,
            'payment_date' => $this->payment_date,
            'payment_method' => $this->payment_method,
            'payment_method_label' => $this->payment_method === 'cash' ? 'نقداً' : 'تحويل',
            'receipt_number' => $this->receipt_number,
            'notes' => $this->notes,
            'created_by_name' => $this->relationLoaded('creator') ? $this->creator?->name : null,
            'created_at' => $this->created_at,
        ];
    }
}
