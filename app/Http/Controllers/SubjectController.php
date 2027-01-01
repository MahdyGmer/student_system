<?php

namespace App\Http\Controllers;

use App\Models\Subject;
use App\Models\Classroom;
use App\Http\Requests\StoreSubjectRequest;
use Illuminate\Http\Request;
use Inertia\Inertia;

class SubjectController extends Controller
{
    public function index(Request $request)
    {
        $classrooms = Classroom::orderBy('level_order')->get();
        $selectedClassroomId = $request->input('classroom_id');
        $subjects = [];

        if ($selectedClassroomId) {
            $subjects = Subject::where('classroom_id', $selectedClassroomId)->get();
        }

        return Inertia::render('Subjects/Index', [
            'classrooms' => $classrooms,
            'subjects' => $subjects,
            'selectedClassroomId' => (int) $selectedClassroomId,
        ]);
    }

    public function store(StoreSubjectRequest $request)
    {
        Subject::create($request->validated());

        return redirect()->back()->with('success', 'تم إضافة المادة بنجاح!');
    }

    public function update(StoreSubjectRequest $request, Subject $subject)
    {
        $subject->update($request->validated());

        return redirect()->back()->with('success', 'تم تحديث المادة بنجاح!');
    }

    public function destroy(Subject $subject)
    {
        if ($subject->grades()->count() > 0) {
            return redirect()->back()->with('error', 'لا يمكن حذف المادة لوجود درجات مسجلة للطلاب فيها!');
        }

        $subject->delete();

        return redirect()->back()->with('success', 'تم حذف المادة بنجاح!');
    }
}
