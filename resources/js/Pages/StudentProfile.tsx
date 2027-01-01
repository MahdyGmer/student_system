import React, { useState, useEffect } from 'react';
import { 
  User, 
  MapPin, 
  Phone, 
  Calendar, 
  BookOpen, 
  ArrowRight,
  Wallet,
  History,
  ChevronLeft,
  BadgeInfo,
  X,
  Save,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '../services/api';

import type { StudentData } from '../types';

interface AcademicTerm {
    id: number;
    term_id: number;
    subject: { name: string };
    score: number | null;
    max_score: number;
}

type AcademicHistory = Record<string, Record<string, AcademicTerm[]>>;

const StudentProfile = () => {
    const { id } = useParams<{ id: string }>();
    const token = getToken();
    const [activeTab, setActiveTab] = useState('basic');
    const queryClient = useQueryClient();

    const [showGradeModal, setShowGradeModal] = useState(false);
    const [selectedYearId, setSelectedYearId] = useState('');
    const [selectedTermId, setSelectedTermId] = useState('');
    const [selectedClassroomId, setSelectedClassroomId] = useState('');
    const [modalGrades, setModalGrades] = useState<Record<number, string>>({});
    const [modalErrors, setModalErrors] = useState<Record<string, string>>({});

    const { data: student } = useQuery<StudentData>({
        queryKey: ['student', id],
        queryFn: () => apiCall<StudentData>('cmd_get_student', { token, student_id: Number(id) }),
    });

    const { data: academicHistory = {} as AcademicHistory } = useQuery<AcademicHistory>({
        queryKey: ['studentAcademicHistory', id],
        queryFn: () => apiCall<AcademicHistory>('cmd_get_student_academic_history', { token, student_id: Number(id) }),
        enabled: !!student,
    });

    const { data: enrollments = {} } = useQuery<Record<string, string>>({
        queryKey: ['studentEnrollments', id],
        queryFn: () => apiCall<Record<string, string>>('cmd_get_student_enrollments', { token, student_id: Number(id) }),
        enabled: !!student,
    });

    // Fetch academic years
    const { data: academicYears = [] } = useQuery<Array<{ id: number; name: string; is_active: boolean }>>({
        queryKey: ['profile-academic-years'],
        queryFn: () => apiCall('cmd_get_academic_years', { token }),
        enabled: showGradeModal,
    });

    // Fetch classrooms
    const { data: classrooms = [] } = useQuery<Array<{ id: number; name: string }>>({
        queryKey: ['profile-classrooms'],
        queryFn: () => apiCall('cmd_get_classrooms', { token }),
        enabled: showGradeModal,
    });

    // Fetch terms for selected academic year
    const { data: termsData = [] } = useQuery<any[]>({
        queryKey: ['profile-terms', selectedYearId],
        queryFn: () => apiCall<any[]>('cmd_get_terms', { token, academic_year_id: Number(selectedYearId) }),
        enabled: showGradeModal && !!selectedYearId,
    });

    // Fetch subjects for selected classroom
    const { data: subjectsData = [] } = useQuery<any[]>({
        queryKey: ['profile-subjects', selectedClassroomId],
        queryFn: () => apiCall<any[]>('cmd_get_subjects', { token, classroom_id: Number(selectedClassroomId) }),
        enabled: showGradeModal && !!selectedClassroomId,
    });

    // Initialize modal state on open
    useEffect(() => {
        if (showGradeModal && student) {
            setSelectedClassroomId(student.classroom_id.toString());
            if (academicYears.length > 0 && !selectedYearId) {
                const active = academicYears.find(y => y.is_active);
                setSelectedYearId(active ? active.id.toString() : academicYears[0].id.toString());
            }
        }
    }, [showGradeModal, student, academicYears]);

    // Initialize term on year change
    useEffect(() => {
        if (termsData.length > 0) {
            const active = termsData.find(t => t.is_active);
            setSelectedTermId(active ? active.id.toString() : termsData[0].id.toString());
        } else {
            setSelectedTermId('');
        }
    }, [termsData]);

    // Populate existing grades
    useEffect(() => {
        if (showGradeModal && selectedYearId && selectedTermId && subjectsData.length > 0) {
            const yearObj = academicYears.find(y => y.id.toString() === selectedYearId);
            const termObj = termsData.find(t => t.id.toString() === selectedTermId);
            
            if (yearObj && termObj) {
                const yearName = yearObj.name;
                const termName = termObj.name;
                
                const termGrades = academicHistory[yearName]?.[termName] || [];
                const initialGrades: Record<number, string> = {};
                
                subjectsData.forEach(sub => {
                    const match = termGrades.find(g => g.subject.name.trim() === sub.name.trim());
                    initialGrades[sub.id] = match && match.score !== null ? match.score.toString() : '';
                });
                
                setModalGrades(initialGrades);
            } else {
                const initialGrades: Record<number, string> = {};
                subjectsData.forEach(sub => {
                    initialGrades[sub.id] = '';
                });
                setModalGrades(initialGrades);
            }
        }
    }, [showGradeModal, selectedYearId, selectedTermId, subjectsData, academicHistory, academicYears, termsData]);

    const saveGradesMutation = useMutation({
        mutationFn: (payload: any[]) => 
            apiCall('cmd_save_grades', { token, term_id: Number(selectedTermId), grades: payload }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['studentAcademicHistory', id] });
            queryClient.invalidateQueries({ queryKey: ['student', id] });
            setShowGradeModal(false);
            setModalErrors({});
        },
        onError: (err: any) => {
            setModalErrors({ submit: err.message || 'حدث خطأ أثناء حفظ الدرجات' });
        }
    });

    const handleSaveGrades = (e: React.FormEvent) => {
        e.preventDefault();
        setModalErrors({});
        
        const errors: Record<string, string> = {};
        const payload: any[] = [];
        
        for (const sub of subjectsData) {
            const val = modalGrades[sub.id];
            if (val !== '') {
                const score = parseFloat(val);
                if (isNaN(score) || score < 0 || score > sub.max_score) {
                    errors[sub.id] = `الدرجة يجب أن تكون بين 0 و ${sub.max_score}`;
                } else {
                    payload.push({
                        student_id: student.id,
                        subject_id: sub.id,
                        score: score,
                        max_score: sub.max_score,
                        remarks: null,
                    });
                }
            }
        }
        
        if (Object.keys(errors).length > 0) {
            setModalErrors(errors);
            return;
        }
        
        if (payload.length === 0) {
            setModalErrors({ submit: 'يرجى إدخال درجة واحدة على الأقل للحفظ' });
            return;
        }
        
        saveGradesMutation.mutate(payload);
    };

    const handleModalGradeChange = (subId: number, val: string, maxScore: number) => {
        if (val !== '') {
            const num = parseFloat(val);
            if (num > maxScore) {
                setModalErrors(prev => ({ ...prev, [subId]: `الدرجة المدخلة أكبر من الدرجة الكاملة (${maxScore})` }));
            } else {
                setModalErrors(prev => {
                    const copy = { ...prev };
                    delete copy[subId];
                    return copy;
                });
            }
        } else {
            setModalErrors(prev => {
                const copy = { ...prev };
                delete copy[subId];
                return copy;
            });
        }
        setModalGrades(prev => ({ ...prev, [subId]: val }));
    };

    if (!student) {
        return <div className="flex items-center justify-center min-h-screen"><div className="loader-circle" /></div>;
    }

    return (
        <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            
            {/* Header Profile Card */}
            <div className="bg-white p-10 rounded-[48px] shadow-sm border border-slate-100 flex flex-col md:flex-row items-center gap-10 relative overflow-hidden">
                {/* Back Button */}
                <Link 
                    to="/students"
                    className="absolute top-8 left-8 p-3 bg-slate-50 text-slate-400 hover:text-primary-navy hover:bg-slate-100 rounded-2xl transition-all no-print"
                    title="العودة لقائمة الطلاب"
                >
                    <ArrowRight size={18} />
                </Link>

                <div className="w-32 h-32 bg-primary-navy rounded-[40px] flex items-center justify-center text-white shadow-2xl shadow-primary-navy/20 overflow-hidden">
                    {student.image ? (
                        <img src={student.image.startsWith('data:') || student.image.startsWith('http') ? student.image : `/storage/${student.image}`} alt={student.full_name} className="w-full h-full object-cover" />
                    ) : (
                        <User size={44} />
                    )}
                </div>
                <div className="text-center md:text-right space-y-2 flex-1">
                    <h2 className="text-4xl font-display font-black text-primary-navy">{student.full_name || '---'}</h2>
                    <div className="flex flex-wrap justify-center md:justify-start gap-4">
                        <span className="bg-accent-blue/10 text-accent-blue px-4 py-1.5 rounded-xl font-black text-sm">#{student.admission_number || '---'}</span>
                        <span className="bg-slate-100 text-slate-500 px-4 py-1.5 rounded-xl font-bold text-sm flex items-center gap-2">
                            <BookOpen size={16} />
                            {student.classroom_name || 'غير محدد'}
                        </span>
                        {!student.is_active && (
                            <span className="bg-danger-red/10 text-danger-red px-4 py-1.5 rounded-xl font-black text-sm">طالب سابق/غير نشط</span>
                        )}
                    </div>
                </div>

                {/* Actions Panel */}
                <div className="flex flex-wrap items-center gap-3 no-print">
                    <Link 
                        to={`/finance/payments/create?student_id=${student.id}`}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-5 py-3.5 rounded-2xl transition-all shadow-md text-xs flex items-center gap-2"
                    >
                        <Wallet size={14} />
                        <span>تسجيل دفعة</span>
                    </Link>
                    <Link 
                        to={`/students/${student.id}/edit`}
                        className="bg-accent-blue hover:bg-accent-blue/90 text-white font-black px-5 py-3.5 rounded-2xl transition-all shadow-md text-xs flex items-center gap-2"
                    >
                        <BadgeInfo size={14} />
                        <span>تعديل البيانات</span>
                    </Link>
                </div>
            </div>

            {/* Tabs Navigation */}
            <div className="flex items-center gap-2 p-2 bg-white rounded-[24px] shadow-sm border border-slate-100 w-fit">
                <button 
                    onClick={() => setActiveTab('basic')}
                    className={`px-8 py-3 rounded-2xl font-black text-sm transition-all flex items-center gap-2 ${activeTab === 'basic' ? 'bg-primary-navy text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
                >
                    <BadgeInfo size={14} />
                    البيانات الأساسية
                </button>
                <button 
                    onClick={() => setActiveTab('finance')}
                    className={`px-8 py-3 rounded-2xl font-black text-sm transition-all flex items-center gap-2 ${activeTab === 'finance' ? 'bg-primary-navy text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
                >
                    <Wallet size={14} />
                    السجل المالي
                </button>
                <button 
                    onClick={() => setActiveTab('history')}
                    className={`px-8 py-3 rounded-2xl font-black text-sm transition-all flex items-center gap-2 ${activeTab === 'history' ? 'bg-primary-navy text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
                >
                    <History size={14} />
                    السجل الأكاديمي
                </button>
            </div>

            {/* Tab Content */}
            <div className="min-h-[400px]">
                {activeTab === 'basic' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in duration-500">
                        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 space-y-6">
                            <h3 className="text-xl font-black text-primary-navy flex items-center gap-3">
                                <BadgeInfo size={18} className="text-accent-blue" />
                                المعلومات الشخصية
                            </h3>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between py-4 border-b border-slate-50">
                                    <span className="text-slate-400 font-bold">اسم ولي الأمر</span>
                                    <span className="font-black text-primary-navy">{student.father_name || '---'}</span>
                                </div>
                                <div className="flex items-center justify-between py-4 border-b border-slate-50">
                                    <span className="text-slate-400 font-bold">الجنس</span>
                                    <span className="font-black text-primary-navy">{student.gender === 'male' ? 'ذكر' : 'أنثى'}</span>
                                </div>
                                <div className="flex items-center justify-between py-4 border-b border-slate-50">
                                    <span className="text-slate-400 font-bold">تاريخ الميلاد</span>
                                    <span className="font-black text-primary-navy arabic-number">{student.date_of_birth || '---'}</span>
                                </div>
                                {student.discount_name && (
                                    <div className="flex items-center justify-between py-4 border-b border-slate-50">
                                        <span className="text-slate-400 font-bold">خصم الرسوم المستحق</span>
                                        <span className="font-black text-emerald-600 bg-emerald-50 px-3 py-1 rounded-xl text-sm">
                                            {student.discount_name} ({student.discount_percentage}%)
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 space-y-6">
                            <h3 className="text-xl font-black text-primary-navy flex items-center gap-3">
                                <MapPin size={18} className="text-accent-blue" />
                                بيانات التواصل
                            </h3>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between py-4 border-b border-slate-50">
                                    <span className="text-slate-400 font-bold">هاتف ولي الأمر</span>
                                    <span className="font-black text-primary-navy arabic-number">{student.phone_number || '---'}</span>
                                </div>
                                <div className="flex items-center justify-between py-4 border-b border-slate-50">
                                    <span className="text-slate-400 font-bold">العنوان</span>
                                    <span className="font-black text-primary-navy">{student.address || '---'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'finance' && (
                    <div className="space-y-6 animate-in fade-in duration-500">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">إجمالي الرسوم</p>
                                <h4 className="text-2xl font-black text-primary-navy arabic-number">{student.total_expected?.toLocaleString()} <span className="text-xs opacity-40">ج.س</span></h4>
                            </div>
                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">المدفوع</p>
                                <h4 className="text-2xl font-black text-teal-600 arabic-number">{student.total_paid?.toLocaleString()} <span className="text-xs opacity-40">ج.س</span></h4>
                            </div>
                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">ديون سابقة</p>
                                <h4 className="text-2xl font-black text-amber-600 arabic-number">{student.previous_debt?.toLocaleString()} <span className="text-xs opacity-40">ج.س</span></h4>
                            </div>
                            <div className={`p-6 rounded-3xl shadow-sm border ${student.balance > 0 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'}`}>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">المتبقي</p>
                                <h4 className={`text-2xl font-black arabic-number ${student.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {student.balance > 0 ? `${student.balance.toLocaleString()} ج.س` : 'مسدد بالكامل ✓'}
                                </h4>
                            </div>
                        </div>

                        <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100">
                            <h3 className="text-xl font-black text-primary-navy mb-6">سجل المدفوعات</h3>
                            {student.payments && student.payments.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-right">
                                        <thead>
                                            <tr className="text-slate-400 text-[10px] uppercase tracking-widest font-black">
                                                <th className="py-4">رقم السند</th>
                                                <th className="py-4">المبلغ</th>
                                                <th className="py-4">التاريخ</th>
                                                <th className="py-4">طريقة الدفع</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                             {student.payments?.map((payment) => {
                                                 const methodLabel = (m: string) => {
                                                     if (m === 'cash') return 'نقداً';
                                                     if (m === 'bank_transfer') return 'تحويل بنكي';
                                                     if (m === 'check') return 'شيك';
                                                     if (m === 'multiple') return 'متعدد';
                                                     return m;
                                                 };

                                                 const renderPaymentMethod = (p: typeof payment) => {
                                                     if (p.payment_method === 'multiple' && p.split_payments) {
                                                         try {
                                                             const parsed = JSON.parse(p.split_payments);
                                                             const labels: string[] = [];
                                                             if (parsed.cash) labels.push(`كاش: ${Number(parsed.cash).toLocaleString()}`);
                                                             if (parsed.bank_transfer) labels.push(`تحويل: ${Number(parsed.bank_transfer).toLocaleString()}`);
                                                             if (parsed.check) labels.push(`شيك: ${Number(parsed.check).toLocaleString()}`);
                                                             return `متعدد (${labels.join(' + ')})`;
                                                         } catch {
                                                             return 'متعدد';
                                                         }
                                                     }
                                                     return methodLabel(p.payment_method);
                                                 };

                                                 return (
                                                     <tr key={payment.id}>
                                                         <td className="py-4 font-black text-primary-navy arabic-number">{payment.receipt_number}</td>
                                                         <td className="py-4 font-bold text-accent-blue arabic-number">{payment.amount} ج.س</td>
                                                         <td className="py-4 text-slate-500 arabic-number">{payment.payment_date}</td>
                                                         <td className="py-4">
                                                             <span className="bg-slate-100 px-3 py-1 rounded-lg text-xs font-bold">{renderPaymentMethod(payment)}</span>
                                                         </td>
                                                     </tr>
                                                 );
                                             })}
                                         </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-center py-10 text-slate-400 font-bold">
                                    لا توجد مدفوعات مسجلة لهذا الطالب.
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'history' && (
                    <div className="space-y-6 animate-in fade-in duration-500">
                        <div className="flex flex-col sm:flex-row justify-between sm:items-center bg-white px-8 py-5 rounded-[24px] shadow-sm border border-slate-100 gap-4 no-print">
                            <div>
                                <h3 className="text-lg font-black text-primary-navy">إدخال وإدارة الدرجات</h3>
                                <p className="text-xs text-slate-400 font-medium">رصد وتعديل درجات الطالب للسنوات السابقة والحالية مباشرة</p>
                            </div>
                            <button 
                                onClick={() => setShowGradeModal(true)}
                                className="bg-primary-navy hover:bg-slate-800 text-white font-black px-6 py-3 rounded-2xl transition-all shadow-md text-xs flex items-center gap-2 self-start sm:self-auto"
                            >
                                <BookOpen size={14} />
                                <span>رصد الدرجات</span>
                            </button>
                        </div>
                        {Object.entries(academicHistory).length > 0 ? (
                            Object.entries(academicHistory).map(([year, terms]) => (
                                <div key={year} className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
                                    <div className="bg-slate-50 p-6 border-b border-slate-100 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <Calendar className="text-accent-blue" size={16} />
                                            <h4 className="font-black text-primary-navy text-lg">
                                                العام الدراسي: {year} {enrollments[year] ? ` - (${enrollments[year]})` : ''}
                                            </h4>
                                        </div>
                                    </div>
                                    <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                                        {Object.entries(terms).map(([termName, grades]) => {
                                            const totalScore = grades.reduce((s, g) => s + (g.score || 0), 0);
                                            const totalMax = grades.reduce((s, g) => s + (g.max_score || 100), 0);
                                            const percentage = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

                                            return (
                                                <div key={termName} className="space-y-4 bg-slate-50/70 p-6 rounded-[28px] border border-slate-100">
                                                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
                                                        <div>
                                                            <h5 className="font-black text-slate-800 text-base">{termName}</h5>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <span className="text-xs font-black text-accent-blue bg-accent-blue/10 px-2.5 py-0.5 rounded-lg arabic-number">
                                                                    المجموع: {totalScore} / {totalMax}
                                                                </span>
                                                                <span className="text-xs font-black text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-lg arabic-number">
                                                                    {percentage}%
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <Link 
                                                            to={`/students/${student.id}/certificate/${grades[0].term_id}`}
                                                            className="bg-primary-navy hover:bg-slate-800 text-white text-xs font-black px-4 py-2 rounded-xl flex items-center gap-1 transition-all"
                                                        >
                                                            عرض الشهادة
                                                            <ChevronLeft size={14} />
                                                        </Link>
                                                    </div>
                                                    <div className="bg-white rounded-2xl p-4 space-y-2.5 border border-slate-100">
                                                        {grades.map((grade) => (
                                                            <div key={grade.id} className="flex items-center justify-between text-sm">
                                                                <span className="text-slate-600 font-bold">{grade.subject.name}</span>
                                                                <span className="font-black text-primary-navy arabic-number">
                                                                    {grade.score !== null ? grade.score : '---'} <span className="text-[10px] text-slate-400 font-normal">/ {grade.max_score}</span>
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="bg-white p-20 rounded-[40px] border-2 border-dashed border-slate-100 text-center space-y-4">
                                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
                                    <History size={24} />
                                </div>
                                <p className="text-slate-400 font-bold">لا يوجد سجل أكاديمي سابق لهذا الطالب بعد.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Grades Entry Modal */}
            {showGradeModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
                    <div className="absolute inset-0 bg-primary-navy/40 backdrop-blur-sm" onClick={() => setShowGradeModal(false)} />
                    <div className="bg-white w-full max-w-2xl rounded-[40px] shadow-2xl relative z-10 overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col max-h-[90vh] rtl">
                        <div className="p-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-primary-navy rounded-2xl flex items-center justify-center text-white">
                                    <BookOpen size={18} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-primary-navy">رصد وتعديل درجات الطالب</h3>
                                    <p className="text-xs text-slate-400 font-medium">{student.full_name}</p>
                                </div>
                            </div>
                            <button onClick={() => setShowGradeModal(false)} className="p-2 text-slate-400 hover:bg-white rounded-xl transition-all">
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveGrades} className="p-8 space-y-6 overflow-y-auto flex-1 text-right">
                            {modalErrors.submit && (
                                <div className="bg-danger-red/10 border border-danger-red/20 text-danger-red p-4 rounded-2xl text-xs font-black">
                                    {modalErrors.submit}
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2 block">العام الدراسي</label>
                                    <select 
                                        value={selectedYearId}
                                        onChange={e => setSelectedYearId(e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-4 py-3 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none cursor-pointer text-sm"
                                    >
                                        <option value="">اختر العام</option>
                                        {academicYears.map(y => (
                                            <option key={y.id} value={y.id}>{y.name} {y.is_active ? '(نشط)' : ''}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2 block">الفترة</label>
                                    <select 
                                        value={selectedTermId}
                                        onChange={e => setSelectedTermId(e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-4 py-3 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none cursor-pointer text-sm"
                                    >
                                        <option value="">اختر الفترة</option>
                                        {termsData.map(t => (
                                            <option key={t.id} value={t.id}>{t.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2 block">الصف/المستوى</label>
                                    <select 
                                        value={selectedClassroomId}
                                        onChange={e => setSelectedClassroomId(e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-2xl px-4 py-3 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none cursor-pointer text-sm"
                                    >
                                        <option value="">اختر الصف</option>
                                        {classrooms.map(c => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="border-t border-slate-100 pt-6 space-y-4">
                                <h4 className="font-black text-slate-600 text-sm">درجات المواد الدراسية</h4>
                                
                                {subjectsData.length === 0 ? (
                                    <p className="text-center text-slate-400 font-bold py-6 text-sm">لا توجد مواد مسجلة لهذا الصف الدراسي.</p>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[300px] overflow-y-auto pr-2">
                                        {subjectsData.map(sub => (
                                            <div key={sub.id} className="bg-slate-50/50 p-4 rounded-2xl flex items-center justify-between border border-transparent hover:border-slate-100 transition-all">
                                                <div>
                                                    <span className="font-black text-sm text-primary-navy block text-right">{sub.name}</span>
                                                    <span className="text-[10px] text-slate-400 font-bold block text-right">الدرجة الكاملة: {sub.max_score} | النجاح: {sub.pass_score}</span>
                                                </div>
                                                <div className="space-y-1">
                                                    <input 
                                                        type="number"
                                                        step="0.01"
                                                        value={modalGrades[sub.id] || ''}
                                                        onChange={e => handleModalGradeChange(sub.id, e.target.value, sub.max_score)}
                                                        className={`w-20 bg-white border-2 rounded-xl px-2 py-1.5 text-center font-black text-sm outline-none transition-all focus:ring-2 focus:ring-accent-blue/10 ${
                                                            modalErrors[sub.id] ? 'border-danger-red/50 text-danger-red' : 'border-slate-100 text-accent-blue'
                                                        }`}
                                                        placeholder="-"
                                                    />
                                                    {modalErrors[sub.id] && <p className="text-[9px] text-danger-red font-bold text-center">{modalErrors[sub.id]}</p>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <button 
                                type="submit"
                                disabled={saveGradesMutation.isPending || subjectsData.length === 0}
                                className="w-full bg-primary-navy hover:bg-primary-navy/90 text-white py-4 rounded-2xl font-black flex items-center justify-center gap-3 shadow-xl shadow-primary-navy/20 transition-all disabled:opacity-50 mt-4"
                            >
                                {saveGradesMutation.isPending ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                                <span>{saveGradesMutation.isPending ? 'جاري حفظ الدرجات...' : 'حفظ الدرجات'}</span>
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentProfile;
