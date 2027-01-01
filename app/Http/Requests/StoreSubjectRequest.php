<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreSubjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50',
            'classroom_id' => 'required|exists:classrooms,id',
            'max_score' => 'required|integer|min:1',
            'pass_score' => 'required|integer|min:0|lte:max_score',
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'اسم المادة مطلوب',
            'code.required' => 'رمز المادة مطلوب',
            'classroom_id.required' => 'الصف الدراسي مطلوب',
            'max_score.required' => 'الدرجة العظمى مطلوبة',
            'pass_score.required' => 'درجة النجاح مطلوبة',
            'pass_score.lte' => 'درجة النجاح يجب ألا تتجاوز الدرجة العظمى',
        ];
    }
}
