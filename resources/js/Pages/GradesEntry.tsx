import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  Save, 
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Calculator
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import type { ClassroomData, TermData, SubjectData } from '../types';

interface GradeRow {
    student_id: number;
    student_name: string;
    subject_id: number;
    subject_name: string;
    score: number;
    max_score: number;
    pass_score: number;
    remarks: string | null;
}

interface GradeStudent {
    id: number;
    full_name: string;
    grades: Array<{ subject_id: number; score: number | null; max_score: number }>;
}

const GradesEntry = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const [selectedAcademicYear, setSelectedAcademicYear] = useState('');
    const [selectedClassroom, setSelectedClassroom] = useState('');
    const [selectedTerm, setSelectedTerm] = useState('');
    const [gradesData, setGradesData] = useState<Record<number, Record<number, string>>>({});
    const [showSuccess, setShowSuccess] = useState(false);
    const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const { data: academicYears = [] } = useQuery<Array<{ id: number; name: string; is_active: boolean }>>({
        queryKey: ['grades-academic-years'],
        queryFn: () => apiCall('cmd_get_academic_years', { token }),
    });

    useEffect(() => {
        if (academicYears.length > 0 && !selectedAcademicYear) {
            const active = academicYears.find(y => y.is_active);
            if (active) {
                setSelectedAcademicYear(active.id.toString());
            } else {
                setSelectedAcademicYear(academicYears[0].id.toString());
            }
        }
    }, [academicYears, selectedAcademicYear]);

    const { data: termsData } = useQuery<TermData[]>({
        queryKey: ['grades-terms', selectedAcademicYear],
        queryFn: () => apiCall<TermData[]>('cmd_get_terms', { 
            token, 
            academic_year_id: selectedAcademicYear ? Number(selectedAcademicYear) : undefined 
        }),
        enabled: !!selectedAcademicYear,
    });

    const { data: classroomsData } = useQuery<ClassroomData[]>({
        queryKey: ['grades-classrooms'],
        queryFn: () => apiCall<ClassroomData[]>('cmd_get_classrooms', { token }),
    });

    const terms = useMemo(() => {
        return (termsData || []).filter(t => 
            t.term_type === 'main' || 
            t.name === 'الفترة الأولى' || 
            t.name === 'الفترة الثانية'
        );
    }, [termsData]);

    const classrooms = classroomsData || [];
    const activeTermId = terms.find(t => t.is_active)?.id || terms[0]?.id;

    useEffect(() => {
        if (activeTermId) {
            setSelectedTerm(activeTermId.toString());
        } else {
            setSelectedTerm('');
        }
    }, [activeTermId]);

    const [shouldFetch, setShouldFetch] = useState(false);

    const { data: gradeRows, isLoading: loading, error: fetchError } = useQuery<GradeRow[]>({
        queryKey: ['studentsForGrades', selectedClassroom, selectedTerm],
        queryFn: () => apiCall<GradeRow[]>('cmd_fetch_students_for_grades', {
            token,
            classroom_id: Number(selectedClassroom),
            term_id: Number(selectedTerm),
        }),
        enabled: shouldFetch && selectedClassroom !== '' && selectedTerm !== '',
    });

    const studentsList = useMemo<GradeStudent[]>(() => {
        if (!gradeRows || gradeRows.length === 0) return [];
        const map = new Map<number, GradeStudent>();
        for (const row of gradeRows) {
            if (!map.has(row.student_id)) {
                map.set(row.student_id, {
                    id: row.student_id,
                    full_name: row.student_name,
                    grades: [],
                });
            }
            const student = map.get(row.student_id)!;
            student.grades.push({
                subject_id: row.subject_id,
                score: row.score > 0 ? row.score : null,
                max_score: row.max_score,
            });
        }
        return Array.from(map.values());
    }, [gradeRows]);

    useEffect(() => {
        if (studentsList.length > 0) {
            const initial: Record<number, Record<number, string>> = {};
            studentsList.forEach((student) => {
                initial[student.id] = {};
                student.grades.forEach((grade) => {
                    initial[student.id][grade.subject_id] = grade.score?.toString() || '';
                });
            });
            setGradesData(initial);
        }
    }, [studentsList]);

    const subjects = useMemo<SubjectData[]>(() => {
        if (!gradeRows || gradeRows.length === 0) return [];
        const map = new Map<number, SubjectData>();
        for (const row of gradeRows) {
            if (!map.has(row.subject_id)) {
                map.set(row.subject_id, {
                    id: row.subject_id,
                    name: row.subject_name,
                    code: '',
                    classroom_id: Number(selectedClassroom),
                    max_score: row.max_score,
                    pass_score: row.pass_score,
                });
            }
        }
        return Array.from(map.values());
    }, [gradeRows, selectedClassroom]);

    // Calculate total score and ranking per student
    const studentTotalsAndRanks = useMemo(() => {
        if (!studentsList || studentsList.length === 0) return new Map<number, { totalScore: number; totalMax: number; rank: number }>();
        
        const totalMax = subjects.reduce((sum, s) => sum + s.max_score, 0);

        const calculated = studentsList.map((student) => {
            let totalScore = 0;
            subjects.forEach((sub) => {
                const raw = gradesData[student.id]?.[sub.id];
                if (raw) {
                    const parsed = parseFloat(raw);
                    if (!isNaN(parsed)) {
                        totalScore += parsed;
                    }
                }
            });
            return { studentId: student.id, totalScore, totalMax };
        });

        // Sort descending by totalScore to calculate ranks
        const sorted = [...calculated].sort((a, b) => b.totalScore - a.totalScore);

        const resultMap = new Map<number, { totalScore: number; totalMax: number; rank: number }>();
        sorted.forEach((item, index) => {
            let rank = index + 1;
            if (index > 0 && item.totalScore === sorted[index - 1].totalScore) {
                rank = resultMap.get(sorted[index - 1].studentId)?.rank || index + 1;
            }
            resultMap.set(item.studentId, {
                totalScore: item.totalScore,
                totalMax: item.totalMax,
                rank
            });
        });

        return resultMap;
    }, [studentsList, gradesData, subjects]);

    const handleFetch = () => {
        if (!selectedClassroom || !selectedTerm) return;
        setShowSuccess(false);
        setShouldFetch(true);
    };

    const handleGradeChange = (studentId: number, subjectId: number, score: string, maxScore: number) => {
        if (score !== '' && parseInt(score) > maxScore) {
            alert(`تنبيه: الدرجة المدخلة (${score}) أكبر من الدرجة الكاملة لهذه المادة (${maxScore})`);
            return;
        }
        setGradesData(prev => ({
            ...prev,
            [studentId]: {
                ...(prev[studentId] || {}),
                [subjectId]: score
            }
        }));
    };

    const buildGradeInputs = useCallback(() => {
        const inputs: Array<{
            student_id: number;
            subject_id: number;
            term_id: number;
            score: number;
            max_score: number;
            remarks: string | null;
        }> = [];

        for (const student of studentsList) {
            for (const grade of student.grades) {
                const raw = gradesData[student.id]?.[grade.subject_id];
                const scoreVal = raw ? parseFloat(raw) : 0;
                const actualMax = gradeRows?.find(r => r.student_id === student.id && r.subject_id === grade.subject_id)?.max_score ?? grade.max_score;
                inputs.push({
                    student_id: student.id,
                    subject_id: grade.subject_id,
                    term_id: Number(selectedTerm),
                    score: scoreVal,
                    max_score: actualMax,
                    remarks: null,
                });
            }
        }
        return inputs;
    }, [studentsList, gradesData, gradeRows, selectedTerm]);

    const saveMutation = useMutation({
        mutationFn: () =>
            apiCall('cmd_save_grades', { token, term_id: Number(selectedTerm), grades: buildGradeInputs() }),
        onSuccess: () => {
            setShowSuccess(true);
            queryClient.invalidateQueries({ queryKey: ['studentsForGrades', selectedClassroom, selectedTerm] });
            if (successTimer.current) clearTimeout(successTimer.current);
            successTimer.current = setTimeout(() => {
                setShowSuccess(false);
                successTimer.current = null;
            }, 3000);
        },
        onError: (err: any) => {
            alert('خطأ أثناء حفظ الدرجات: ' + (err.message || err));
        },
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!studentsList) return;

        let hasEmpty = false;
        studentsList.forEach(student => {
            subjects.forEach((sub: SubjectData) => {
                if (!gradesData[student.id]?.[sub.id]) {
                    hasEmpty = true;
                }
            });
        });

        if (hasEmpty) {
            if (!confirm('تنبيه: توجد خانات درجات فارغة، هل تريد الاستمرار في الحفظ؟')) {
                return;
            }
        }

        saveMutation.mutate();
    };

    useEffect(() => {
        return () => { if (successTimer.current) clearTimeout(successTimer.current); };
    }, []);

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-12">
            {showSuccess && (
                <div className="bg-success-emerald text-white p-6 rounded-[24px] shadow-xl flex items-center gap-4 animate-in slide-in-from-top-10 duration-500">
                    <CheckCircle2 size={24} />
                    <div>
                        <h4 className="font-black text-lg">تم حفظ الدرجات وحساب المجموع والترتيب بنجاح!</h4>
                        <p className="font-bold opacity-80 text-sm">تم تحديث سجلات الطلاب والمجموع الكلي والترتيب الأكاديمي.</p>
                    </div>
                </div>
            )}

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">إدخال الدرجات والترتيب الأكاديمي</h2>
                    <p className="text-slate-500 font-medium">أدخل درجات كافة المواد مع الحساب الفوري للمجموع الكلي والمركز/الترتيب لكل طالب</p>
                </div>
            </div>

            <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase mr-1">العام الدراسي</label>
                    <select 
                        value={selectedAcademicYear} 
                        onChange={e => {
                            setSelectedAcademicYear(e.target.value);
                            setSelectedTerm('');
                            setGradesData({});
                            setShouldFetch(false);
                        }}
                        className="w-full bg-slate-50 border-none rounded-2xl px-4 py-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-accent-blue/20 cursor-pointer"
                    >
                        <option value="">اختر العام الدراسي</option>
                        {academicYears.map(y => (
                            <option key={y.id} value={y.id}>
                                {y.name} {y.is_active ? '(نشط)' : ''}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase mr-1">الفترة الدراسية</label>
                    <select 
                        value={selectedTerm} 
                        onChange={e => setSelectedTerm(e.target.value)}
                        className="w-full bg-slate-50 border-none rounded-2xl px-4 py-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-accent-blue/20 cursor-pointer"
                    >
                        <option value="">اختر الفترة</option>
                        {terms.map(t => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase mr-1">الصف الدراسي (المستوى)</label>
                    <select 
                        value={selectedClassroom} 
                        onChange={e => setSelectedClassroom(e.target.value)}
                        className="w-full bg-slate-50 border-none rounded-2xl px-4 py-3.5 text-sm font-bold outline-none focus:ring-2 focus:ring-accent-blue/20 cursor-pointer"
                    >
                        <option value="">اختر الصف</option>
                        {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                <div className="flex items-end">
                    <button 
                        onClick={handleFetch}
                        disabled={!selectedClassroom || !selectedTerm || loading}
                        className="w-full bg-primary-navy hover:bg-slate-800 text-white font-bold py-3.5 rounded-2xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-slate-200"
                    >
                        {loading ? <Loader2 className="animate-spin" /> : <Download size={16} />}
                        <span>عرض جدول الطلاب</span>
                    </button>
                </div>
            </div>

            {loading && (
                <div className="bg-white p-20 rounded-[32px] border-2 border-dashed border-slate-100 text-center space-y-4">
                    <Loader2 size={32} className="animate-spin mx-auto text-accent-blue" />
                    <p className="text-slate-400 font-bold">جاري تحميل البيانات وتجهيز المصفوفة...</p>
                </div>
            )}

            {fetchError && !loading && (
                <div className="bg-danger-red/5 p-8 rounded-[32px] border border-danger-red/20 text-center">
                    <AlertCircle size={24} className="mx-auto text-danger-red mb-3" />
                    <p className="text-danger-red font-bold">خطأ في تحميل البيانات</p>
                    <p className="text-danger-red/60 text-sm mt-2">{(fetchError as Error).message}</p>
                </div>
            )}

            {studentsList && studentsList.length > 0 && !loading ? (
                <form onSubmit={submit} className="space-y-8">
                    <div className="bg-white rounded-[32px] shadow-2xl border border-slate-100 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-right border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase font-black border-b border-slate-200">
                                        <th className="px-6 py-5 sticky start-0 bg-slate-50 z-10 border-s border-slate-200 min-w-[200px]">اسم الطالب</th>
                                        {subjects.map((sub: SubjectData) => (
                                            <th key={sub.id} className="px-4 py-5 text-center min-w-[110px]">
                                                <div className="text-primary-navy text-xs mb-1">{sub.name}</div>
                                                <div className="text-[9px] opacity-50 font-bold">من {sub.max_score}</div>
                                            </th>
                                        ))}
                                        <th className="px-5 py-5 text-center min-w-[130px] text-accent-blue bg-accent-blue/5">
                                            <div className="flex items-center justify-center gap-1">
                                                <Calculator size={14} />
                                                <span>المجموع الكلي</span>
                                            </div>
                                        </th>
                                        <th className="px-5 py-5 text-center min-w-[120px] text-amber-600 bg-amber-50/50">
                                            <div className="flex items-center justify-center gap-1">
                                                <Trophy size={14} />
                                                <span>المركز (الترتيب)</span>
                                            </div>
                                        </th>
                                        <th className="px-4 py-5 text-center">الحالة</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {studentsList.map((student, sIdx) => {
                                        const studentStats = studentTotalsAndRanks.get(student.id) || { totalScore: 0, totalMax: 0, rank: 1 };

                                        return (
                                            <tr key={student.id} className="hover:bg-slate-50/50 transition-all group">
                                                <td className="px-6 py-5 font-bold text-primary-navy sticky start-0 bg-white group-hover:bg-slate-50 z-10 border-s border-slate-200">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-bold">
                                                            {sIdx + 1}
                                                        </div>
                                                        <span className="line-clamp-1">{student.full_name}</span>
                                                    </div>
                                                </td>
                                                {subjects.map((sub: SubjectData, subIdx: number) => {
                                                    const score = gradesData[student.id]?.[sub.id] || '';
                                                    const isFailing = score !== '' && parseInt(score) < sub.pass_score;
                                                    
                                                    return (
                                                        <td key={sub.id} className="px-2 py-4">
                                                            <div className="flex justify-center">
                                                                <input 
                                                                    type="number" 
                                                                    placeholder="-"
                                                                    value={score}
                                                                    onChange={e => handleGradeChange(student.id, sub.id, e.target.value, sub.max_score)}
                                                                    className={`w-20 bg-slate-50/50 border-2 rounded-xl px-2 py-2 text-center font-black text-sm outline-none transition-all focus:ring-4 arabic-number ${
                                                                        isFailing 
                                                                        ? 'border-danger-red/20 text-danger-red focus:border-danger-red focus:ring-danger-red/5' 
                                                                        : 'border-transparent text-accent-blue focus:border-accent-blue focus:ring-accent-blue/5 focus:bg-white'
                                                                    }`}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === 'Enter' || e.key === 'ArrowDown') {
                                                                            e.preventDefault();
                                                                            const nextInput = document.querySelector(`tr:nth-child(${sIdx + 2}) td:nth-child(${subIdx + 2}) input`) as HTMLInputElement;
                                                                            nextInput?.focus();
                                                                            nextInput?.select();
                                                                        } else if (e.key === 'ArrowUp') {
                                                                            e.preventDefault();
                                                                            const prevInput = document.querySelector(`tr:nth-child(${sIdx}) td:nth-child(${subIdx + 2}) input`) as HTMLInputElement;
                                                                            prevInput?.focus();
                                                                            prevInput?.select();
                                                                        }
                                                                    }}
                                                                />
                                                            </div>
                                                        </td>
                                                    );
                                                })}
                                                
                                                {/* TOTAL MARKS COLUMN */}
                                                <td className="px-4 py-4 text-center bg-accent-blue/[0.02]">
                                                    <span className="font-display font-black text-accent-blue text-sm arabic-number">
                                                        {studentStats.totalScore}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 font-bold mr-1">/ {studentStats.totalMax}</span>
                                                </td>

                                                {/* STUDENT RANK COLUMN */}
                                                <td className="px-4 py-4 text-center bg-amber-50/30">
                                                    <span className={`inline-flex items-center gap-1 font-black text-xs px-3 py-1 rounded-full ${
                                                        studentStats.rank === 1 ? 'bg-amber-100 text-amber-800 ring-2 ring-amber-300' :
                                                        studentStats.rank === 2 ? 'bg-slate-200 text-slate-700' :
                                                        studentStats.rank === 3 ? 'bg-orange-100 text-orange-800' :
                                                        'bg-slate-100 text-slate-600'
                                                    }`}>
                                                        {studentStats.rank === 1 ? '🥇 المركز الأول' :
                                                         studentStats.rank === 2 ? '🥈 المركز الثاني' :
                                                         studentStats.rank === 3 ? '🥉 المركز الثالث' :
                                                         `المركز #${studentStats.rank}`}
                                                    </span>
                                                </td>

                                                <td className="px-4 py-5 text-center">
                                                    <CheckCircle2 size={14} className="text-success-emerald opacity-0 group-hover:opacity-100 mx-auto" />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex items-center justify-between p-8 bg-primary-navy rounded-[32px] text-white shadow-2xl">
                        <div>
                            <h4 className="font-bold text-lg">حفظ كافة البيانات؟</h4>
                            <p className="text-white/60 text-sm">سيتم تحديث درجات ومجموع وترتيب {studentsList.length} طلاب دفعة واحدة.</p>
                        </div>
                        <button 
                            type="submit"
                            disabled={saveMutation.isPending}
                            className="bg-white text-primary-navy hover:bg-accent-blue hover:text-white font-black px-12 py-4 rounded-2xl shadow-xl transition-all flex items-center gap-3 disabled:opacity-50"
                        >
                            {saveMutation.isPending ? <Loader2 className="animate-spin" /> : <Save size={18} />}
                            <span>{saveMutation.isPending ? 'جاري الحفظ...' : 'حفظ الدرجات والترتيب'}</span>
                        </button>
                    </div>
                </form>
            ) : null}

            {!loading && shouldFetch && studentsList?.length === 0 && !fetchError && (
                <div className="bg-white p-20 rounded-[32px] border-2 border-dashed border-amber-300 text-center space-y-4">
                    <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto text-amber-400">
                        <AlertCircle size={24} />
                    </div>
                    <p className="text-amber-600 font-bold text-lg">لا يوجد طلاب في هذا المستوى</p>
                    <p className="text-slate-400 font-medium">تأكد من إضافة الطلاب إلى هذا الصف الدراسي أولاً.</p>
                </div>
            )}

            {!loading && !shouldFetch && (
                <div className="bg-white p-20 rounded-[32px] border-2 border-dashed border-slate-100 text-center space-y-4">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
                        <AlertCircle size={24} />
                    </div>
                    <p className="text-slate-400 font-bold italic">الرجاء اختيار الفترة والصف ثم الضغط على "عرض جدول الطلاب" لإدخال المواد وحساب المجموع والترتيب تلقائياً.</p>
                </div>
            )}
        </div>
    );
};

export default GradesEntry;
