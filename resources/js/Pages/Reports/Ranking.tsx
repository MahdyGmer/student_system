import React from 'react';
import { 
  Trophy, 
  Medal, 
  Star,
  TrendingUp,
  Award
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import StudentAvatar from '@/Components/StudentAvatar';

interface RankingItem {
    student_id: number;
    student_name: string;
    classroom_name: string;
    total_score: number;
    max_total: number;
    percentage: number;
    rank: number;
    admission_number: string;
}

const RankingIndex = () => {
    const token = getToken();
    const [searchParams, setSearchParams] = useSearchParams();
    const selectedClassroomId = searchParams.get('classroom_id') || '';
    const selectedTermId = searchParams.get('term_id') || '';

    const { data: classrooms = [] } = useQuery({
        queryKey: ['classrooms'],
        queryFn: () => apiCall<any[]>('cmd_get_classrooms', { token }),
    });

    const { data: terms = [] } = useQuery({
        queryKey: ['terms'],
        queryFn: () => apiCall<any[]>('cmd_get_terms', { token }),
    });

    const { data: rankings = [] } = useQuery({
        queryKey: ['rankings', selectedClassroomId, selectedTermId],
        queryFn: () => apiCall<RankingItem[]>('cmd_get_classroom_ranking', { token, classroom_id: Number(selectedClassroomId), term_id: Number(selectedTermId) }),
        enabled: !!selectedClassroomId && !!selectedTermId,
    });

    const handleFilter = (classroomId: string, termId: string) => {
        const params: Record<string, string> = {};
        if (classroomId) params.classroom_id = classroomId;
        if (termId) params.term_id = termId;
        setSearchParams(params);
    };

    const topThree = rankings.slice(0, 3);
    const rest = rankings.slice(3);

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">لوحة الشرف والترتيب</h2>
                    <p className="text-slate-500 font-medium">عرض الطلاب المتفوقين وترتيب الفصل الدراسي</p>
                </div>
            </div>

            <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-wrap items-end gap-6">
                <div className="flex-1 min-w-[200px] space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">المستوى الدراسي</label>
                    <select 
                        value={selectedClassroomId}
                        onChange={(e) => handleFilter(e.target.value, selectedTermId)}
                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all"
                    >
                        <option value="">اختر المستوى</option>
                        {classrooms.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                <div className="flex-1 min-w-[200px] space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">الفصل الدراسي (الترم)</label>
                    <select 
                        value={selectedTermId}
                        onChange={(e) => handleFilter(selectedClassroomId, e.target.value)}
                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all"
                    >
                        <option value="">اختر الترم</option>
                        {terms.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                </div>
            </div>

            {rankings.length > 0 ? (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-end pt-10">
                        {topThree[1] && (
                            <div className="order-2 md:order-1 bg-white p-8 rounded-[48px] shadow-sm border border-slate-100 text-center space-y-4 relative animate-in slide-in-from-left-8 duration-700">
                                <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-12 h-12 bg-slate-200 rounded-full flex items-center justify-center text-slate-500 font-black border-4 border-white shadow-lg">2</div>
                                <div className="w-24 h-24 bg-slate-100 rounded-full mx-auto p-1 overflow-hidden">
                                    <StudentAvatar name={topThree[1].student_name} image={undefined} size={88} className="rounded-full" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-black text-primary-navy text-lg leading-tight mb-1">{topThree[1].student_name}</h3>
                                    <p className="text-slate-400 font-bold text-xs uppercase tracking-wider">المعدل: {topThree[1].percentage.toFixed(1)}%</p>
                                </div>
                                <div className="bg-slate-50 py-3 rounded-2xl flex items-center justify-center gap-2 text-slate-500 font-black arabic-number">
                                    <Award size={14} />
                                    <span>{topThree[1].total_score} نقطة</span>
                                </div>
                            </div>
                        )}

                        {topThree[0] && (
                            <div className="order-1 md:order-2 bg-primary-navy p-10 rounded-[56px] shadow-2xl shadow-primary-navy/20 text-center space-y-6 relative transform scale-110 z-10 animate-in zoom-in duration-700">
                                <div className="absolute -top-8 left-1/2 -translate-x-1/2 w-16 h-16 bg-amber-400 rounded-full flex items-center justify-center text-white border-4 border-white shadow-xl">
                                    <Trophy size={24} />
                                </div>
                                <div className="w-32 h-32 bg-white/10 rounded-full mx-auto p-1.5 overflow-hidden">
                                    <StudentAvatar name={topThree[0].student_name} image={undefined} size={116} className="rounded-full" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-black text-white text-2xl leading-tight mb-1">{topThree[0].student_name}</h3>
                                    <div className="flex items-center justify-center gap-1 text-amber-400">
                                        <Star size={14} fill="currentColor" />
                                        <Star size={14} fill="currentColor" />
                                        <Star size={14} fill="currentColor" />
                                        <Star size={14} fill="currentColor" />
                                        <Star size={14} fill="currentColor" />
                                    </div>
                                </div>
                                <div className="bg-white/10 py-4 rounded-3xl flex flex-col items-center gap-1 text-white">
                                    <p className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em]">المجموع الكلي</p>
                                    <p className="text-3xl font-display font-black arabic-number">{topThree[0].total_score} <span className="text-sm font-bold opacity-50">نقطة</span></p>
                                </div>
                                <p className="text-amber-400 font-black text-sm uppercase tracking-widest">الأول على الفصل</p>
                            </div>
                        )}

                        {topThree[2] && (
                            <div className="order-3 bg-white p-8 rounded-[48px] shadow-sm border border-slate-100 text-center space-y-4 relative animate-in slide-in-from-right-8 duration-700">
                                <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-12 h-12 bg-amber-700/10 rounded-full flex items-center justify-center text-amber-700 font-black border-4 border-white shadow-lg">3</div>
                                <div className="w-24 h-24 bg-slate-100 rounded-full mx-auto p-1 overflow-hidden">
                                    <StudentAvatar name={topThree[2].student_name} image={undefined} size={88} className="rounded-full" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-black text-primary-navy text-lg leading-tight mb-1">{topThree[2].student_name}</h3>
                                    <p className="text-slate-400 font-bold text-xs uppercase tracking-wider">المعدل: {topThree[2].percentage.toFixed(1)}%</p>
                                </div>
                                <div className="bg-slate-50 py-3 rounded-2xl flex items-center justify-center gap-2 text-slate-500 font-black arabic-number">
                                    <Award size={14} />
                                    <span>{topThree[2].total_score} نقطة</span>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden mt-16">
                        <div className="p-8 border-b border-slate-50 flex items-center justify-between">
                            <h3 className="font-black text-primary-navy flex items-center gap-2">
                                <TrendingUp size={16} className="text-accent-blue" />
                                <span>ترتيب بقية الفصل الدراسي</span>
                            </h3>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">إجمالي طلاب الفصل: {rankings.length}</p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full" dir="rtl">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-400 text-[10px] uppercase tracking-widest font-black border-b border-slate-100">
                                        <th className="px-8 py-5 text-start w-24">المركز</th>
                                        <th className="px-8 py-5 text-start">الطالب</th>
                                        <th className="px-8 py-5 text-center w-36">المجموع</th>
                                        <th className="px-8 py-5 text-center w-32">المعدل</th>
                                        <th className="px-8 py-5 text-center w-28">شهادة</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {rankings.map((item: RankingItem) => (
                                        <tr key={item.student_id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-8 py-5">
                                                <span className={`w-10 h-10 rounded-xl inline-flex items-center justify-center font-black arabic-number text-sm ${
                                                    item.rank <= 3 ? 'bg-primary-navy text-white shadow-lg' : 'bg-slate-100 text-slate-500'
                                                }`}>
                                                    {item.rank}
                                                </span>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-xl bg-slate-50 p-0.5 overflow-hidden border border-slate-100 shrink-0">
                                                        <StudentAvatar name={item.student_name} image={undefined} size={36} className="rounded-lg" />
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-primary-navy truncate">{item.student_name}</p>
                                                        <p className="text-[10px] font-black text-slate-400 uppercase">#{item.admission_number}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-center">
                                                <span className="font-black text-primary-navy arabic-number text-base">{item.total_score}</span>
                                                <span className="text-[10px] font-bold text-slate-400 mr-1">نقطة</span>
                                            </td>
                                            <td className="px-8 py-5 text-center">
                                                <span className="font-black text-accent-blue arabic-number">{item.percentage.toFixed(1)}%</span>
                                            </td>
                                            <td className="px-8 py-5 text-center">
                                                <Link 
                                                    to={`/students/${item.student_id}/certificate/${selectedTermId}`}
                                                    className="text-slate-300 hover:text-accent-blue transition-colors p-3 hover:bg-accent-blue/5 rounded-xl inline-flex items-center justify-center"
                                                    title="عرض الشهادة"
                                                >
                                                    <Medal size={16} />
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            ) : (
                <div className="bg-white p-32 rounded-[64px] border border-dashed border-slate-200 flex flex-col items-center justify-center text-center space-y-6">
                    <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                        <Trophy size={44} />
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-primary-navy">اختر المستوى الدراسي والفترة</h3>
                        <p className="text-slate-400 font-medium max-w-sm mx-auto mt-2">يرجى اختيار البيانات أعلاه لعرض قائمة المتفوقين وترتيب الفصل الدراسي.</p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RankingIndex;
