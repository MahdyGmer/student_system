import React, { useState } from 'react';
import { 
  Upload, 
  FileSpreadsheet, 
  Download, 
  Info,
  Users,
  ArrowRight,
  CheckCircle2,
  Edit3
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';

const ImportStudents = () => {
    const navigate = useNavigate();
    const [file, setFile] = useState<File | null>(null);
    const [classroomId, setClassroomId] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});

    const downloadTemplate = () => {
        const headers = "الاسم الكامل,رقم القيد,الجنس,تاريخ الميلاد,الديون السابقة\n";
        const row = "أحمد محمد علي,IMP-12345,male,2015-01-01,150.00\n";
        const bom = "\uFEFF"; // Add BOM for Excel compatibility with Arabic text
        const blob = new Blob([bom + headers + row], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", "نموذج_استيراد_الطلاب.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const { data: classrooms = [] } = useQuery({
        queryKey: ['classrooms'],
        queryFn: () => apiCall<any[]>('cmd_get_classrooms'),
    });

    const uploadMutation = useMutation({
        mutationFn: async () => {
            if (!file || !classroomId) return;
            const token = getToken();
            
            // Read file as text
            const csvContent = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    resolve(e.target?.result as string || '');
                };
                reader.onerror = () => {
                    reject(new Error('فشل قراءة الملف'));
                };
                reader.readAsText(file);
            });

            await apiCall('cmd_import_students', {
                token,
                classroom_id: Number(classroomId),
                csv_content: csvContent
            });
        },
        onSuccess: () => {
            alert('تم استيراد البيانات بنجاح');
            navigate('/students');
        },
        onError: (err: any) => {
            setErrors({ file: err.message || 'حدث خطأ أثناء استيراد البيانات' });
        },
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        uploadMutation.mutate();
    };

    return (
        <div className="max-w-4xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">استيراد الطلاب السابقين</h2>
                    <p className="text-slate-500 font-medium">قم بتحويل بياناتك الورقية أو ملفات Excel إلى سجلات رقمية في ثوانٍ</p>
                </div>
                <Link 
                    to="/students"
                    className="flex items-center gap-2 text-slate-400 font-bold hover:text-primary-navy transition-colors"
                >
                    <ArrowRight size={16} />
                    <span>قائمة الطلاب</span>
                </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                <div className="md:col-span-2 space-y-8">
                    <div className="bg-white p-10 rounded-[48px] shadow-sm border border-slate-100">
                        <form onSubmit={submit} className="space-y-8">
                            {Object.keys(errors).length > 0 && (
                                <div className="bg-danger-red/5 border border-danger-red/20 rounded-2xl p-4 text-danger-red text-sm font-bold space-y-1">
                                    {Object.entries(errors).map(([key, msg]) => (
                                        <p key={key}>{msg}</p>
                                    ))}
                                </div>
                            )}
                            <div className="space-y-2">
                                <label className="text-sm font-black text-slate-700 mr-2">1. اختر الصف الدراسي المستهدف</label>
                                <select 
                                    value={classroomId}
                                    onChange={e => setClassroomId(e.target.value)}
                                    className={`w-full border-2 rounded-2xl px-6 py-5 font-black text-primary-navy focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none cursor-pointer ${errors.classroom_id ? 'border-danger-red/50 bg-danger-red/5' : 'bg-slate-50 border-transparent'}`}
                                >
                                    <option value="">-- اختر الصف لإضافة الطلاب إليه --</option>
                                    {classrooms.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                                {errors.classroom_id && <p className="text-danger-red text-xs font-bold mr-2">{errors.classroom_id}</p>}
                            </div>

                            <div className="space-y-4">
                                <label className="text-sm font-black text-slate-700 mr-2">2. اختر ملف البيانات (CSV)</label>
                                <div className="relative group">
                                    <input 
                                        type="file" 
                                        accept=".csv"
                                        onChange={e => setFile(e.target.files?.[0] || null)}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                    />
                                    <div className={`border-4 border-dashed rounded-[32px] p-12 text-center group-hover:border-accent-blue/30 group-hover:bg-accent-blue/[0.02] transition-all ${errors.file ? 'border-danger-red/50 bg-danger-red/5' : 'border-slate-100'}`}>
                                        <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto mb-6 text-slate-300 group-hover:bg-accent-blue/10 group-hover:text-accent-blue transition-all">
                                            <Upload size={28} />
                                        </div>
                                        {file ? (
                                            <div className="space-y-2">
                                                <p className="text-lg font-black text-primary-navy">{file.name}</p>
                                                <p className="text-sm text-slate-400 font-bold">{(file.size / 1024).toFixed(1)} KB</p>
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                <p className="text-lg font-black text-slate-400">اسحب ملف الـ CSV هنا أو اضغط للاختيار</p>
                                                <p className="text-sm text-slate-300 font-medium tracking-wide uppercase">يدعم صيغة CSV فقط</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {errors.file && <p className="text-danger-red text-xs font-bold mr-2">{errors.file}</p>}
                            </div>

                            <button 
                                type="submit"
                                disabled={uploadMutation.isPending || !file || !classroomId}
                                className="w-full bg-primary-navy hover:bg-slate-800 text-white py-6 rounded-3xl font-black text-xl flex items-center justify-center gap-4 shadow-2xl shadow-primary-navy/20 transition-all disabled:opacity-30 disabled:grayscale"
                            >
                                <CheckCircle2 size={18} />
                                <span>{uploadMutation.isPending ? 'جاري الاستيراد...' : 'بدء استيراد البيانات الآن'}</span>
                            </button>
                        </form>
                    </div>

                    <div className="bg-white p-10 rounded-[48px] border-4 border-accent-blue/20 flex flex-col md:flex-row items-center gap-8 group hover:border-accent-blue/40 transition-all duration-500 shadow-xl shadow-accent-blue/5">
                        <div className="w-24 h-24 bg-accent-blue/10 text-accent-blue rounded-3xl flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform">
                            <Edit3 size={28} />
                        </div>
                        <div className="flex-1 text-center md:text-right">
                            <h4 className="text-2xl font-black text-primary-navy">تسجيل الطلاب القدامى يدوياً</h4>
                            <p className="text-slate-500 font-bold mt-2">إذا لم يكن لديك ملف رقمي، يمكنك البدء فوراً بإدخال الطلاب السابقين واحداً تلو الآخر مع كامل بياناتهم المالية السابقة.</p>
                        </div>
                        <Link 
                            to="/students/create"
                            className="bg-accent-blue text-white font-black px-10 py-5 rounded-2xl hover:bg-accent-blue/90 transition-all shadow-lg shadow-accent-blue/30 scale-110"
                        >
                            إدخال يدوي الآن
                        </Link>
                    </div>
                </div>

                <div className="space-y-8">
                    <div className="bg-primary-navy p-8 rounded-[40px] text-white space-y-6 shadow-xl">
                        <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center">
                            <Info size={18} className="text-accent-blue" />
                        </div>
                        <h4 className="text-xl font-black">تعليمات الملف</h4>
                        <ul className="space-y-4 text-sm font-medium text-white/70">
                            <li className="flex gap-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-accent-blue mt-1.5 flex-shrink-0" />
                                <span>العمود الأول: الاسم الكامل للطالب (مطلوب).</span>
                            </li>
                            <li className="flex gap-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-accent-blue mt-1.5 flex-shrink-0" />
                                <span>العمود الثاني: رقم القيد (اختياري).</span>
                            </li>
                            <li className="flex gap-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-accent-blue mt-1.5 flex-shrink-0" />
                                <span>العمود الثالث: الجنس (male/female) (اختياري).</span>
                            </li>
                            <li className="flex gap-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-accent-blue mt-1.5 flex-shrink-0" />
                                <span>العمود الرابع: تاريخ الميلاد (YYYY-MM-DD) (اختياري).</span>
                            </li>
                            <li className="flex gap-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-accent-blue mt-1.5 flex-shrink-0" />
                                <span>العمود الخامس: الديون السابقة (اختياري، رقم عشري أو صحيح).</span>
                            </li>
                        </ul>
                    </div>

                    <div className="bg-white p-8 rounded-[40px] border-2 border-slate-50 space-y-6">
                        <h4 className="font-black text-primary-navy flex items-center gap-2">
                            <FileSpreadsheet size={16} className="text-success-emerald" />
                            <span>نموذج جاهز</span>
                        </h4>
                        <p className="text-sm text-slate-500 font-medium">يمكنك تحميل الملف التجريبي لتعبئة بياناتك على نفس التنسيق لضمان نجاح الاستيراد.</p>
                        <button 
                            type="button"
                            onClick={downloadTemplate}
                            className="w-full bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold py-4 rounded-2xl flex items-center justify-center gap-2 transition-all"
                        >
                            <Download size={14} />
                            <span>تحميل نموذج CSV</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ImportStudents;
