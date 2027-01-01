import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { Link } from 'react-router-dom';
import {
  Users,
  AlertCircle,
  UserX,
  Search,
  Calendar,
  School,
  UserCheck,
  Clock,
  Eye,
  Plus,
  X,
  Save,
  Loader2,
  Wallet
} from 'lucide-react';

interface Classroom {
    id: number;
    name: string;
}

interface FormerStudent {
    id: number;
    full_name: string;
    admission_number: string;
    last_classroom: string | null;
    last_academic_year: string | null;
    is_active: boolean;
    previous_study_year: string | null;
}

const FormerStudents = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const [showAddModal, setShowAddModal] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    
    const [formData, setFormData] = useState({
        full_name: '',
        admission_number: '',
        classroom_id: '',
        previous_study_year: '',
        previous_debt: 0,
        gender: 'male',
        date_of_birth: '',
        phone_number: '',
        address: '',
    });

    const { data: students = [], isLoading } = useQuery<FormerStudent[]>({
        queryKey: ['former-students'],
        queryFn: () => apiCall<FormerStudent[]>('cmd_get_former_students', { token }),
    });

    const { data: classrooms = [] } = useQuery<Classroom[]>({
        queryKey: ['classrooms'],
        queryFn: () => apiCall<Classroom[]>('cmd_get_classrooms', { token }),
    });

    const handleFieldChange = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.full_name.trim()) {
            setErrors({ full_name: 'اسم الطالب مطلوب' });
            return;
        }
        if (!formData.admission_number.trim()) {
            setErrors({ admission_number: 'رقم القيد مطلوب' });
            return;
        }
        if (!formData.classroom_id) {
            setErrors({ classroom_id: 'الصف الدراسي الأخير مطلوب' });
            return;
        }

        setProcessing(true);
        setErrors({});

        try {
            await apiCall('cmd_create_student', {
                token,
                full_name: formData.full_name,
                father_name: '',
                classroom_id: Number(formData.classroom_id),
                admission_number: formData.admission_number,
                date_of_birth: formData.date_of_birth || '2015-01-01',
                gender: formData.gender,
                image: null,
                address: formData.address,
                phone_number: formData.phone_number,
                previous_debt: Number(formData.previous_debt),
                previous_study_year: formData.previous_study_year,
                is_active: false, // Inactive status for former students
            });

            await queryClient.invalidateQueries({ queryKey: ['former-students'] });
            setShowAddModal(false);
            setFormData({
                full_name: '',
                admission_number: '',
                classroom_id: '',
                previous_study_year: '',
                previous_debt: 0,
                gender: 'male',
                date_of_birth: '',
                phone_number: '',
                address: '',
            });
        } catch (err: any) {
            setErrors({ submit: err.message || 'حدث خطأ أثناء إضافة الطالب' });
        } finally {
            setProcessing(false);
        }
    };

    const inactiveStudents = students.filter(s => !s.is_active);
    const unenrolledStudents = students.filter(s => s.is_active); // active but no current year enrollment

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">الطلاب السابقون</h2>
                    <p className="text-slate-500 font-medium">عرض الطلاب من السنوات السابقة والطلاب غير المسجلين في العام الحالي</p>
                </div>
                <div className="flex gap-3 items-center">
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="bg-accent-blue hover:bg-accent-blue/90 text-white font-black px-6 py-3 rounded-2xl transition-all shadow-lg shadow-accent-blue/20 text-xs flex items-center gap-2"
                    >
                        <Plus size={14} />
                        <span>إضافة طالب سابق</span>
                    </button>
                    <div className="bg-white px-6 py-3 rounded-2xl border border-slate-200 shadow-sm">
                        <span className="text-xs font-bold text-slate-500">الإجمالي: </span>
                        <span className="font-black text-accent-blue text-sm arabic-number">{students.length}</span>
                    </div>
                </div>
            </div>

            {isLoading ? (
                <div className="bg-white rounded-[40px] border border-slate-100 p-20 text-center">
                    <div className="loader-circle mx-auto" />
                    <p className="text-slate-400 font-bold mt-4">جاري التحميل...</p>
                </div>
            ) : students.length === 0 ? (
                <div className="bg-white rounded-[40px] border border-slate-100 p-20 text-center space-y-6 flex flex-col items-center justify-center">
                    <UserCheck size={40} className="text-success-emerald" />
                    <div>
                        <h3 className="text-2xl font-display font-black text-primary-navy">جميع الطلاب مسجلون</h3>
                        <p className="text-slate-400 font-medium">لا يوجد طلاب سابقون أو غير مسجلين في النظام حالياً.</p>
                    </div>
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="bg-accent-blue hover:bg-accent-blue/90 text-white font-black px-6 py-3.5 rounded-2xl transition-all shadow-lg shadow-accent-blue/20 text-xs flex items-center gap-2"
                    >
                        <Plus size={14} />
                        <span>إضافة طالب سابق</span>
                    </button>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Inactive Students */}
                    {inactiveStudents.length > 0 && (
                        <div className="bg-white rounded-[40px] border border-slate-100 overflow-hidden shadow-sm">
                            <div className="px-8 py-5 bg-danger-red/5 border-b border-danger-red/10 flex items-center gap-3">
                                <UserX size={18} className="text-danger-red" />
                                <h3 className="font-black text-primary-navy">طلاب غير نشطين</h3>
                                <span className="bg-danger-red/10 text-danger-red px-3 py-1 rounded-full text-[10px] font-black">{inactiveStudents.length}</span>
                            </div>
                            <table className="w-full text-right">
                                <thead>
                                    <tr className="bg-slate-50 text-slate-400 text-[11px] uppercase tracking-widest font-black">
                                        <th className="px-8 py-4">اسم الطالب</th>
                                        <th className="px-8 py-4">رقم القيد</th>
                                        <th className="px-8 py-4">آخر فصل</th>
                                        <th className="px-8 py-4">آخر سنة دراسية</th>
                                        <th className="px-8 py-4">الحالة</th>
                                        <th className="px-8 py-4 text-center">العمليات</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {inactiveStudents.map((s: FormerStudent) => (
                                        <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-8 py-5">
                                                <span className="font-bold text-primary-navy">{s.full_name}</span>
                                            </td>
                                            <td className="px-8 py-5">
                                                <span className="font-medium text-slate-400 arabic-number">#{s.admission_number}</span>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-2 text-slate-500 text-sm font-medium">
                                                    <School size={14} />
                                                    <span>{s.last_classroom || '—'}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-2 text-slate-500 text-sm font-medium">
                                                    <Calendar size={14} />
                                                    <span>{s.last_academic_year || s.previous_study_year || '—'}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="inline-flex items-center gap-1 text-danger-red bg-danger-red/10 px-3 py-1 rounded-full text-[10px] font-black">
                                                    <UserX size={10} />
                                                    <span>غير نشط</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-center flex items-center justify-center gap-2">
                                                <Link to={`/students/${s.id}`} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors inline-block border border-transparent hover:border-blue-100" title="عرض الملف الشخصي">
                                                    <Eye size={14} />
                                                </Link>
                                                <Link to={`/finance/payments/create?student_id=${s.id}`} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors inline-block border border-transparent hover:border-emerald-100" title="تسجيل دفعة">
                                                    <Wallet size={14} />
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Active but unenrolled in current year */}
                    {unenrolledStudents.length > 0 && (
                        <div className="bg-white rounded-[40px] border border-slate-100 overflow-hidden shadow-sm">
                            <div className="px-8 py-5 bg-amber-50/50 border-b border-amber-100 flex items-center gap-3">
                                <Clock size={18} className="text-amber-500" />
                                <h3 className="font-black text-primary-navy">طلاب غير مسجلين للعام الحالي</h3>
                                <span className="bg-amber-100 text-amber-600 px-3 py-1 rounded-full text-[10px] font-black">{unenrolledStudents.length}</span>
                            </div>
                            <table className="w-full text-right">
                                <thead>
                                    <tr className="bg-slate-50 text-slate-400 text-[11px] uppercase tracking-widest font-black">
                                        <th className="px-8 py-4">اسم الطالب</th>
                                        <th className="px-8 py-4">رقم القيد</th>
                                        <th className="px-8 py-4">آخر فصل</th>
                                        <th className="px-8 py-4">آخر سنة دراسية</th>
                                        <th className="px-8 py-4">الحالة</th>
                                        <th className="px-8 py-4 text-center">العمليات</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {unenrolledStudents.map((s: FormerStudent) => (
                                        <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-8 py-5">
                                                <span className="font-bold text-primary-navy">{s.full_name}</span>
                                            </td>
                                            <td className="px-8 py-5">
                                                <span className="font-medium text-slate-400 arabic-number">#{s.admission_number}</span>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-2 text-slate-500 text-sm font-medium">
                                                    <School size={14} />
                                                    <span>{s.last_classroom || '—'}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-2 text-slate-500 text-sm font-medium">
                                                    <Calendar size={14} />
                                                    <span>{s.last_academic_year || s.previous_study_year || '—'}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="inline-flex items-center gap-1 text-amber-500 bg-amber-50 px-3 py-1 rounded-full text-[10px] font-black">
                                                    <Clock size={10} />
                                                    <span>غير مسجل</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-center flex items-center justify-center gap-2">
                                                <Link to={`/students/${s.id}`} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors inline-block border border-transparent hover:border-blue-100" title="عرض الملف الشخصي">
                                                    <Eye size={14} />
                                                </Link>
                                                <Link to={`/finance/payments/create?student_id=${s.id}`} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors inline-block border border-transparent hover:border-emerald-100" title="تسجيل دفعة">
                                                    <Wallet size={14} />
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* Former Student Add Modal */}
            {showAddModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
                    <div className="absolute inset-0 bg-primary-navy/40 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
                    <div className="bg-white w-full max-w-3xl rounded-[40px] shadow-2xl relative z-10 overflow-hidden animate-in zoom-in-95 duration-300">
                        <div className="p-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-accent-blue rounded-2xl flex items-center justify-center text-white">
                                    <Plus size={18} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-primary-navy">إضافة طالب سابق</h3>
                                    <p className="text-xs text-slate-400 font-medium">تسجيل طالب ببياناته المالية والدراسية من سنوات سابقة</p>
                                </div>
                            </div>
                            <button onClick={() => setShowAddModal(false)} className="p-2 text-slate-400 hover:bg-white rounded-xl transition-all">
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[75vh] overflow-y-auto">
                            {errors.submit && (
                                <div className="bg-danger-red/10 border border-danger-red/20 text-danger-red p-4 rounded-2xl text-xs font-black">
                                    {errors.submit}
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">اسم الطالب (الرباعي)</label>
                                    <input 
                                        type="text"
                                        required
                                        value={formData.full_name}
                                        onChange={e => handleFieldChange('full_name', e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                        placeholder="مثال: محمد أحمد علي صالح"
                                    />
                                    {errors.full_name && <p className="text-danger-red text-xs font-bold mr-2">{errors.full_name}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">رقم القيد (الهوية)</label>
                                    <input 
                                        type="text"
                                        required
                                        value={formData.admission_number}
                                        onChange={e => handleFieldChange('admission_number', e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                        placeholder="مثال: ١٠٢٩٣٨"
                                    />
                                    {errors.admission_number && <p className="text-danger-red text-xs font-bold mr-2">{errors.admission_number}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">الصف الدراسي الأخير</label>
                                    <select 
                                        required
                                        value={formData.classroom_id}
                                        onChange={e => handleFieldChange('classroom_id', e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 font-black text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none cursor-pointer"
                                    >
                                        <option value="">اختر الصف</option>
                                        {classrooms.map(c => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                    {errors.classroom_id && <p className="text-danger-red text-xs font-bold mr-2">{errors.classroom_id}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">العام الدراسي السابق</label>
                                    <input 
                                        type="text"
                                        value={formData.previous_study_year}
                                        onChange={e => handleFieldChange('previous_study_year', e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                        placeholder="مثال: ٢٠٢٣-٢٠٢٤"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2 flex items-center gap-1">الديون المستحقة السابقة</label>
                                    <input 
                                        type="number"
                                        value={formData.previous_debt}
                                        onChange={e => handleFieldChange('previous_debt', e.target.value === '' ? 0 : Number(e.target.value))}
                                        className="w-full bg-amber-50 border-none rounded-2xl px-5 py-3.5 font-black text-amber-600 focus:ring-4 focus:ring-amber-200 outline-none transition-all"
                                        placeholder="٠.٠٠"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">الجنس</label>
                                    <select 
                                        value={formData.gender}
                                        onChange={e => handleFieldChange('gender', e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 font-black text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none cursor-pointer"
                                    >
                                        <option value="male">ذكر</option>
                                        <option value="female">أنثى</option>
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">تاريخ الميلاد</label>
                                    <input 
                                        type="date"
                                        value={formData.date_of_birth}
                                        onChange={e => handleFieldChange('date_of_birth', e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">هاتف التواصل</label>
                                    <input 
                                        type="text"
                                        value={formData.phone_number}
                                        onChange={e => handleFieldChange('phone_number', e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                        placeholder="مثال: ٠٩xxxxxxxx"
                                    />
                                </div>

                                <div className="space-y-2 md:col-span-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">العنوان</label>
                                    <textarea 
                                        value={formData.address}
                                        onChange={e => handleFieldChange('address', e.target.value)}
                                        rows={2}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3.5 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none resize-none"
                                        placeholder="الحي، الشارع، المعالم القريبة..."
                                    />
                                </div>
                            </div>

                            <button 
                                type="submit"
                                disabled={processing}
                                className="w-full bg-primary-navy hover:bg-primary-navy/90 text-white py-4 rounded-2xl font-black flex items-center justify-center gap-3 shadow-xl shadow-primary-navy/20 transition-all disabled:opacity-50"
                            >
                                {processing ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                                <span>{processing ? 'جاري الحفظ...' : 'تسجيل الطالب السابق'}</span>
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FormerStudents;
