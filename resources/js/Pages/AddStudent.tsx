import React, { useState, useEffect } from 'react';
import { Camera, Save, X, Info, ArrowRight, Edit3, UserCheck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiCall, getToken } from '../services/api';

interface Classroom {
    id: number;
    name: string;
}

interface DiscountType {
    id: number;
    name: string;
    percentage: number;
}

interface Student {
    id: number;
    admission_number: string;
    full_name: string;
    father_name: string;
    date_of_birth: string;
    gender: string;
    classroom_id: number;
    address: string;
    phone_number: string;
    image?: string;
    previous_debt?: number | null;
    previous_study_year?: string | null;
    discount_type_id?: number | null;
}

const AddStudent = () => {
    const navigate = useNavigate();
    const token = getToken();
    const { id } = useParams<{ id: string }>();
    const isEditing = !!id;

    const { data: student } = useQuery<Student>({
        queryKey: ['student', id],
        queryFn: () => apiCall<Student>('cmd_get_student', { token, student_id: Number(id) }),
        enabled: isEditing,
    });

    const { data: classrooms = [] } = useQuery<Classroom[]>({
        queryKey: ['classrooms'],
        queryFn: () => apiCall<Classroom[]>('cmd_get_classrooms', { token }),
    });

    const { data: discountTypes = [] } = useQuery<DiscountType[]>({
        queryKey: ['discountTypes'],
        queryFn: () => apiCall<DiscountType[]>('cmd_get_discount_types', { token }),
    });

    const [studentFirstName, setStudentFirstName] = useState('');
    const [studentFatherName, setStudentFatherName] = useState('');
    const [studentGrandfatherName, setStudentGrandfatherName] = useState('');
    const [studentFamilyName, setStudentFamilyName] = useState('');

    const [guardianFirstName, setGuardianFirstName] = useState('');
    const [guardianFatherName, setGuardianFatherName] = useState('');
    const [guardianGrandfatherName, setGuardianGrandfatherName] = useState('');

    const [data, setData] = useState<{
        admission_number: string;
        full_name: string;
        father_name: string;
        date_of_birth: string;
        gender: string;
        classroom_id: string;
        discount_type_id: string;
        address: string;
        phone_number: string;
        previous_debt: number;
        previous_study_year: string;
        image: string | null;
    }>({
        admission_number: '',
        full_name: '',
        father_name: '',
        date_of_birth: '',
        gender: 'male',
        classroom_id: '',
        discount_type_id: '',
        address: '',
        phone_number: '',
        previous_debt: 0,
        previous_study_year: '',
        image: null,
    });

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [processing, setProcessing] = useState(false);
    const [preview, setPreview] = useState<string | null>(null);
    const [imageFile, setImageFile] = useState<File | null>(null);

    useEffect(() => {
        if (!isEditing) {
            apiCall<string>('cmd_get_next_admission_number', { token })
                .then(num => {
                    setData(prev => ({ ...prev, admission_number: num }));
                })
                .catch(err => {
                    console.error('Failed to fetch next admission number:', err);
                });
        }
    }, [isEditing, token]);

    useEffect(() => {
        if (student) {
            const studentParts = (student.full_name || '').trim().split(/\s+/);
            setStudentFirstName(studentParts[0] || '');
            setStudentFatherName(studentParts[1] || '');
            setStudentGrandfatherName(studentParts[2] || '');
            setStudentFamilyName(studentParts.slice(3).join(' ') || '');

            const guardianParts = (student.father_name || '').trim().split(/\s+/);
            setGuardianFirstName(guardianParts[0] || '');
            setGuardianFatherName(guardianParts[1] || '');
            setGuardianGrandfatherName(guardianParts.slice(2).join(' ') || '');

            setData({
                admission_number: student.admission_number || '',
                full_name: student.full_name || '',
                father_name: student.father_name || '',
                date_of_birth: student.date_of_birth || '',
                gender: student.gender || 'male',
                classroom_id: String(student.classroom_id || ''),
                discount_type_id: student.discount_type_id ? String(student.discount_type_id) : '',
                address: student.address || '',
                phone_number: student.phone_number || '',
                previous_debt: student.previous_debt || 0,
                previous_study_year: student.previous_study_year || '',
                image: student.image || null,
            });
        }
    }, [student]);

    useEffect(() => {
        const full = [studentFirstName, studentFatherName, studentGrandfatherName, studentFamilyName].filter(Boolean).join(' ');
        setData(prev => ({ ...prev, full_name: full }));
    }, [studentFirstName, studentFatherName, studentGrandfatherName, studentFamilyName]);

    useEffect(() => {
        const father = [guardianFirstName, guardianFatherName, guardianGrandfatherName].filter(Boolean).join(' ');
        setData(prev => ({ ...prev, father_name: father }));
    }, [guardianFirstName, guardianFatherName, guardianGrandfatherName]);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                alert('حجم الصورة كبير جداً (أكبر من 5 ميجابايت). يرجى اختيار صورة أصغر حجماً لتفادي مشاكل الحفظ.');
                return;
            }
            if (preview) URL.revokeObjectURL(preview);
            setImageFile(file);
            setPreview(URL.createObjectURL(file));

            const reader = new FileReader();
            reader.onload = (event) => {
                if (event.target?.result) {
                    setData(prev => ({ ...prev, image: event.target?.result as string }));
                }
            };
            reader.readAsDataURL(file);
        }
    };

    useEffect(() => {
        return () => { if (preview) URL.revokeObjectURL(preview); };
    }, [preview]);

    const setFormData = (field: string, value: unknown) => {
        setData(prev => ({ ...prev, [field]: value }));
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setErrors({});
        try {
            const payload: Record<string, unknown> = {
                full_name: data.full_name,
                father_name: data.father_name,
                admission_number: data.admission_number,
                date_of_birth: data.date_of_birth,
                gender: data.gender,
                classroom_id: Number(data.classroom_id),
                previous_debt: Number(data.previous_debt),
                discount_type_id: data.discount_type_id ? Number(data.discount_type_id) : null,
            };
            if (data.image) payload.image = data.image;
            if (data.address) payload.address = data.address;
            if (data.phone_number) payload.phone_number = data.phone_number;
            if (data.previous_study_year) payload.previous_study_year = data.previous_study_year;
            if (isEditing) {
                await apiCall('cmd_update_student', { token, student_id: Number(id), ...payload, is_active: true });
            } else {
                await apiCall('cmd_create_student', { token, ...payload });
            }
            navigate('/students');
        } catch (err) {
            setErrors({ form: err instanceof Error ? err.message : 'حدث خطأ أثناء الحفظ' });
        } finally {
            setProcessing(false);
        }
    };

    const resetForm = () => {
        setStudentFirstName('');
        setStudentFatherName('');
        setStudentGrandfatherName('');
        setStudentFamilyName('');
        setGuardianFirstName('');
        setGuardianFatherName('');
        setGuardianGrandfatherName('');
        setData({
            admission_number: '',
            full_name: '',
            father_name: '',
            date_of_birth: '',
            gender: 'male',
            classroom_id: '',
            discount_type_id: '',
            address: '',
            phone_number: '',
            previous_debt: 0,
            previous_study_year: '',
            image: null,
        });
        setErrors({});
        setPreview(null);
        setImageFile(null);
    };

    return (
        <form onSubmit={submit} className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="flex items-center gap-4">
                    <Link 
                        to="/students"
                        className="w-12 h-12 bg-slate-100 text-slate-500 rounded-2xl flex items-center justify-center hover:bg-slate-200 transition-all shadow-sm"
                        title="رجوع"
                    >
                        <ArrowRight size={18} />
                    </Link>
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg ${isEditing ? 'bg-amber-500' : 'bg-accent-blue'}`}>
                        {isEditing ? <Edit3 size={18} /> : <UserCheck size={18} />}
                    </div>
                    <div>
                        <h2 className="text-3xl font-display font-black text-primary-navy">
                            {isEditing ? "تعديل بيانات الطالب" : "إضافة طالب جديد"}
                        </h2>
                        <p className="text-slate-500 font-medium">
                            {isEditing ? `أنت تقوم بتعديل بيانات الطالب: ${student?.full_name}` : "أدخل بيانات الطالب بدقة لضمان صحة السجلات التعليمية"}
                        </p>
                    </div>
                </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Form Fields */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white p-10 rounded-[32px] shadow-sm border border-slate-100 flex flex-col gap-8">
                        {errors.form && (
                            <div className="bg-danger-red/10 border border-danger-red/20 rounded-2xl p-4 text-danger-red text-sm font-bold">
                                {errors.form}
                            </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">رقم القيد (الهوية)</label>
                                <input
                                    type="text"
                                    value={data.admission_number}
                                    readOnly
                                    placeholder="جاري التوليد تلقائياً..."
                                    className="w-full bg-slate-100 border-2 border-transparent rounded-2xl px-5 py-4 outline-none font-bold text-slate-500 cursor-not-allowed"
                                />
                                <p className="text-[10px] text-slate-400 mr-2">يتم توليد رقم القيد تلقائياً لتفادي الأخطاء بناءً على العام الدراسي النشط.</p>
                            </div>

                            <div className="space-y-2 md:col-span-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">اسم الطالب (رباعي)</label>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <input
                                        type="text"
                                        autoComplete="off"
                                        autoCorrect="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        value={studentFirstName}
                                        onChange={e => setStudentFirstName(e.target.value)}
                                        placeholder="الاسم الأول"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-medium text-slate-600"
                                    />
                                    <input
                                        type="text"
                                        autoComplete="off"
                                        autoCorrect="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        value={studentFatherName}
                                        onChange={e => setStudentFatherName(e.target.value)}
                                        placeholder="اسم الأب"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-medium text-slate-600"
                                    />
                                    <input
                                        type="text"
                                        autoComplete="off"
                                        autoCorrect="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        value={studentGrandfatherName}
                                        onChange={e => setStudentGrandfatherName(e.target.value)}
                                        placeholder="اسم الجد"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-medium text-slate-600"
                                    />
                                    <input
                                        type="text"
                                        autoComplete="off"
                                        autoCorrect="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        value={studentFamilyName}
                                        onChange={e => setStudentFamilyName(e.target.value)}
                                        placeholder="اللقب / العائلة"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-medium text-slate-600"
                                    />
                                </div>
                                {errors.full_name && <p className="text-danger-red text-xs mt-1">{errors.full_name}</p>}
                            </div>

                            <div className="space-y-2 md:col-span-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">اسم ولي الأمر (ثلاثي)</label>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <input
                                        type="text"
                                        autoComplete="off"
                                        autoCorrect="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        value={guardianFirstName}
                                        onChange={e => setGuardianFirstName(e.target.value)}
                                        placeholder="الاسم الأول لولي الأمر"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-medium text-slate-600"
                                    />
                                    <input
                                        type="text"
                                        autoComplete="off"
                                        autoCorrect="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        value={guardianFatherName}
                                        onChange={e => setGuardianFatherName(e.target.value)}
                                        placeholder="اسم الأب لولي الأمر"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-medium text-slate-600"
                                    />
                                    <input
                                        type="text"
                                        autoComplete="off"
                                        autoCorrect="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        value={guardianGrandfatherName}
                                        onChange={e => setGuardianGrandfatherName(e.target.value)}
                                        placeholder="اسم الجد لولي الأمر"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-medium text-slate-600"
                                    />
                                </div>
                                {errors.father_name && <p className="text-danger-red text-xs mt-1">{errors.father_name}</p>}
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">تاريخ الميلاد</label>
                                <input
                                    type="date"
                                    value={data.date_of_birth}
                                    onChange={e => setFormData('date_of_birth', e.target.value)}
                                    className={`w-full bg-slate-50 border-2 ${errors.date_of_birth ? 'border-danger-red' : 'border-transparent'} rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-medium text-slate-600`}
                                />
                                {errors.date_of_birth && <p className="text-danger-red text-xs mt-1">{errors.date_of_birth}</p>}
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">الجنس</label>
                                <select
                                    value={data.gender}
                                    onChange={e => setFormData('gender', e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-bold text-slate-600"
                                >
                                    <option value="male">ذكر</option>
                                    <option value="female">أنثى</option>
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">هاتف ولي الأمر</label>
                                <input
                                    type="text"
                                    maxLength={10}
                                    value={data.phone_number}
                                    onChange={e => {
                                        const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                                        setFormData('phone_number', cleaned);
                                    }}
                                    placeholder="مثال: ٠٩xxxxxxxx"
                                    className={`w-full bg-slate-50 border-2 ${errors.phone_number ? 'border-danger-red' : 'border-transparent'} rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-medium text-slate-600 arabic-number`}
                                />
                                {errors.phone_number && <p className="text-danger-red text-xs mt-1">{errors.phone_number}</p>}
                            </div>

                            <div className="space-y-2 md:col-span-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">الصف الدراسي</label>
                                <select
                                    value={data.classroom_id}
                                    onChange={e => setFormData('classroom_id', e.target.value)}
                                    className={`w-full bg-slate-50 border-2 ${errors.classroom_id ? 'border-danger-red' : 'border-transparent'} rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-bold text-slate-600`}
                                >
                                    <option value="">اختر الصف</option>
                                    {classrooms.map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                                {errors.classroom_id && <p className="text-danger-red text-xs mt-1">{errors.classroom_id}</p>}
                            </div>

                            <div className="space-y-2 md:col-span-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">نوع تخفيض الرسوم (خصم)</label>
                                <select
                                    value={data.discount_type_id}
                                    onChange={e => setFormData('discount_type_id', e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-bold text-slate-600"
                                >
                                    <option value="">لا يوجد تخفيض</option>
                                    {discountTypes.map(d => (
                                        <option key={d.id} value={d.id}>{d.name} ({d.percentage}%)</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2 md:col-span-2">
                                <label className="text-sm font-bold text-slate-700 mr-2">العنوان</label>
                                <textarea
                                    value={data.address}
                                    onChange={e => setFormData('address', e.target.value)}
                                    rows={2}
                                    placeholder="الحي، الشارع، المعالم القريبة..."
                                    className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-medium text-slate-600 resize-none"
                                />
                            </div>
                        </div>

                        <div className="mt-4 flex flex-col md:flex-row items-center gap-4">
                            <button
                                type="submit"
                                disabled={processing}
                                className={`flex-1 w-full md:w-auto font-black py-4 px-8 rounded-2xl transition-all shadow-xl flex items-center justify-center gap-3 disabled:opacity-50 ${isEditing ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20' : 'bg-accent-blue hover:bg-accent-blue/90 shadow-accent-blue/20'} text-white`}
                            >
                                <Save size={16} />
                                <span>{processing ? 'جاري الحفظ...' : (isEditing ? 'تحديث بيانات الطالب' : 'حفظ بيانات الطالب')}</span>
                            </button>
                            <button
                                type="button"
                                onClick={resetForm}
                                className="flex-1 w-full md:w-auto bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold py-4 px-8 rounded-2xl transition-all flex items-center justify-center gap-3"
                            >
                                <X size={16} />
                                <span>إعادة ضبط</span>
                            </button>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-1">
                    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 flex flex-col items-center">
                        <h3 className="font-bold text-primary-navy mb-6 w-full text-right pr-2">صورة الطالب</h3>
                        <div className="w-48 h-48 rounded-[48px] border-4 border-dashed border-slate-200 flex flex-col items-center justify-center bg-slate-50 relative overflow-hidden group">
                            {preview ? (
                                <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                            ) : isEditing && student?.image ? (
                                <img src={student.image.startsWith('data:') || student.image.startsWith('http') ? student.image : `/storage/${student.image}`} alt="Student" className="w-full h-full object-cover" />
                            ) : (
                                <>
                                    <Camera size={32} className="text-slate-300" />
                                    <p className="text-[10px] font-bold text-slate-400 mt-2">اختياري</p>
                                </>
                            )}
                            <input 
                                type="file" 
                                onChange={handleImageChange}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                                accept="image/*"
                            />
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                <Camera size={18} className="text-white" />
                            </div>
                        </div>
                        {errors.image && <p className="text-danger-red text-xs mt-2">{errors.image}</p>}
                        <div className="mt-8 bg-slate-50 p-4 rounded-2xl flex gap-3 text-slate-500">
                            <Info size={16} className="shrink-0" />
                            <p className="text-[10px] leading-relaxed">يفضل استخدام صورة مربعة واضحة المعالم بخلفية بيضاء لنتائج أفضل.</p>
                        </div>
                    </div>
                </div>
            </div>
        </form>
    );
};

export default AddStudent;
