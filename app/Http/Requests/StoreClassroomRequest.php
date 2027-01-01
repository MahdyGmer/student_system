<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreClassroomRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => 'required|string|max:255|unique:classrooms',
            'level_order' => 'required|integer|min:0|unique:classrooms,level_order',
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'اسم المستوى مطلوب',
            'name.unique' => 'اسم المستوى مستخدم بالفعل',
            'level_order.required' => 'ترتيب المستوى مطلوب',
        ];
    }
}
