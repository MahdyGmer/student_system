import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { Link } from 'react-router-dom';
import { 
  Plus, 
  Trash2, 
  Edit2,
  Save,
  X,
  Users,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Flag,
  School,
  ChevronDown,
  Eye,
  UserCheck,
  GraduationCap,
  Printer
} from 'lucide-react';
import StudentAvatar from '@/Components/StudentAvatar';

interface Classroom {
    id: number;
    name: string;
    level_order: number;
    students_count: number;
}

interface Term {
    id: number;
    name: string;
    is_active: boolean;
}

interface AcademicYear {
    id: number;
    name: string;
    is_active: boolean;
}

interface ClassroomStudent {
    id: number;
    full_name: string;
    admission_number: string;
    gender: string;
    date_of_birth: string;
    phone_number?: string;
}

const ClassroomsIndex = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const [editingId, setEditingId] = useState<number | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [selectedClassroomId, setSelectedClassroomId] = useState<number | null>(null);

    const [form, setForm] = useState({
        name: '',
        level_order: 1,
    });
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [activating, setActivating] = useState<number | null>(null);
    const [periodYearId, setPeriodYearId] = useState<number>(0);

    const { data: classrooms = [] } = useQuery<Classroom[]>({
        queryKey: ['classrooms'],
        queryFn: () => apiCall<Classroom[]>('cmd_get_classrooms', { token }),
    });

    const { data: academicYears = [] } = useQuery<AcademicYear[]>({
        queryKey: ['academic-years'],
        queryFn: () => apiCall<AcademicYear[]>('cmd_get_academic_years', { token }),
    });

    // Fetch students of the selected classroom
    const { data: classStudents = [], isLoading: loadingStudents } = useQuery<ClassroomStudent[]>({
        queryKey: ['classroom-students', selectedClassroomId],
        queryFn: () => apiCall<ClassroomStudent[]>('cmd_get_students', { token, classroom_id: selectedClassroomId }),
        enabled: selectedClassroomId !== null,
    });

    // Auto-select active year
    React.useEffect(() => {
        if (periodYearId === 0 && academicYears.length > 0) {
            const active = academicYears.find((y: AcademicYear) => y.is_active);
            setPeriodYearId(active ? active.id : academicYears[0].id);
        }
    }, [academicYears]);

    // Auto-select first classroom if available and none selected
    React.useEffect(() => {
        if (selectedClassroomId === null && classrooms.length > 0) {
            setSelectedClassroomId(classrooms[0].id);
        }
    }, [classrooms]);

    const { data: terms = [], refetch: refetchTerms } = useQuery<Term[]>({
        queryKey: ['periods', periodYearId],
        queryFn: () => apiCall<Term[]>('cmd_get_terms', { token, academic_year_id: periodYearId }),
        enabled: periodYearId > 0,
    });

    const period1 = terms.find(t => t.name === 'الفترة الأولى');
    const period2 = terms.find(t => t.name === 'الفترة الثانية');

    const handleActivatePeriod = async (id: number) => {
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

    const handleEdit = (classroom: Classroom, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        setEditingId(classroom.id);
        setIsAdding(false);
        setForm({
            name: classroom.name,
            level_order: classroom.level_order
        });
    };

    const handleCancel = () => {
        setEditingId(null);
        setIsAdding(false);
        setForm({ name: '', level_order: 1 });
        setErrors({});
    };

    const startAdd = () => {
        setIsAdding(true);
        setEditingId(null);
        const nextOrder = classrooms.length > 0 ? Math.max(...classrooms.map(c => c.level_order)) + 1 : 1;
        setForm({ name: '', level_order: nextOrder });
    };

    const submitAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setErrors({});
        try {
            await apiCall('cmd_create_classroom', { token, name: form.name, level_order: form.level_order });
            setIsAdding(false);
            setForm({ name: '', level_order: 1 });
            await queryClient.invalidateQueries({ queryKey: ['classrooms'] });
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
            await apiCall('cmd_update_classroom', { token, id: editingId, name: form.name, level_order: form.level_order });
            setEditingId(null);
            setForm({ name: '', level_order: 1 });
            await queryClient.invalidateQueries({ queryKey: ['classrooms'] });
        } catch (err: any) {
            setErrors({ name: err.message });
        } finally {
            setProcessing(false);
        }
    };

    const handleDelete = async (id: number, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (confirm('هل أنت متأكد من حذف هذا المستوى؟ سيتم الحذف فقط إذا كان لا يوجد طلاب مسجلون به.')) {
            try {
                await apiCall('cmd_delete_classroom', { token, id });
                if (selectedClassroomId === id) {
                    setSelectedClassroomId(null);
                }
                await queryClient.invalidateQueries({ queryKey: ['classrooms'] });
            } catch (err: any) {
                alert(err.message);
            }
        }
    };

    const selectedClassroom = classrooms.find(c => c.id === selectedClassroomId);

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">
            {/* Header Title & Actions */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">المستويات والأقسام الدراسية</h2>
                    <p className="text-slate-500 font-medium">عرض المستويات على شكل بطاقات وتصفح الطلاب المسجلين بكل فصل</p>
                </div>
                {!isAdding && !editingId && (
                    <button 
                        onClick={startAdd}
                        className="bg-accent-blue hover:bg-accent-blue/90 text-white font-black py-3 px-6 rounded-2xl transition-all shadow-xl shadow-accent-blue/20 flex items-center justify-center gap-2"
                    >
                        <Plus size={18} />
                        <span>إضافة مستوى جديد</span>
                    </button>
                )}
            </div>

            {/* الفترات الدراسية — أزرار التفعيل */}
            <div className="bg-white p-6 rounded-[28px] border border-slate-100 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-primary-navy font-black">
                            <Layers size={20} />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg text-primary-navy">إدارة الفترات الأكاديمية</h3>
                            <p className="text-xs text-slate-400 font-medium">حدد السنة الدراسية والفترة النشطة لرصد الدرجات</p>
                        </div>
                    </div>
                    <div className="w-full md:w-auto min-w-[220px]">
                        <select
                            value={periodYearId}
                            onChange={e => setPeriodYearId(Number(e.target.value))}
                            className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-2.5 outline-none font-bold text-xs text-slate-700 focus:border-accent-blue"
                        >
                            {academicYears.map((y: AcademicYear) => (
                                <option key={y.id} value={y.id}>
                                    {y.name}{y.is_active ? ' (العام النشط)' : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[period1, period2].filter(Boolean).map((term) => (
                        <div
                            key={term!.id}
                            className={`p-5 rounded-2xl border-2 transition-all flex items-center justify-between ${term!.is_active ? 'border-success-emerald bg-success-emerald/[0.03]' : 'border-slate-100 bg-slate-50/50'}`}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${term!.is_active ? 'bg-success-emerald text-white' : 'bg-slate-200 text-slate-500'}`}>
                                    <Layers size={18} />
                                </div>
                                <div>
                                    <h4 className="font-black text-sm text-primary-navy">{term!.name}</h4>
                                    <p className="text-[11px] text-slate-400 font-semibold">
                                        {term!.is_active ? 'الفترة النشطة حالياً لرصد الدرجات' : 'غير نشطة'}
                                    </p>
                                </div>
                            </div>
                            {!term!.is_active ? (
                                <button
                                    onClick={() => handleActivatePeriod(term!.id)}
                                    disabled={activating === term!.id}
                                    className="bg-primary-navy hover:bg-slate-800 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    <Flag size={14} />
                                    <span>تفعيل</span>
                                </button>
                            ) : (
                                <div className="flex items-center gap-1.5 text-success-emerald bg-success-emerald/10 px-3.5 py-1.5 rounded-xl text-xs font-black">
                                    <CheckCircle2 size={16} />
                                    <span>نشطة</span>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Add or Edit Form Drawer/Box */}
            {(isAdding || editingId) && (
                <div className="bg-white p-8 rounded-[32px] shadow-lg border-2 border-accent-blue/20 animate-in fade-in duration-300">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="font-black text-xl text-primary-navy flex items-center gap-2">
                            <div className={`p-2 rounded-xl ${editingId ? 'bg-amber-100 text-amber-600' : 'bg-accent-blue/10 text-accent-blue'}`}>
                                {editingId ? <Edit2 size={18} /> : <Plus size={18} />}
                            </div>
                            <span>{editingId ? 'تعديل بيانات المستوى الدراسية' : 'إضافة مستوى دراسي جديد'}</span>
                        </h3>
                        <button onClick={handleCancel} className="p-2 text-slate-400 hover:text-slate-600 bg-slate-100 rounded-xl">
                            <X size={18} />
                        </button>
                    </div>
                    
                    <form onSubmit={editingId ? submitUpdate : submitAdd} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                        <div className="space-y-2 md:col-span-1">
                            <label className="text-sm font-bold text-slate-700">اسم المستوى / الصف</label>
                            <input 
                                type="text"
                                autoComplete="off"
                                value={form.name}
                                onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                                placeholder="مثال: الصف الرابع الابتدائي"
                                className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl px-5 py-3.5 focus:bg-white focus:border-accent-blue outline-none transition-all font-bold text-slate-700"
                            />
                            {errors.name && <p className="text-danger-red text-xs">{errors.name}</p>}
                        </div>

                        <div className="space-y-2 md:col-span-1">
                            <label className="text-sm font-bold text-slate-700">الترتيب الأكاديمي (Level Order)</label>
                            <input 
                                type="number"
                                value={form.level_order}
                                onChange={e => setForm(prev => ({ ...prev, level_order: parseInt(e.target.value) || 1 }))}
                                className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl px-5 py-3.5 focus:bg-white focus:border-accent-blue outline-none transition-all font-bold text-slate-700 arabic-number"
                            />
                        </div>

                        <div className="flex items-center gap-3 md:col-span-1">
                            <button 
                                type="submit"
                                disabled={processing}
                                className={`flex-1 ${editingId ? 'bg-amber-500 hover:bg-amber-600' : 'bg-accent-blue hover:bg-accent-blue/90'} text-white font-black py-3.5 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2`}
                            >
                                <Save size={16} />
                                <span>{editingId ? 'حفظ التعديلات' : 'إضافة المستوى'}</span>
                            </button>
                            <button 
                                type="button"
                                onClick={handleCancel}
                                className="px-5 py-3.5 bg-slate-100 text-slate-500 font-bold rounded-2xl hover:bg-slate-200 transition-all"
                            >
                                إلغاء
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* CLASSROOM CARDS GRID */}
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display font-black text-xl text-primary-navy">بطاقات المستويات الدراسية</h3>
                    <span className="text-xs font-bold text-slate-400">إجمالي {classrooms.length} مستويات</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {classrooms.map((c) => {
                        const isSelected = selectedClassroomId === c.id;
                        return (
                            <div
                                key={c.id}
                                onClick={() => setSelectedClassroomId(c.id)}
                                className={`bg-white rounded-[28px] p-6 border-2 transition-all cursor-pointer relative flex flex-col justify-between group ${
                                    isSelected 
                                        ? 'border-accent-blue shadow-xl ring-4 ring-accent-blue/10 bg-accent-blue/[0.01]' 
                                        : 'border-slate-100 hover:border-slate-300 shadow-sm hover:shadow-md'
                                }`}
                            >
                                {/* Card Header with top buttons */}
                                <div>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2.5">
                                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm arabic-number ${
                                                isSelected ? 'bg-accent-blue text-white shadow-md shadow-accent-blue/30' : 'bg-slate-100 text-slate-600'
                                            }`}>
                                                #{c.level_order}
                                            </div>
                                            <span className={`text-xs font-black px-3 py-1 rounded-full ${isSelected ? 'bg-accent-blue/10 text-accent-blue' : 'bg-slate-100 text-slate-500'}`}>
                                                مستوى أكاديمي
                                            </span>
                                        </div>

                                        {/* Action buttons at top of class card */}
                                        <div className="flex items-center gap-1">
                                            <button 
                                                onClick={(e) => handleEdit(c, e)}
                                                className="p-2 bg-slate-50 text-slate-500 hover:bg-amber-100 hover:text-amber-600 rounded-xl transition-all"
                                                title="تعديل تفاصيل الفصل"
                                            >
                                                <Edit2 size={15} />
                                            </button>
                                            <button 
                                                onClick={(e) => handleDelete(c.id, e)}
                                                className="p-2 bg-slate-50 text-slate-500 hover:bg-danger-red/10 hover:text-danger-red rounded-xl transition-all"
                                                title="حذف الفصل"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Classroom Name */}
                                    <h4 className="text-xl font-display font-black text-primary-navy mb-2 group-hover:text-accent-blue transition-colors">
                                        {c.name}
                                    </h4>

                                    {/* Student Count */}
                                    <div className="flex items-center gap-2 text-slate-500 font-bold text-sm mt-3">
                                        <Users size={16} className="text-slate-400" />
                                        <span className="arabic-number">{c.students_count} طالب مسجل</span>
                                    </div>
                                </div>

                                {/* Card Footer Link Button */}
                                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-400">
                                        {isSelected ? 'المستوى المحدد حالياً' : 'اضغط لعرض الطلاب'}
                                    </span>
                                    <div className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
                                        isSelected ? 'bg-accent-blue text-white shadow-md' : 'bg-slate-100 text-slate-600 group-hover:bg-accent-blue group-hover:text-white'
                                    }`}>
                                        <Eye size={14} />
                                        <span>التفاصيل والطلاب</span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {classrooms.length === 0 && (
                    <div className="bg-white rounded-[32px] p-16 text-center space-y-4 border border-slate-100">
                        <AlertTriangle size={36} className="mx-auto text-slate-300" />
                        <p className="text-slate-500 font-bold text-xl">لا توجد مستويات مسجلة بعد</p>
                        <button 
                            onClick={startAdd}
                            className="bg-accent-blue text-white font-black px-6 py-3 rounded-2xl shadow-lg"
                        >
                            أضف أول مستوى الآن
                        </button>
                    </div>
                )}
            </div>

            {/* DETAILED CLASSROOM VIEW & STUDENTS LIST */}
            {selectedClassroom && (
                <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-500">
                    {/* Top Header of Selected Class Section */}
                    <div className="p-6 md:p-8 bg-slate-900 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl bg-accent-blue/20 border border-accent-blue/30 flex items-center justify-center text-accent-blue font-display font-black text-xl">
                                #{selectedClassroom.level_order}
                            </div>
                            <div>
                                <div className="flex items-center gap-3">
                                    <h3 className="text-2xl font-display font-black text-white">{selectedClassroom.name}</h3>
                                    <span className="bg-white/10 text-white/80 text-xs px-3 py-1 rounded-full font-bold arabic-number">
                                        {selectedClassroom.students_count} طالب
                                    </span>
                                </div>
                                <p className="text-xs text-white/60 font-medium mt-1">
                                    عرض قائمة الطلاب المسجلين وإدارة تفاصيل المستوى الدراسي
                                </p>
                            </div>
                        </div>

                        {/* Button at the top of class section for details & editing */}
                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                to={`/reports/classroom-certificates?classroomId=${selectedClassroom.id}`}
                                className="bg-primary-navy hover:bg-slate-800 text-white font-black px-5 py-3 rounded-2xl text-xs transition-all shadow-lg flex items-center gap-2"
                            >
                                <Printer size={16} />
                                <span>طباعة شهادات هذا الصف (دفعة واحدة)</span>
                            </Link>
                            <button
                                onClick={() => handleEdit(selectedClassroom)}
                                className="bg-amber-500 hover:bg-amber-600 text-white font-black px-5 py-3 rounded-2xl text-xs transition-all shadow-lg flex items-center gap-2"
                            >
                                <Edit2 size={16} />
                                <span>تعديل هذا المستوى</span>
                            </button>
                            <Link
                                to="/students/create"
                                className="bg-accent-blue hover:bg-accent-blue/90 text-white font-black px-5 py-3 rounded-2xl text-xs transition-all shadow-lg flex items-center gap-2"
                            >
                                <UserCheck size={16} />
                                <span>إضافة طالب لهذا المستوى</span>
                            </Link>
                        </div>
                    </div>

                    {/* Students List in Selected Classroom */}
                    <div className="p-6 md:p-8">
                        <div className="flex items-center justify-between mb-6">
                            <h4 className="font-display font-black text-lg text-primary-navy flex items-center gap-2">
                                <Users size={20} className="text-accent-blue" />
                                <span>الطلاب المسجلون في {selectedClassroom.name}</span>
                            </h4>
                            <span className="text-xs font-bold text-slate-400">
                                العدد الكلي: {classStudents.length}
                            </span>
                        </div>

                        {loadingStudents ? (
                            <div className="py-16 text-center text-slate-400 font-bold">جاري تحميل قائمة الطلاب...</div>
                        ) : classStudents.length === 0 ? (
                            <div className="py-16 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 space-y-3">
                                <GraduationCap size={36} className="mx-auto text-slate-300" />
                                <p className="text-slate-500 font-bold">لا يوجد طلاب مسجلون في هذا المستوى حالياً</p>
                                <Link to="/students/create" className="text-accent-blue font-black text-xs underline">
                                    سجل أول طالب بهذا المستوى
                                </Link>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-right border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-widest font-black border-b border-slate-100">
                                            <th className="px-6 py-4">رقم القيد</th>
                                            <th className="px-6 py-4">اسم الطالب</th>
                                            <th className="px-6 py-4">الجنس</th>
                                            <th className="px-6 py-4">تاريخ الميلاد</th>
                                            <th className="px-6 py-4">هاتف ولي الأمر</th>
                                            <th className="px-6 py-4 text-center">الإجراءات</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {classStudents.map((st) => (
                                            <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                                                <td className="px-6 py-4 text-xs font-black text-slate-500 arabic-number">
                                                    {st.admission_number}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <StudentAvatar name={st.full_name} className="w-9 h-9 text-xs" />
                                                        <span className="font-bold text-sm text-primary-navy">{st.full_name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-xs font-bold text-slate-600">
                                                    {st.gender === 'female' ? 'أنثى' : 'ذكر'}
                                                </td>
                                                <td className="px-6 py-4 text-xs font-bold text-slate-500 arabic-number">
                                                    {st.date_of_birth || '-'}
                                                </td>
                                                <td className="px-6 py-4 text-xs font-bold text-slate-500 arabic-number">
                                                    {st.phone_number || '-'}
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <Link
                                                            to={`/students/profile/${st.id}`}
                                                            className="p-2 bg-slate-100 hover:bg-accent-blue/10 hover:text-accent-blue text-slate-600 rounded-xl transition-all text-xs font-bold flex items-center gap-1"
                                                        >
                                                            <Eye size={14} />
                                                            <span>الملف والشهادات</span>
                                                        </Link>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ClassroomsIndex;
