import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { 
  Calendar, 
  CheckCircle2, 
  AlertCircle,
  Flag,
  Layers,
  Clock,
  Plus,
  Save,
  X,
  CalendarDays
} from 'lucide-react';

interface Term {
    id: number;
    name: string;
    is_active: boolean;
}

interface AcademicYear {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    is_active: boolean;
}

const TermsIndex = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const [activating, setActivating] = useState<number | null>(null);
    const [showAddYear, setShowAddYear] = useState(false);
    const [yearForm, setYearForm] = useState({ name: '', start_date: '', end_date: '' });
    const [savingYear, setSavingYear] = useState(false);
    const [selectedYearId, setSelectedYearId] = useState<number>(0);

    const { data: years = [] } = useQuery<AcademicYear[]>({
        queryKey: ['academic_years'],
        queryFn: () => apiCall<AcademicYear[]>('cmd_get_academic_years', { token }),
    });

    // Auto-select active year or first year
    React.useEffect(() => {
        if (selectedYearId === 0 && years.length > 0) {
            const active = years.find(y => y.is_active);
            setSelectedYearId(active ? active.id : years[0].id);
        }
    }, [years]);

    const selectedYear = years.find(y => y.id === selectedYearId);
    const yearId = selectedYear?.id ?? 0;

    const { data: terms = [], refetch: refetchTerms } = useQuery<Term[]>({
        queryKey: ['terms', yearId],
        queryFn: () => apiCall<Term[]>('cmd_get_terms', { token, academic_year_id: yearId }),
        enabled: yearId > 0,
    });

    const handleActivate = async (id: number) => {
        setActivating(id);
        try {
            await apiCall('cmd_activate_term', { token, id });
            await refetchTerms();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActivating(null);
        }
    };

    const handleAddYear = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!yearForm.name.trim()) return;
        setSavingYear(true);
        try {
            const newYear = await apiCall<AcademicYear>('cmd_create_academic_year', {
                token,
                name: yearForm.name,
                start_date: yearForm.start_date || new Date().toISOString().split('T')[0],
                end_date: yearForm.end_date || new Date().toISOString().split('T')[0],
            });
            await queryClient.invalidateQueries({ queryKey: ['academic_years'] });
            setSelectedYearId(newYear.id);
            setShowAddYear(false);
            setYearForm({ name: '', start_date: '', end_date: '' });
        } catch (err: any) {
            alert(err.message);
        } finally {
            setSavingYear(false);
        }
    };

    const period1 = terms.find(t => t.name === 'الفترة الأولى');
    const period2 = terms.find(t => t.name === 'الفترة الثانية');

    return (
        <div className="max-w-4xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="text-center space-y-4">
                <h2 className="text-4xl font-display font-black text-primary-navy">الفصول الدراسية</h2>
                <p className="text-slate-500 font-medium max-w-2xl mx-auto">
                    إدارة الأعوام الدراسية والفترات
                </p>
            </div>

            {/* قسم العام الدراسي */}
            <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
                <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 mb-6">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-accent-blue/10 rounded-[20px] flex items-center justify-center text-accent-blue">
                            <CalendarDays size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-primary-navy">العام الدراسي</h3>
                            <p className="text-sm text-slate-400 font-medium">اختر العام الدراسي أو أنشئ عاماً جديداً</p>
                        </div>
                    </div>
                    {!showAddYear && (
                        <button
                            onClick={() => setShowAddYear(true)}
                            className="bg-accent-blue hover:bg-accent-blue/90 text-white font-black py-3 px-6 rounded-2xl transition-all shadow-xl shadow-accent-blue/20 flex items-center gap-2"
                        >
                            <Plus size={16} />
                            <span>عام دراسي جديد</span>
                        </button>
                    )}
                </div>

                {showAddYear && (
                    <form onSubmit={handleAddYear} className="bg-slate-50 p-6 rounded-3xl mb-6 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700">اسم العام الدراسي</label>
                                <input
                                    type="text"
                                    value={yearForm.name}
                                    onChange={e => setYearForm(prev => ({ ...prev, name: e.target.value }))}
                                    placeholder="مثال: 2025/2026"
                                    className="w-full bg-white border-2 border-transparent rounded-2xl px-5 py-3 focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-bold text-slate-600"
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700">تاريخ البداية</label>
                                <input
                                    type="date"
                                    value={yearForm.start_date}
                                    onChange={e => setYearForm(prev => ({ ...prev, start_date: e.target.value }))}
                                    className="w-full bg-white border-2 border-transparent rounded-2xl px-5 py-3 focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-bold text-slate-600"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700">تاريخ النهاية</label>
                                <input
                                    type="date"
                                    value={yearForm.end_date}
                                    onChange={e => setYearForm(prev => ({ ...prev, end_date: e.target.value }))}
                                    className="w-full bg-white border-2 border-transparent rounded-2xl px-5 py-3 focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-bold text-slate-600"
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-3 pt-2">
                            <button
                                type="submit"
                                disabled={savingYear}
                                className="bg-accent-blue hover:bg-accent-blue/90 text-white font-black py-3 px-8 rounded-2xl transition-all shadow-xl shadow-accent-blue/20 flex items-center gap-2 disabled:opacity-50"
                            >
                                <Save size={14} />
                                <span>حفظ</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => { setShowAddYear(false); setYearForm({ name: '', start_date: '', end_date: '' }); }}
                                className="px-6 py-3 bg-slate-200 text-slate-500 font-bold rounded-2xl hover:bg-slate-300 transition-all"
                            >
                                <X size={14} />
                            </button>
                        </div>
                        <p className="text-xs text-slate-400 font-medium">سيتم إنشاء الفترة الأولى والثانية تلقائياً عند إنشاء العام الدراسي.</p>
                    </form>
                )}

                {years.length > 0 ? (
                    <select
                        value={selectedYearId}
                        onChange={e => setSelectedYearId(Number(e.target.value))}
                        className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl px-5 py-4 focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-bold text-slate-600 text-lg"
                    >
                        {years.map((y: AcademicYear) => (
                            <option key={y.id} value={y.id}>
                                {y.name}{y.is_active ? ' ✓ (النشطة)' : ''}
                            </option>
                        ))}
                    </select>
                ) : (
                    <div className="text-center py-6">
                        <Calendar size={32} className="mx-auto text-slate-200 mb-3" />
                        <p className="text-slate-400 font-bold">لا توجد أعوام دراسية بعد</p>
                        <p className="text-sm text-slate-400 mt-1">أنشئ عاماً دراسياً جديداً للبدء</p>
                    </div>
                )}
            </div>

            {/* قسم الفترات الدراسية */}
            {selectedYear ? (
                <>
                    <div className="text-center">
                        <h3 className="text-2xl font-display font-black text-primary-navy">
                            الفترات الدراسية — {selectedYear.name}
                        </h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        {[period1, period2].filter(Boolean).map((term) => (
                            <div 
                                key={term!.id} 
                                className={`bg-white p-12 rounded-[56px] shadow-sm border-4 transition-all relative overflow-hidden group ${term!.is_active ? 'border-success-emerald bg-success-emerald/[0.02]' : 'border-slate-100 hover:border-accent-blue/30'}`}
                            >
                                {term!.is_active && (
                                    <div className="absolute top-0 start-0 bg-success-emerald text-white px-8 py-3 rounded-be-[32px] font-black text-xs uppercase tracking-widest flex items-center gap-2">
                                        <CheckCircle2 size={16} />
                                        <span>النشطة الآن</span>
                                    </div>
                                )}

                                <div className="space-y-8">
                                    <div className="flex flex-col items-center text-center gap-6">
                                        <div className={`w-24 h-24 rounded-[32px] flex items-center justify-center transition-all ${term!.is_active ? 'bg-success-emerald text-white shadow-2xl shadow-success-emerald/30' : 'bg-slate-50 text-slate-300 group-hover:bg-accent-blue/10 group-hover:text-accent-blue'}`}>
                                            <Layers size={32} />
                                        </div>
                                        <div>
                                            <h3 className="text-3xl font-black text-primary-navy">{term!.name}</h3>
                                            <p className="text-slate-400 font-bold mt-2">
                                                {term!.name === 'الفترة الأولى' ? 'رصد درجات الفترة الأولى' : 'رصد درجات الفترة الثانية'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="pt-6">
                                        {!term!.is_active ? (
                                            <button 
                                                onClick={() => handleActivate(term!.id)}
                                                disabled={activating === term!.id}
                                                className="w-full bg-primary-navy text-white font-black py-5 rounded-3xl hover:bg-slate-800 transition-all shadow-xl shadow-primary-navy/20 flex items-center justify-center gap-3 text-lg disabled:opacity-50"
                                            >
                                                <Flag size={18} />
                                                <span>تفعيل {term!.name}</span>
                                            </button>
                                        ) : (
                                            <div className="w-full bg-success-emerald text-white font-black py-5 rounded-3xl text-center shadow-xl shadow-success-emerald/20 flex items-center justify-center gap-3 text-lg">
                                                <Clock size={18} />
                                                <span>قيد العمل حالياً</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                        {terms.length === 0 && (
                            <div className="md:col-span-2 bg-white h-[200px] rounded-[40px] border border-slate-100 flex flex-col items-center justify-center text-center p-10">
                                <AlertCircle size={28} className="text-slate-200 mb-3" />
                                <p className="text-slate-400 font-bold">لا توجد فترات دراسية لهذا العام</p>
                            </div>
                        )}
                    </div>
                </>
            ) : years.length === 0 ? null : (
                <div className="bg-white h-[300px] rounded-[40px] border border-slate-100 flex flex-col items-center justify-center text-center p-10">
                    <Calendar size={40} className="text-slate-200 mb-4" />
                    <p className="text-slate-400 font-bold text-lg">اختر عاماً دراسياً لعرض الفترات</p>
                </div>
            )}

            <div className="bg-primary-navy p-10 rounded-[48px] text-white relative overflow-hidden">
                <div className="absolute top-0 start-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                <div className="relative z-10 flex gap-8 items-start">
                    <div className="w-16 h-16 bg-white/10 rounded-3xl flex items-center justify-center flex-shrink-0">
                        <AlertCircle size={24} className="text-accent-blue" />
                    </div>
                    <div className="space-y-2">
                        <h4 className="text-xl font-black">ملاحظة للمدير العام</h4>
                        <p className="text-white/60 font-medium leading-relaxed">
                            تفعيل الفترة الثانية يعني أن درجات الفترة الأولى قد اكتملت. 
                            يمكنك التبديل بين الفترتين في أي وقت لمراجعة الدرجات أو تعديلها.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TermsIndex;
