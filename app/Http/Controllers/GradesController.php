<?php

namespace App\Http\Controllers;

use App\Models\Classroom;
use App\Models\Term;
use App\Services\GradeService;
use App\Http\Requests\StoreGradeRequest;
use Illuminate\Http\Request;
use Inertia\Inertia;

class GradesController extends Controller
{
    public function __construct(
        protected GradeService $gradeService
    ) {}

    public function index()
    {
        $activeTerm = Term::where('is_active', true)->first();

        return Inertia::render('GradesEntry', [
            'classrooms' => Classroom::with('subjects')->orderBy('level_order')->get(),
            'terms' => Term::all(),
            'activeTermId' => $activeTerm ? $activeTerm->id : null,
        ]);
    }

    public function fetchStudents(Request $request)
    {
        $request->validate([
            'classroom_id' => 'required|exists:classrooms,id',
            'term_id' => 'nullable|exists:terms,id',
        ]);

        return response()->json(
            $this->gradeService->fetchStudentsWithGrades(
                $request->classroom_id,
                $request->term_id
            )
        );
    }

    public function store(StoreGradeRequest $request)
    {
        $this->gradeService->saveGrades(
            $request->term_id,
            $request->grades_data
        );

        return back()->with('success', 'تم حفظ جميع الدرجات بنجاح');
    }
}
