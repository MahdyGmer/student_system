import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Trash2,
  TrendingUp,
  Search,
  Wallet,
  Banknote,
  X,
  Coins,
  AlertCircle,
  School,
  ChevronRight,
  CheckCircle2
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import ValidationErrors from '@/Components/ValidationErrors';

interface FeeItem {
    id: number;
    classroom_id: number;
    classroom_name: string;
    title: string;
    amount: number;
    academic_year: string | null;
}

interface Classroom {
    id: number;
    name: string;
    level_order: number;
    students_count: number | null;
}

const FeesIndex = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const [selectedClassroomId, setSelectedClassroomId] = useState<number | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [showCustomInput, setShowCustomInput] = useState(false);
    const [customTitle, setCustomTitle] = useState('');
    const [formTitle, setFormTitle] = useState('رسوم دراسية');
    const [formAmount, setFormAmount] = useState('');
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});

    const { data: classrooms = [] } = useQuery<Classroom[]>({
        queryKey: ['fees-classrooms'],
        queryFn: () => apiCall<Classroom[]>('cmd_get_classrooms', { token }),
    });

    const { data: allFees = [] } = useQuery<FeeItem[]>({
        queryKey: ['fees-list'],
        queryFn: () => apiCall<FeeItem[]>('cmd_get_fees', { token }),
    });

    // Auto-select first classroom if none selected
    useEffect(() => {
        if (selectedClassroomId === null && classrooms.length > 0) {
            setSelectedClassroomId(classrooms[0].id);
        }
    }, [classrooms]);

    const selectedClassroom = classrooms.find(c => c.id === selectedClassroomId);
    const classroomFees = allFees.filter(f => f.classroom_id === selectedClassroomId);

    const createFeeMutation = useMutation({
        mutationFn: (data: { classroom_id: number | null; title: string; amount: number; academic_year: string }) =>
            apiCall('cmd_create_fee', { token, ...data }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fees-list'] });
            setIsAdding(false);
            setShowCustomInput(false);
            setCustomTitle('');
            setFormTitle('رسوم دراسية');
            setFormAmount('');
            setFormErrors({});
        },
        onError: (err: Error) => {
            try {
                const parsed = JSON.parse(err.message);
                setFormErrors(parsed);
            } catch {
                setFormErrors({ general: err.message });
            }
        },
    });

    const deleteFeeMutation = useMutation({
        mutationFn: (id: number) =>
            apiCall('cmd_delete_fee', { token, id }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fees-list'] });
        },
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const amt = parseFloat(formAmount);
        if (isNaN(amt) || amt <= 0) {
            setFormErrors({ amount: 'يرجى إدخال مبلغ صالح أكبر من الصفر' });
            return;
        }
        createFeeMutation.mutate({
            classroom_id: selectedClassroomId,
            title: formTitle,
            amount: amt,
            academic_year: new Date().getFullYear().toString(),
        });
    };

    const handleDelete = (id: number) => {
        if (confirm('هل أنت متأكد من حذف هذه الرسوم؟')) {
            deleteFeeMutation.mutate(id);
        }
    };

    const totalAllFees = allFees.reduce((sum, f) => sum + Number(f.amount), 0);

    const handleTitleChange = (val: string) => {
        if (val === 'custom') {
            setShowCustomInput(true);
            setFormTitle(customTitle);
        } else {
            setShowCustomInput(false);
            setFormTitle(val);
        }
    };

    // Group fees by classroom for card statistics
    const getClassroomFeesSummary = (classroomId: number) => {
        const fees = allFees.filter(f => f.classroom_id === classroomId);
        const total = fees.reduce((sum, f) => sum + Number(f.amount), 0);
        return { count: fees.length, total };
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">إدارة الرسوم الدراسية</h2>
                    <p className="text-slate-500 font-medium">عرض المستويات على شكل بطاقات وتحديد الالتزامات المالية لكل صف</p>
                </div>
                <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4 px-8">
                    <div className="w-12 h-12 bg-teal-50 text-teal-600 rounded-2xl flex items-center justify-center">
                        <TrendingUp size={22} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">إجمالي الرسوم المعرفة بالسيستم</p>
                        <p className="text-2xl font-display font-black text-primary-navy arabic-number">
                            {totalAllFees.toLocaleString()} <span className="text-xs font-bold text-slate-400">ج.س</span>
                        </p>
                    </div>
                </div>
            </div>

            {/* CLASSROOM FEES CARDS GRID */}
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display font-black text-xl text-primary-navy">بطاقات الصفوف والمستويات الدراسية</h3>
                    <span className="text-xs font-bold text-slate-400">إجمالي {classrooms.length} مستويات</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {classrooms.map((c) => {
                        const { count, total } = getClassroomFeesSummary(c.id);
                        const isSelected = selectedClassroomId === c.id;

                        return (
                            <div
                                key={c.id}
                                onClick={() => { setSelectedClassroomId(c.id); setIsAdding(false); }}
                                className={`bg-white rounded-[28px] p-6 border-2 transition-all cursor-pointer relative flex flex-col justify-between group ${
                                    isSelected 
                                        ? 'border-accent-blue shadow-xl ring-4 ring-accent-blue/10 bg-accent-blue/[0.01]' 
                                        : 'border-slate-100 hover:border-slate-300 shadow-sm hover:shadow-md'
                                }`}
                            >
                                <div>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 font-black text-sm flex items-center justify-center arabic-number">
                                            #{c.level_order}
                                        </div>
                                        <span className={`text-xs font-black px-3 py-1 rounded-full ${isSelected ? 'bg-accent-blue text-white' : 'bg-slate-100 text-slate-500'}`}>
                                            {count} أنواع رسوم
                                        </span>
                                    </div>

                                    <h4 className="text-xl font-display font-black text-primary-navy mb-2 group-hover:text-accent-blue transition-colors">
                                        {c.name}
                                    </h4>

                                    <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-400">إجمالي الرسوم</span>
                                        <span className="text-lg font-black text-accent-blue arabic-number">
                                            {total.toLocaleString()} <span className="text-xs font-normal text-slate-400">ج.س</span>
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-6">
                                    <div className={`w-full py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all ${
                                        isSelected ? 'bg-accent-blue text-white shadow-md' : 'bg-slate-100 text-slate-600 group-hover:bg-accent-blue group-hover:text-white'
                                    }`}>
                                        <Wallet size={14} />
                                        <span>{isSelected ? 'المستوى المحدد حالياً' : 'تحديد وإدارة الرسوم'}</span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* SELECTED CLASSROOM FEES DETAILS SECTION */}
            {selectedClassroom && (
                <div className="bg-white rounded-[32px] p-8 shadow-sm border border-slate-200 space-y-6 animate-in fade-in slide-in-from-top-4 duration-500">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-6">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-primary-navy text-white rounded-2xl flex items-center justify-center font-black">
                                <Wallet size={20} />
                            </div>
                            <div>
                                <h3 className="text-2xl font-display font-black text-primary-navy">
                                    بنود رسوم {selectedClassroom.name}
                                </h3>
                                <p className="text-xs text-slate-400 font-bold mt-0.5">
                                    إجمالي الرسوم المقررة: <span className="text-accent-blue font-black arabic-number">{classroomFees.reduce((s, f) => s + Number(f.amount), 0).toLocaleString()} ج.س</span>
                                </p>
                            </div>
                        </div>

                        {!isAdding && (
                            <button 
                                onClick={() => setIsAdding(true)}
                                className="bg-accent-blue hover:bg-accent-blue/90 text-white px-6 py-3 rounded-2xl font-black text-xs flex items-center gap-2 transition-all shadow-lg shadow-accent-blue/20"
                            >
                                <Plus size={16} />
                                <span>إضافة بند رسوم جديد</span>
                            </button>
                        )}
                    </div>

                    {/* Form to add fee */}
                    {isAdding && (
                        <div className="bg-slate-50 p-8 rounded-[28px] border-2 border-accent-blue/20 shadow-sm animate-in zoom-in-95 duration-300">
                            <div className="flex items-center justify-between mb-4">
                                <h4 className="font-black text-lg text-primary-navy">إضافة رسم جديد لصف {selectedClassroom.name}</h4>
                                <button onClick={() => setIsAdding(false)} className="p-2 text-slate-400 hover:text-slate-600">
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                                <div className="md:col-span-3">
                                    <ValidationErrors errors={formErrors} />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-600 uppercase tracking-widest mr-2">مسمى الرسوم</label>
                                    <select 
                                        value={showCustomInput ? 'custom' : formTitle}
                                        onChange={e => handleTitleChange(e.target.value)}
                                        className="w-full bg-white border-2 border-slate-200 rounded-2xl px-5 py-3.5 outline-none font-bold text-slate-700 cursor-pointer focus:border-accent-blue"
                                    >
                                        <option value="رسوم دراسية">رسوم دراسية</option>
                                        <option value="رسوم تسجيل">رسوم تسجيل</option>
                                        <option value="القسط الأول">القسط الأول</option>
                                        <option value="القسط الثاني">القسط الثاني</option>
                                        <option value="القسط الثالث">القسط الثالث</option>
                                        <option value="رسوم زي مدرسي">رسوم زي مدرسي</option>
                                        <option value="رسوم كتب">رسوم كتب</option>
                                        <option value="رسوم ترحيل / مواصلات">رسوم ترحيل / مواصلات</option>
                                        <option value="رسوم امتحانات">رسوم امتحانات</option>
                                        <option value="رسوم أنشطة">رسوم أنشطة</option>
                                        <option value="custom">مسمى مخصص...</option>
                                    </select>

                                    {showCustomInput && (
                                        <input 
                                            type="text"
                                            value={customTitle}
                                            onChange={e => {
                                                setCustomTitle(e.target.value);
                                                setFormTitle(e.target.value);
                                            }}
                                            placeholder="ادخل المسمى المخصص هنا..."
                                            className="w-full mt-2 bg-white border-2 border-slate-200 rounded-2xl px-5 py-3.5 outline-none font-bold text-slate-700"
                                        />
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-600 uppercase tracking-widest mr-2">المبلغ (جنيه)</label>
                                    <div className="relative">
                                        <input 
                                            type="number"
                                            value={formAmount}
                                            onChange={e => setFormAmount(e.target.value)}
                                            className="w-full bg-white border-2 border-slate-200 rounded-2xl px-5 py-3.5 outline-none font-bold text-slate-700 arabic-number focus:border-accent-blue"
                                            placeholder="0.00"
                                        />
                                        <Banknote className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <button 
                                        type="submit"
                                        disabled={createFeeMutation.isPending}
                                        className="flex-1 bg-accent-blue text-white font-black py-3.5 rounded-2xl hover:bg-accent-blue/90 transition-all shadow-md"
                                    >
                                        حفظ الرسوم
                                    </button>
                                    <button 
                                        type="button"
                                        onClick={() => setIsAdding(false)}
                                        className="px-5 py-3.5 bg-slate-200 text-slate-600 rounded-2xl font-bold hover:bg-slate-300 transition-all"
                                    >
                                        إلغاء
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Fees Cards Grid for selected classroom */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {classroomFees.map((fee) => (
                            <div key={fee.id} className="bg-slate-50 p-6 rounded-[24px] border border-slate-200 flex items-center justify-between group hover:bg-white hover:border-accent-blue/30 hover:shadow-md transition-all">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-white rounded-2xl border border-slate-200 flex items-center justify-center text-slate-400 group-hover:bg-accent-blue/10 group-hover:text-accent-blue transition-all">
                                        <Coins size={22} />
                                    </div>
                                    <div>
                                        <h4 className="font-black text-primary-navy text-base">{fee.title}</h4>
                                        <p className="text-xl font-display font-black text-accent-blue arabic-number mt-1">
                                            {Number(fee.amount).toLocaleString()} 
                                            <span className="text-xs font-bold text-slate-400 mr-1">ج.س</span>
                                        </p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => handleDelete(fee.id)}
                                    className="p-3 bg-white text-slate-400 hover:bg-danger-red/10 hover:text-danger-red rounded-xl border border-slate-200 transition-all"
                                    title="حذف هذا البند"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        ))}

                        {classroomFees.length === 0 && !isAdding && (
                            <div className="col-span-full p-12 bg-slate-50 rounded-[28px] border border-dashed border-slate-300 text-center space-y-3">
                                <AlertCircle size={32} className="mx-auto text-slate-300" />
                                <p className="text-slate-500 font-bold">لا توجد رسوم معرفة لهذا المستوى حالياً</p>
                                <button 
                                    onClick={() => setIsAdding(true)}
                                    className="text-accent-blue font-black text-xs underline"
                                >
                                    اضف اول نوع رسوم لهذا الفصل
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default FeesIndex;
