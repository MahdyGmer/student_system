<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $student = $this->route('student');
        $studentId = $student instanceof \App\Models\Student ? $student->id : $student;

        return [
            'full_name' => 'required|string|max:255',
            'father_name' => 'required|string|max:255',
            'classroom_id' => 'required|exists:classrooms,id',
            'admission_number' => 'required|string|unique:students,admission_number,' . ($studentId ?? 'NULL'),
            'date_of_birth' => 'required|date',
            'gender' => 'required|in:male,female',
            'address' => 'nullable|string',
            'phone_number' => 'required|string',
            'image' => 'nullable|image|mimes:jpeg,png,jpg,gif|max:2048',
            'previous_debt' => 'nullable|numeric|min:0',
            'previous_study_year' => 'nullable|string|max:255',
        ];
    }

    public function messages(): array
    {
        return [
            'full_name.required' => 'اسم الطالب مطلوب',
            'father_name.required' => 'اسم الأب مطلوب',
            'classroom_id.required' => 'الصف الدراسي مطلوب',
            'classroom_id.exists' => 'الصف الدراسي غير موجود',
            'admission_number.required' => 'رقم القيد مطلوب',
            'admission_number.unique' => 'رقم القيد مستخدم بالفعل',
            'date_of_birth.required' => 'تاريخ الميلاد مطلوب',
            'date_of_birth.date' => 'تاريخ الميلاد غير صحيح',
            'gender.required' => 'الجنس مطلوب',
            'gender.in' => 'الجنس يجب أن يكون ذكر أو أنثى',
            'phone_number.required' => 'رقم الهاتف مطلوب',
            'image.image' => 'الملف يجب أن يكون صورة',
            'image.max' => 'حجم الصورة يجب ألا يتجاوز 2 ميجابايت',
        ];
    }
}
