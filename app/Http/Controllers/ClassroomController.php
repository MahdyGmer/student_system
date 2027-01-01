<?php

namespace App\Http\Controllers;

use App\Models\Classroom;
use App\Models\Subject;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class ClassroomController extends Controller
{
    public function index()
    {
        return Inertia::render('Classrooms/Index', [
            'classrooms' => Classroom::withCount('students')
                ->orderBy('level_order')
                ->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:classrooms',
            'level_order' => 'required|integer',
        ]);

        $classroom = DB::transaction(function () use ($validated) {
            $classroom = Classroom::create($validated);

        $baseSubjects = [
            'قرآن كريم', 'تربية إسلامية', 'لغة عربية', 'رياضيات', 'لغة انجليزية',
        ];

        if (!str_contains($classroom->name, 'روضة')) {
            $baseSubjects[] = 'علوم';
        }

        $subjectCodes = [
            'قرآن كريم' => 'QURAN',
            'تربية إسلامية' => 'ISLAM',
            'لغة عربية' => 'ARAB',
            'رياضيات' => 'MATH',
            'لغة انجليزية' => 'ENG',
            'علوم' => 'SCI',
        ];

        foreach ($baseSubjects as $subjectName) {
            $code = ($subjectCodes[$subjectName] ?? 'SUB') . '-' . $classroom->id . '-' . rand(10, 99);

            Subject::create([
                'name' => $subjectName,
                'classroom_id' => $classroom->id,
                'code' => $code,
                'max_score' => 100,
                'pass_score' => 50,
            ]);
        }

            return $classroom;
        });

        return redirect()->back()->with('success', 'تم إضافة المستوى مع مواده الأساسية بنجاح!');
    }

    public function update(Request $request, Classroom $classroom)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:classrooms,name,' . $classroom->id,
            'level_order' => 'required|integer',
        ]);

        $classroom->update($validated);

        return redirect()->back()->with('success', 'تم تحديث البيانات بنجاح!');
    }

    public function destroy(Classroom $classroom)
    {
        if ($classroom->students()->count() > 0) {
            return redirect()->back()->with('error', 'لا يمكن حذف هذا المستوى لوجود طلاب مسجلين به!');
        }

        DB::transaction(function () use ($classroom) {
            $classroom->subjects()->delete();
            $classroom->fees()->delete();
            $classroom->delete();
        });

        return redirect()->back()->with('success', 'تم حذف المستوى مع المواد والرسوم المرتبطة بنجاح!');
    }
}
