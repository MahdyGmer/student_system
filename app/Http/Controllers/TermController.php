<?php

namespace App\Http\Controllers;

use App\Models\Term;
use App\Models\AcademicYear;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class TermController extends Controller
{
    public function index()
    {
        $activeYear = AcademicYear::where('is_active', true)->first();

        if (!$activeYear) {
            $activeYear = AcademicYear::firstOrCreate(
                ['name' => date('Y') . '-' . (date('Y') + 1)],
                [
                    'start_date' => date('Y-01-01'),
                    'end_date' => date('Y-12-31'),
                    'is_active' => true,
                ]
            );


        }

        return Inertia::render('Terms/Index', [
            'terms' => Term::where('academic_year_id', $activeYear->id)->get(),
            'activeYear' => $activeYear,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'academic_year_id' => 'required|exists:academic_years,id',
        ]);

        $termsCount = Term::where('academic_year_id', $request->academic_year_id)->count();
        $validated['is_active'] = $termsCount === 0;

        Term::create($validated);

        return redirect()->back()->with('success', 'تم إضافة الفصل الدراسي بنجاح!');
    }

    public function activate(Term $term)
    {
        DB::transaction(function () use ($term) {
            Term::where('academic_year_id', $term->academic_year_id)->update(['is_active' => false]);
            $term->update(['is_active' => true]);
        });

        return redirect()->back()->with('success', 'تم تفعيل الفصل الدراسي بنجاح!');
    }

    public function destroy(Term $term)
    {
        if ($term->grades()->count() > 0) {
            return redirect()->back()->with('error', 'لا يمكن حذف هذا الفصل لوجود درجات مسجلة فيه!');
        }

        $term->delete();

        return redirect()->back()->with('success', 'تم حذف الفصل الدراسي بنجاح!');
    }
}
