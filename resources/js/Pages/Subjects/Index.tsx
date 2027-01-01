import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { 
  BookOpen, 
  Plus, 
  Edit2, 
  Trash2, 
  Search,
  ChevronLeft,
  Save,
  X,
  AlertCircle,
  GraduationCap,
  Target,
  Trophy
} from 'lucide-react';

interface Classroom {
    id: number;
    name: string;
}

interface Subject {
    id: number;
    name: string;
    code: string;
    max_score: number;
    pass_score: number;
}

const SubjectsIndex = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const [editingId, setEditingId] = useState<number | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [selectedClassroomId, setSelectedClassroomId] = useState<number | null>(null);
    const [form, setForm] = useState({
        name: '',
        code: '',
        classroom_id: 0,
        max_score: 100,
        pass_score: 50,
    });
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const { data: classrooms = [] } = useQuery<Classroom[]>({
        queryKey: ['classrooms'],
        queryFn: () => apiCall<Classroom[]>('cmd_get_classrooms', { token }),
    });

    const { data: subjects = [] } = useQuery<Subject[]>({
        queryKey: ['subjects', selectedClassroomId],
        queryFn: () => apiCall<Subject[]>('cmd_get_subjects', { token, classroom_id: selectedClassroomId }),
        enabled: !!selectedClassroomId,
    });

    const handleClassroomChange = (id: number) => {
        setSelectedClassroomId(id);
        setIsAdding(false);
        setEditingId(null);
    };

    const handleEdit = (subject: Subject) => {
        setEditingId(subject.id);
        setForm({
            name: subject.name,
            code: subject.code,
            classroom_id: selectedClassroomId!,
            max_score: subject.max_score,
            pass_score: subject.pass_score
        });
    };

    const handleCancel = () => {
        setEditingId(null);
        setIsAdding(false);
        setForm({ name: '', code: '', classroom_id: 0, max_score: 100, pass_score: 50 });
        setErrors({});
    };

    const submitAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setErrors({});
        try {
            await apiCall('cmd_create_subject', { token, name: form.name, code: form.code, classroom_id: form.classroom_id, max_score: form.max_score, pass_score: form.pass_score });
            setIsAdding(false);
            setForm({ name: '', code: '', classroom_id: 0, max_score: 100, pass_score: 50 });
            await queryClient.invalidateQueries({ queryKey: ['subjects', selectedClassroomId] });
        } catch (err: any) {
            setErrors({ name: err.message });
        } finally {
            setProcessing(false);
        }
    };

    const submitUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingId) return;
        setProcessing(true);
        setErrors({});
        try {
            await apiCall('cmd_update_subject', { token, id: editingId, name: form.name, code: form.code, classroom_id: form.classroom_id, max_score: form.max_score, pass_score: form.pass_score });
            setEditingId(null);
            setForm({ name: '', code: '', classroom_id: 0, max_score: 100, pass_score: 50 });
            await queryClient.invalidateQueries({ queryKey: ['subjects', selectedClassroomId] });
        } catch (err: any) {
            setErrors({ name: err.message });
        } finally {
            setProcessing(false);
        }
    };

    const handleDelete = async (id: number) => {
        if (confirm('هل أنت متأكد من حذف هذه المادة؟ سيتم الحذف فقط إذا كان لا يوجد درجات مسجلة لها.')) {
            try {
                await apiCall('cmd_delete_subject', { token, id });
                await queryClient.invalidateQueries({ queryKey: ['subjects', selectedClassroomId] });
            } catch (err: any) {
                alert(err.message);
            }
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">المناهج الدراسية</h2>
                    <p className="text-slate-500 font-medium">تخصيص المواد لكل فصل دراسي وتحديد درجات النجاح</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100">
                        <h3 className="font-bold text-primary-navy mb-6 flex items-center gap-2">
                            <Search size={14} className="text-accent-blue" />
                            <span>اختيار الفصل</span>
                        </h3>
                        <div className="space-y-3">
                            {classrooms.map(c => (
                                <button
                                    key={c.id}
                                    onClick={() => handleClassroomChange(c.id)}
                                    className={`w-full text-right px-5 py-4 rounded-2xl font-bold transition-all flex items-center justify-between group ${selectedClassroomId === c.id ? 'bg-accent-blue text-white shadow-lg shadow-accent-blue/20' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                >
                                    <span>{c.name}</span>
                                    <ChevronLeft size={16} className={selectedClassroomId === c.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 transition-opacity'} />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-3 space-y-6">
                    {!selectedClassroomId ? (
                        <div className="bg-white h-[500px] rounded-[40px] border border-slate-100 flex flex-col items-center justify-center text-center p-10">
                            <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center text-slate-200 mb-6">
                                <BookOpen size={32} />
                            </div>
                            <h3 className="text-2xl font-display font-black text-primary-navy">تخصيص المواد</h3>
                            <p className="text-slate-400 font-medium max-w-sm mt-2">قم باختيار الفصل الدراسي من القائمة الجانبية لإدارة المواد الخاصة به.</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xl font-black text-primary-navy flex items-center gap-2">
                                    <GraduationCap className="text-accent-blue" />
                                    <span>مواد {classrooms.find(c => c.id === selectedClassroomId)?.name}</span>
                                </h3>
                                {!isAdding && !editingId && (
                                    <button 
                                        onClick={() => { setForm(prev => ({ ...prev, classroom_id: selectedClassroomId })); setIsAdding(true); }}
                                        className="bg-accent-blue text-white px-6 py-3 rounded-2xl font-black text-sm flex items-center gap-2 hover:bg-accent-blue/90 transition-all shadow-lg shadow-accent-blue/20"
                                    >
                                        <Plus size={14} />
                                        <span>إضافة مادة</span>
                                    </button>
                                )}
                            </div>

                            {(isAdding || editingId) && (
                                <div className="bg-white p-8 rounded-[32px] border-2 border-accent-blue/10 shadow-sm animate-in zoom-in-95 duration-300">
                                    <div className="flex items-center justify-between mb-8">
                                        <h4 className="font-black text-primary-navy flex items-center gap-2">
                                            {editingId ? <Edit2 size={14} /> : <Plus size={14} />}
                                            <span>{editingId ? 'تعديل بيانات المادة' : 'إضافة مادة دراسية جديدة'}</span>
                                        </h4>
                                        <button onClick={handleCancel} className="text-slate-400 hover:text-slate-600 transition-colors">
                                            <X size={16} />
                                        </button>
                                    </div>

                                    <form onSubmit={editingId ? submitUpdate : submitAdd} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-slate-700">اسم المادة</label>
                                            <input 
                                                type="text"
                                                value={form.name}
                                                onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                                                placeholder="مثال: لغة عربية"
                                                className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-bold"
                                            />
                                            {errors.name && <p className="text-danger-red text-xs mt-1">{errors.name}</p>}
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-slate-700">رمز المادة</label>
                                            <input 
                                                type="text"
                                                value={form.code}
                                                onChange={e => setForm(prev => ({ ...prev, code: e.target.value }))}
                                                placeholder="AR-101"
                                                className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-bold uppercase"
                                            />
                                            {errors.code && <p className="text-danger-red text-xs mt-1">{errors.code}</p>}
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                                <Target size={16} className="text-primary-navy" />
                                                <span>الدرجة العظمى</span>
                                            </label>
                                            <input 
                                                type="number"
                                                value={form.max_score}
                                                onChange={e => setForm(prev => ({ ...prev, max_score: parseInt(e.target.value) }))}
                                                className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-bold arabic-number"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                                <Trophy size={16} className="text-success-emerald" />
                                                <span>درجة النجاح</span>
                                            </label>
                                            <input 
                                                type="number"
                                                value={form.pass_score}
                                                onChange={e => setForm(prev => ({ ...prev, pass_score: parseInt(e.target.value) }))}
                                                className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-bold arabic-number"
                                            />
                                        </div>

                                        <div className="md:col-span-2 flex items-center gap-3 pt-4">
                                            <button 
                                                type="submit"
                                                disabled={processing}
                                                className="flex-1 bg-accent-blue text-white font-black py-4 rounded-2xl transition-all shadow-xl shadow-accent-blue/20 flex items-center justify-center gap-2"
                                            >
                                                <Save size={14} />
                                                <span>{editingId ? 'تحديث البيانات' : 'حفظ المادة'}</span>
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            )}

                            <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
                                <table className="w-full text-right">
                                    <thead>
                                        <tr className="bg-slate-50/50 text-slate-400 text-[11px] uppercase tracking-widest font-black">
                                            <th className="px-8 py-5">المادة</th>
                                            <th className="px-8 py-5 text-center">الدرجة النهائية</th>
                                            <th className="px-8 py-5 text-center">درجة النجاح</th>
                                            <th className="px-8 py-5 text-center">الإجراءات</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {subjects.map((s) => (
                                            <tr key={s.id} className={`hover:bg-slate-50/50 transition-colors ${editingId === s.id ? 'bg-accent-blue/5' : ''}`}>
                                                <td className="px-8 py-5">
                                                    <div>
                                                        <p className="text-lg font-bold text-primary-navy">{s.name}</p>
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">كود: {s.code}</p>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-5 text-center">
                                                    <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-lg font-black arabic-number">{s.max_score}</span>
                                                </td>
                                                <td className="px-8 py-5 text-center">
                                                    <span className="bg-success-emerald/10 text-success-emerald px-3 py-1 rounded-lg font-black arabic-number">{s.pass_score}</span>
                                                </td>
                                                <td className="px-8 py-5">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button 
                                                            onClick={() => handleEdit(s)}
                                                            className="p-3 bg-slate-100 text-slate-500 hover:bg-accent-blue/10 hover:text-accent-blue rounded-xl transition-all"
                                                            title="تعديل"
                                                        >
                                                            <Edit2 size={16} />
                                                        </button>
                                                        <button 
                                                            onClick={() => handleDelete(s.id)}
                                                            className="p-3 bg-slate-100 text-slate-500 hover:bg-danger-red/10 hover:text-danger-red rounded-xl transition-all"
                                                            title="حذف"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                
                                {subjects.length === 0 && !isAdding && (
                                    <div className="p-20 text-center space-y-4">
                                        <AlertCircle size={32} className="mx-auto text-slate-200" />
                                        <p className="text-slate-400 font-bold">لا توجد مواد مخصصة لهذا الفصل بعد.</p>
                                        <button 
                                            onClick={() => { setForm(prev => ({ ...prev, classroom_id: selectedClassroomId })); setIsAdding(true); }}
                                            className="text-accent-blue font-black underline underline-offset-4"
                                        >
                                            ابدأ بإضافة أول مادة الآن
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SubjectsIndex;
