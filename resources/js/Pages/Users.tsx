import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { 
  Users as UsersIcon, 
  UserPlus, 
  ShieldCheck, 
  ShieldAlert, 
  UserCog, 
  Mail, 
  Lock,
  Trash2,
  Edit2,
  X,
  Save,
  CheckCircle2,
  Shield
} from 'lucide-react';

interface User {
    id: number;
    name: string;
    email: string;
    role: string;
    permissions?: string[] | null;
}

interface FormData {
    name: string;
    email: string;
    password: string;
    role: string;
    permissions: string[];
}

const initialForm: FormData = {
    name: '',
    email: '',
    password: '',
    role: 'teacher',
    permissions: [],
};

const Users = () => {
    const queryClient = useQueryClient();
    const { user } = useAuth();
    const token = getToken();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [form, setForm] = useState<FormData>(initialForm);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [processing, setProcessing] = useState(false);

    const { data: users = [] } = useQuery<User[]>({
        queryKey: ['users'],
        queryFn: () => apiCall<User[]>('cmd_get_users', { token }),
    });

    const openCreateModal = () => {
        setEditingUser(null);
        setForm(initialForm);
        setErrors({});
        setIsModalOpen(true);
    };

    const openEditModal = (user: User) => {
        setEditingUser(user);
        setForm({
            name: user.name,
            email: user.email,
            password: '',
            role: user.role,
            permissions: user.permissions || [],
        });
        setErrors({});
        setIsModalOpen(true);
    };

    const updateField = (field: keyof FormData, value: string | string[]) => {
        setForm(prev => ({ ...prev, [field]: value }));
    };

    const togglePermission = (screenId: string) => {
        setForm(prev => ({
            ...prev,
            permissions: prev.permissions.includes(screenId)
                ? prev.permissions.filter(p => p !== screenId)
                : [...prev.permissions, screenId],
        }));
    };

    const validate = () => {
        const newErrors: Record<string, string> = {};
        if (!form.name.trim()) newErrors.name = 'الاسم الكامل مطلوب';
        if (!form.email.trim()) {
            newErrors.email = 'البريد الإلكتروني مطلوب';
        } else if (!/\S+@\S+\.\S+/.test(form.email)) {
            newErrors.email = 'البريد الإلكتروني غير صالح';
        }
        if (!editingUser) {
            if (!form.password) {
                newErrors.password = 'كلمة المرور مطلوبة';
            } else if (form.password.length < 8) {
                newErrors.password = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل';
            }
        } else if (form.password && form.password.length < 8) {
            newErrors.password = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل';
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validate()) return;
        setProcessing(true);
        setErrors({});
        try {
            if (editingUser) {
                await apiCall('cmd_update_user', { token, id: editingUser.id, ...form });
            } else {
                await apiCall('cmd_create_user', { token, ...form });
            }
            await queryClient.invalidateQueries({ queryKey: ['users'] });
            setIsModalOpen(false);
        } catch (err: any) {
            let msg = err?.message || String(err);
            if (msg.includes('UNIQUE constraint failed: users.email') || (msg.toLowerCase().includes('unique') && msg.toLowerCase().includes('email'))) {
                msg = 'البريد الإلكتروني المدخل مستخدم بالفعل من قبل حساب آخر. يرجى استخدام بريد إلكتروني آخر.';
            }
            setErrors({ submit: msg });
        } finally {
            setProcessing(false);
        }
    };

    const handleDelete = async (id: number) => {
        if (confirm('هل أنت متأكد من حذف هذا المستخدم؟')) {
            try {
                await apiCall('cmd_delete_user', { token, id });
                await queryClient.invalidateQueries({ queryKey: ['users'] });
            } catch (err: any) {
                alert(err.message);
            }
        }
    };

    const getRoleBadge = (role: string) => {
        switch (role) {
            case 'admin': return <span className="bg-danger-red/10 text-danger-red px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1"><ShieldAlert size={12}/> مدير نظام</span>;
            case 'registrar': return <span className="bg-accent-blue/10 text-accent-blue px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1"><UserCog size={12}/> موظف تسجيل</span>;
            case 'auditor': return <span className="bg-amber-100 text-amber-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1"><Shield size={12}/> محاسب / مدقق</span>;
            default: return <span className="bg-success-emerald/10 text-success-emerald px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1"><ShieldCheck size={12}/> مدرس</span>;
        }
    };

    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">إدارة المستخدمين</h2>
                    <p className="text-slate-500 font-medium">أضف الموظفين وتحكم في صلاحيات الوصول للنظام</p>
                </div>
                <button 
                    onClick={openCreateModal}
                    className="bg-primary-navy hover:bg-primary-navy/90 text-white px-8 py-4 rounded-2xl font-black flex items-center gap-3 shadow-xl shadow-primary-navy/20 transition-all text-xs"
                >
                    <UserPlus size={16} />
                    <span>إضافة مستخدم جديد</span>
                </button>
            </div>

            <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right">
                        <thead>
                            <tr className="bg-slate-50/50 text-slate-400 text-xs uppercase tracking-widest font-black">
                                <th className="px-10 py-6">الاسم الكامل</th>
                                <th className="px-10 py-6">البريد الإلكتروني</th>
                                <th className="px-10 py-6">الصلاحية</th>
                                <th className="px-10 py-6 text-center">العمليات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {users.map((u) => (
                                <tr key={u.id} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-10 py-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-primary-navy font-black text-lg">
                                                {u.name.substring(0, 1)}
                                            </div>
                                            <span className="font-black text-primary-navy">{u.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-10 py-6">
                                        <div className="flex items-center gap-2 text-slate-500 font-medium text-xs">
                                            <Mail size={14} />
                                            {u.email}
                                        </div>
                                    </td>
                                    <td className="px-10 py-6">
                                        {getRoleBadge(u.role)}
                                    </td>
                                    <td className="px-10 py-6">
                                        <div className="flex items-center justify-center gap-3">
                                             <button 
                                                 onClick={() => openEditModal(u)}
                                                 className="p-2.5 text-slate-400 hover:text-accent-blue hover:bg-accent-blue/10 rounded-xl transition-all"
                                                 title="تعديل"
                                             >
                                                 <Edit2 size={14} />
                                             </button>
                                             {u.id !== user?.id && (
                                                 <button 
                                                     onClick={() => handleDelete(u.id)}
                                                     className="p-2.5 text-slate-400 hover:text-danger-red hover:bg-danger-red/10 rounded-xl transition-all"
                                                     title="حذف"
                                                 >
                                                     <Trash2 size={14} />
                                                 </button>
                                             )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
                    <div className="absolute inset-0 bg-primary-navy/40 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
                    <div className="bg-white w-full max-w-4xl rounded-[40px] shadow-2xl relative z-10 overflow-hidden animate-in zoom-in-95 duration-300">
                        <div className="p-8 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-primary-navy rounded-2xl flex items-center justify-center text-white">
                                    <Shield size={18} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-primary-navy">{editingUser ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم جديد'}</h3>
                                    <p className="text-sm text-slate-400 font-medium">أدخل البيانات المطلوبة بدقة وخصص الشاشات للوصول</p>
                                </div>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="p-2 text-slate-400 hover:bg-white rounded-xl transition-all">
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={submit} className="p-10 space-y-8">
                            {errors.submit && (
                                <div className="bg-danger-red/10 text-danger-red p-4 rounded-2xl text-xs font-black">
                                    {errors.submit}
                                </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-start">
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">الاسم الكامل</label>
                                        <input 
                                            type="text"
                                            value={form.name}
                                            onChange={e => updateField('name', e.target.value)}
                                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                            placeholder="مثال: أحمد المحمد"
                                        />
                                        {errors.name && <p className="text-danger-red text-xs font-bold mr-2">{errors.name}</p>}
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">البريد الإلكتروني</label>
                                        <input 
                                            type="email"
                                            value={form.email}
                                            onChange={e => updateField('email', e.target.value)}
                                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                            placeholder="name@example.com"
                                        />
                                        {errors.email && <p className="text-danger-red text-xs font-bold mr-2">{errors.email}</p>}
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">كلمة المرور {editingUser && '(اتركها فارغة إذا لم ترد التغيير)'}</label>
                                        <input 
                                            type="password"
                                            value={form.password}
                                            onChange={e => updateField('password', e.target.value)}
                                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                            placeholder="••••••••"
                                        />
                                        {errors.password && <p className="text-danger-red text-xs font-bold mr-2">{errors.password}</p>}
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">الصلاحية العامة</label>
                                        <select 
                                            value={form.role}
                                            onChange={e => updateField('role', e.target.value)}
                                            className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none cursor-pointer"
                                        >
                                            <option value="admin">مدير نظام (كامل الصلاحيات)</option>
                                            <option value="teacher">مدرس (رصد درجات فقط)</option>
                                            <option value="registrar">موظف تسجيل (إضافة طلاب فقط)</option>
                                            <option value="auditor">محاسب / مدقق مالي</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="h-full">
                                    {form.role !== 'admin' ? (
                                        <div className="space-y-3">
                                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">تخصيص الشاشات التي تظهر للموظف</label>
                                            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-6 rounded-2xl border border-slate-100 max-h-[300px] overflow-y-auto">
                                                {[
                                                    { id: 'dashboard', name: 'لوحة التحكم' },
                                                    { id: 'students-list', name: 'الطلاب والملفات' },
                                                    { id: 'classrooms', name: 'المستويات الدراسية' },
                                                    { id: 'subjects', name: 'المناهج والمواد' },
                                                    { id: 'promotion', name: 'ترفيع الطلاب' },
                                                    { id: 'former-students', name: 'الطلاب السابقون' },
                                                    { id: 'finance-fees', name: 'إدارة الرسوم' },
                                                    { id: 'finance-payments', name: 'سندات القبض' },
                                                    { id: 'finance-balances', name: 'الأرصدة والمديونيات' },
                                                    { id: 'terms', name: 'الفصول الدراسية' },
                                                    { id: 'grades-entry', name: 'إدخال الدرجات' },
                                                    { id: 'reports', name: 'الشهادات والنتائج' },
                                                    { id: 'general-reports', name: 'لوحة التقارير العامة' },
                                                    { id: 'backup', name: 'النسخ الاحتياطي' },
                                                    { id: 'settings', name: 'إعدادات النظام' },
                                                ].map(screen => {
                                                    const checked = form.permissions.includes(screen.id);
                                                    return (
                                                        <label key={screen.id} className="flex items-center gap-3 cursor-pointer select-none">
                                                            <input 
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() => togglePermission(screen.id)}
                                                                className="rounded text-accent-blue focus:ring-accent-blue/10 w-5 h-5 cursor-pointer border-slate-300"
                                                            />
                                                            <span className="font-bold text-xs text-slate-700">{screen.name}</span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="bg-slate-50 p-8 rounded-2xl border border-slate-100 flex flex-col items-center justify-center text-center h-full min-h-[300px]">
                                            <Shield size={24} className="text-primary-navy/20 mb-4" />
                                            <p className="font-black text-primary-navy text-sm">مدير النظام (كامل الصلاحيات)</p>
                                            <p className="text-xs text-slate-400 font-bold mt-2 leading-relaxed max-w-[250px]">
                                                حساب مدير النظام يمنح المستخدم صلاحية الوصول لجميع أقسام ولوحات التطبيق تلقائياً دون الحاجة لتخصيص فردي.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <button 
                                type="submit"
                                disabled={processing}
                                className="w-full bg-primary-navy hover:bg-primary-navy/90 text-white py-5 rounded-2xl font-black flex items-center justify-center gap-3 shadow-xl shadow-primary-navy/20 transition-all disabled:opacity-50"
                            >
                                <Save size={16} />
                                <span>{editingUser ? 'تحديث البيانات' : 'حفظ المستخدم الجديد'}</span>
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Users;
