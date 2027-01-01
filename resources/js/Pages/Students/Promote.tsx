import React, { useState, useEffect } from 'react';
import { 
  GraduationCap, 
  CheckCircle2, 
  AlertCircle,
  Users,
  Search,
  ChevronLeft,
  Loader2
} from 'lucide-react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';

interface Classroom {
    id: number;
    name: string;
    level_order: number;
}

interface Student {
    id: number;
    full_name: string;
    admission_number: string;
    gpa: number | null;
    reject_reason: string | null;
}

const Promote = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const selectedClassroomId = Number(searchParams.get('classroom_id')) || 0;
    const [error, setError] = useState<string | null>(null);

    const { data: classrooms = [] } = useQuery({
        queryKey: ['classrooms'],
        queryFn: () => apiCall<Classroom[]>('cmd_get_classrooms', { token }),
    });

    const { data: students = [], error: queryError } = useQuery({
        queryKey: ['promotable_students', selectedClassroomId],
        queryFn: () => apiCall<Student[]>('cmd_get_promotable_students', { token, classroom_id: selectedClassroomId }),
        enabled: !!selectedClassroomId,
    });

    useEffect(() => {
        if (queryError) setError(queryError.message);
    }, [queryError]);

    const sortedClassrooms = [...classrooms].sort((a, b) => a.level_order - b.level_order);
    const currentIndex = sortedClassrooms.findIndex(c => c.id === selectedClassroomId);
    const nextClassroom = currentIndex >= 0 && currentIndex < sortedClassrooms.length - 1 ? sortedClassrooms[currentIndex + 1] : null;

    // Only eligible students (without reject_reason)
    const eligibleIds = students.filter((s: Student) => !s.reject_reason).map((s: Student) => s.id);

    const promoteMutation = useMutation({
        mutationFn: () => apiCall('cmd_promote_students', {
            token,
            student_ids: eligibleIds,
            from_classroom_id: selectedClassroomId,
            to_classroom_id: nextClassroom?.id,
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['promotable_students'] });
            navigate(`/students?promoted=${eligibleIds.length}`, { replace: true });
        },
        onError: (err: any) => {
            setError(err.message);
        },
    });

    const promoteError = promoteMutation.error ? (promoteMutation.error as Error).message : null;

    const handleClassroomChange = (id: string) => {
        setError(null);
        navigate(`/students/promote?classroom_id=${id}`, { replace: true });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (eligibleIds.length === 0) return;
        promoteMutation.mutate();
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">نظام ترفيع الطلاب</h2>
                    <p className="text-slate-500 font-medium">نقل الطلاب الناجحين تلقائياً إلى المستويات الأعلى</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100">
                        <h3 className="font-bold text-primary-navy mb-6 flex items-center gap-2">
                            <Search size={14} className="text-accent-blue" />
                            <span>اختيار الفصل الحالي</span>
                        </h3>
                        <div className="space-y-3">
                            {classrooms.map((c: Classroom) => (
                                <button
                                    key={c.id}
                                    onClick={() => handleClassroomChange(c.id.toString())}
                                    className={`w-full text-right px-5 py-4 rounded-2xl font-bold transition-all flex items-center justify-between group ${selectedClassroomId === c.id ? 'bg-accent-blue text-white shadow-lg shadow-accent-blue/20' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                >
                                    <span>{c.name}</span>
                                    <ChevronLeft size={16} className={selectedClassroomId === c.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 transition-opacity'} />
                                </button>
                            ))}
                        </div>
                    </div>

                    {selectedClassroomId > 0 && nextClassroom && (
                        <div className="bg-success-emerald/5 p-8 rounded-[32px] border border-success-emerald/10 border-dashed">
                            <p className="text-xs font-black text-success-emerald uppercase tracking-widest mb-2">المستوى التالي</p>
                            <h4 className="text-xl font-display font-black text-primary-navy">{nextClassroom.name}</h4>
                            <p className="text-sm text-slate-500 mt-2">سيتم نقل الطلاب المختارين إلى هذا الفصل.</p>
                        </div>
                    )}
                </div>

                <div className="lg:col-span-3 space-y-6">
                    {!selectedClassroomId ? (
                        <div className="bg-white h-[500px] rounded-[40px] border border-slate-100 flex flex-col items-center justify-center text-center p-10">
                            <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center text-slate-200 mb-6">
                                <Users size={32} />
                            </div>
                            <h3 className="text-2xl font-display font-black text-primary-navy">ابدأ عملية الترفيع</h3>
                            <p className="text-slate-400 font-medium max-w-sm mt-2">قم باختيار الفصل الدراسي من القائمة الجانبية لعرض الطلاب الناجحين والمؤهلين للترفيع.</p>
                        </div>
                    ) : error ? (
                        <div className="p-8 bg-danger-red/5 rounded-[40px] border border-danger-red/20">
                            <p className="text-danger-red font-bold">{error}</p>
                        </div>
                    ) : (
                        <div className="bg-white rounded-[40px] border border-slate-100 overflow-hidden shadow-sm flex flex-col h-full">
                            <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-accent-blue shadow-sm">
                                        <GraduationCap size={18} />
                                    </div>
                                    <div>
                                        <h3 className="font-display font-black text-xl text-primary-navy">الطلاب المؤهلون</h3>
                                        <p className="text-sm text-slate-400 font-medium">طلاب ناجحون بمتوسط ٥٠٪ أو أكثر</p>
                                    </div>
                                </div>
                                <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600">
                                    العدد: <span className="text-accent-blue">{students.length}</span>
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto max-h-[400px]">
                                {(() => {
                                    const eligible = students.filter((s: Student) => !s.reject_reason);
                                    const ineligible = students.filter((s: Student) => s.reject_reason);
                                    return (
                                        <>
                                            {eligible.length > 0 && (
                                                <>
                                                    <div className="px-8 py-3 bg-success-emerald/5 border-b border-success-emerald/10 flex items-center gap-2">
                                                        <CheckCircle2 size={14} className="text-success-emerald" />
                                                        <span className="text-xs font-black text-success-emerald uppercase tracking-wider">
                                                            مؤهلون للترفيع ({eligible.length})
                                                        </span>
                                                    </div>
                                                    {eligible.map((student: Student) => (
                                                        <div key={student.id} className="flex items-center justify-between px-8 py-4 hover:bg-slate-50/50 transition-colors border-b border-slate-50">
                                                            <div className="flex items-center gap-4">
                                                                <div className="w-10 h-10 bg-success-emerald/10 rounded-xl flex items-center justify-center text-success-emerald">
                                                                    <CheckCircle2 size={16} />
                                                                </div>
                                                                <div>
                                                                    <span className="font-bold text-primary-navy">{student.full_name}</span>
                                                                    <span className="mr-3 text-sm text-slate-400 arabic-number">#{student.admission_number}</span>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-3">
                                                                <span className="text-sm font-bold text-success-emerald arabic-number">{student.gpa}%</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </>
                                            )}
                                            {ineligible.length > 0 && (
                                                <>
                                                    <div className="px-8 py-3 bg-amber-50/50 border-b border-amber-100 flex items-center gap-2">
                                                        <AlertCircle size={14} className="text-amber-500" />
                                                        <span className="text-xs font-black text-amber-600 uppercase tracking-wider">
                                                            غير مؤهلين ({ineligible.length}) — أسباب الرفض
                                                        </span>
                                                    </div>
                                                    {ineligible.map((student: Student) => (
                                                        <div key={student.id} className="px-8 py-4 hover:bg-slate-50/50 transition-colors border-b border-slate-50">
                                                            <div className="flex items-center justify-between">
                                                                <div className="flex items-center gap-4">
                                                                    <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400">
                                                        <AlertCircle size={16} />
                                                                    </div>
                                                                    <div>
                                                                        <span className="font-bold text-primary-navy">{student.full_name}</span>
                                                                        <span className="mr-3 text-sm text-slate-400 arabic-number">#{student.admission_number}</span>
                                                                    </div>
                                                                </div>
                                                                <span className="text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-lg">{student.gpa != null ? `${student.gpa}%` : '--'}</span>
                                                            </div>
                                                            <div className="mt-1 mr-14">
                                                                <span className="text-xs text-danger-red">{student.reject_reason}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </>
                                            )}
                                            {students.length === 0 && (
                                                <div className="p-20 text-center space-y-4">
                                                    <AlertCircle size={28} className="mx-auto text-slate-200" />
                                                    <p className="text-slate-400 font-bold">لا يوجد طلاب في هذا الفصل.</p>
                                                </div>
                                            )}
                                        </>
                                    );
                                })()}
                            </div>

                            {promoteError && (
                                <div className="px-8 py-4 bg-danger-red/5 border-t border-danger-red/20">
                                    <p className="text-xs text-danger-red font-bold leading-relaxed whitespace-pre-line">{promoteError}</p>
                                </div>
                            )}

                            {students.length > 0 && nextClassroom && (
                                <div className="p-8 bg-slate-50 border-t border-slate-100">
                                    <form onSubmit={submit} className="flex flex-col md:flex-row items-center gap-6">
                                        <div className="flex-1 text-right">
                                            <p className="text-sm text-slate-500 font-medium">
                                                سيتم ترفيع <span className="font-black text-primary-navy">{eligibleIds.length}</span> طالب 
                                                {eligibleIds.length !== students.length && (
                                                    <span className="text-amber-500"> (من أصل {students.length} — الباقي لا يستوفي الشروط)</span>
                                                )}
                                                {' '}إلى <span className="font-black text-success-emerald">{nextClassroom.name}</span>
                                            </p>
                                        </div>
                                        <button
                                            type="submit"
                                            disabled={promoteMutation.isPending || eligibleIds.length === 0}
                                            className="w-full md:w-auto bg-primary-navy hover:bg-slate-800 text-white font-black py-4 px-10 rounded-2xl transition-all shadow-xl shadow-primary-navy/20 flex items-center justify-center gap-3 disabled:opacity-50"
                                        >
                                            {promoteMutation.isPending ? (
                                                <Loader2 size={16} className="animate-spin" />
                                            ) : (
                                                <GraduationCap size={16} />
                                            )}
                                            <span>{promoteMutation.isPending ? 'جاري الترفيع...' : 'تنفيذ عملية الترفيع'}</span>
                                        </button>
                                    </form>
                                </div>
                            )}
                            
                            {selectedClassroomId > 0 && !nextClassroom && (
                                <div className="p-8 bg-amber-50 border-t border-amber-100 flex items-center gap-4 text-amber-700">
                                    <AlertCircle size={18} />
                                    <p className="text-sm font-bold">هذا الفصل هو أعلى مستوى في النظام حالياً. لا يوجد مستوى تالي للترفيع إليه.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Promote;
