<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreFeeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'classroom_id' => 'required|exists:classrooms,id',
            'title' => 'required|string|max:255',
            'amount' => 'required|numeric|min:0',
            'academic_year' => 'nullable|string',
        ];
    }

    public function messages(): array
    {
        return [
            'classroom_id.required' => 'الصف الدراسي مطلوب',
            'title.required' => 'عنوان الرسم مطلوب',
            'amount.required' => 'المبلغ مطلوب',
            'amount.min' => 'المبلغ يجب أن يكون 0 أو أكثر',
        ];
    }
}
