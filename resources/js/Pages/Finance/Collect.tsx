import React, { useState, useEffect } from 'react';
import { 
  Banknote, 
  Search, 
  Calendar, 
  FileText, 
  CreditCard, 
  Save,
  ArrowRight,
  Wallet,
  BadgeAlert,
  Hash,
  ChevronRight
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import ValidationErrors from '@/Components/ValidationErrors';
import StudentAvatar from '@/Components/StudentAvatar';

interface StudentItem {
    id: number;
    full_name: string;
    admission_number: string;
}

interface StudentBalanceData {
    student_id: number;
    student_name: string;
    admission_number: string;
    classroom_name: string;
    total_fees: number;
    total_paid: number;
    balance: number;
    image?: string;
    next_receipt_number: string;
}

const FinanceCollect = () => {
    const token = getToken();
    const { user } = useAuth();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [searchParams] = useSearchParams();
    const preselectedStudentId = searchParams.get('student_id');

    const [searchTerm, setSearchTerm] = useState('');
    const [filteredStudents, setFilteredStudents] = useState<StudentItem[]>([]);
    const [selectedStudentId, setSelectedStudentId] = useState<number | null>(
        preselectedStudentId ? parseInt(preselectedStudentId) : null
    );

    const [cashAmount, setCashAmount] = useState('');
    const [bankAmount, setBankAmount] = useState('');
    const [checkAmount, setCheckAmount] = useState('');
    const [bankakTransactionNumber, setBankakTransactionNumber] = useState('');
    const [bankakTransferDate, setBankakTransferDate] = useState(new Date().toISOString().split('T')[0]);
    const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
    const [notes, setNotes] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});

    const totalCalculatedAmount = (Number(cashAmount) || 0) + (Number(bankAmount) || 0) + (Number(checkAmount) || 0);

    const { data: studentsData } = useQuery<StudentItem[]>({
        queryKey: ['collect-students'],
        queryFn: () => apiCall<StudentItem[]>('cmd_get_students', { token }),
    });

    const students = studentsData || [];

    const { data: selectedStudent } = useQuery<StudentBalanceData>({
        queryKey: ['studentBalance', selectedStudentId],
        queryFn: () => apiCall<StudentBalanceData>('cmd_get_student_balance', { token, student_id: selectedStudentId }),
        enabled: !!selectedStudentId,
    });

    useEffect(() => {
        if (searchTerm.length > 1) {
            const results = students.filter(s => 
                s.full_name.includes(searchTerm) || 
                s.admission_number.includes(searchTerm)
            );
            setFilteredStudents(results);
        } else {
            setFilteredStudents([]);
        }
    }, [searchTerm, students]);

    const createPaymentMutation = useMutation({
        mutationFn: (data: {
            student_id: number;
            amount: number;
            payment_date: string;
            payment_method: string;
            receipt_number: string;
            notes: string;
            created_by: number;
            split_payments: string | null;
            bankak_transaction_number: string | null;
            bankak_transfer_date: string | null;
        }) => apiCall('cmd_create_payment', { token, ...data }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['studentBalance'] });
            setCashAmount('');
            setBankAmount('');
            setCheckAmount('');
            setBankakTransactionNumber('');
            setNotes('');
            setErrors({});
            // Redirect back to payments list
            navigate('/finance/payments');
        },
        onError: (err: Error) => {
            try {
                const parsed = JSON.parse(err.message);
                setErrors(parsed);
            } catch {
                setErrors({ general: err.message });
            }
        },
    });

    const handleSelectStudent = (id: number) => {
        setSelectedStudentId(id);
        setSearchTerm('');
        setFilteredStudents([]);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedStudentId || !selectedStudent) return;
        setErrors({});

        if (totalCalculatedAmount <= 0) {
            setErrors({ general: 'يجب إدخال مبلغ دفع واحد على الأقل أكبر من صفر.' });
            return;
        }

        const methods: string[] = [];
        const splitObj: Record<string, number> = {};

        if (Number(cashAmount) > 0) {
            methods.push('cash');
            splitObj['cash'] = Number(cashAmount);
        }
        if (Number(bankAmount) > 0) {
            methods.push('bank_transfer');
            splitObj['bank_transfer'] = Number(bankAmount);

            if (!bankakTransactionNumber.trim()) {
                setErrors({ bankak_transaction_number: 'رقم العملية مطلوب للتحويل البنكي.' });
                return;
            }
            if (!bankakTransferDate) {
                setErrors({ bankak_transfer_date: 'تاريخ التحويلة مطلوب للتحويل البنكي.' });
                return;
            }
        }
        if (Number(checkAmount) > 0) {
            methods.push('check');
            splitObj['check'] = Number(checkAmount);
        }

        const method = methods.length === 1 ? methods[0] : 'multiple';
        const splitPayments = methods.length > 1 ? JSON.stringify(splitObj) : null;

        createPaymentMutation.mutate({
            student_id: selectedStudentId,
            amount: totalCalculatedAmount,
            payment_date: paymentDate,
            payment_method: method,
            receipt_number: selectedStudent.next_receipt_number,
            notes,
            created_by: user?.id || 0,
            split_payments: splitPayments,
            bankak_transaction_number: Number(bankAmount) > 0 ? bankakTransactionNumber : null,
            bankak_transfer_date: Number(bankAmount) > 0 ? bankakTransferDate : null,
        });
    };

    return (
        <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">إصدار سند قبض</h2>
                    <p className="text-slate-500 font-medium">تسجيل دفعة مالية جديدة وتحديث حساب الطالب</p>
                </div>
                <Link 
                    to="/finance/payments"
                    className="bg-slate-100 text-slate-600 px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-slate-200 transition-all"
                >
                    <ArrowRight size={14} />
                    <span>العودة للقائمة</span>
                </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 h-full">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 bg-accent-blue/10 rounded-xl flex items-center justify-center text-accent-blue">
                                <Search size={16} />
                            </div>
                            <h3 className="text-lg font-black text-primary-navy">1. اختيار الطالب</h3>
                        </div>

                        <div className="space-y-4 relative">
                            <div className="relative">
                                <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <input 
                                    type="text" 
                                    placeholder="ابحث بالاسم أو الرقم..."
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-transparent rounded-2xl pr-12 pl-4 py-4 outline-none focus:bg-white focus:border-accent-blue/30 transition-all font-bold"
                                />
                            </div>

                            {filteredStudents.length > 0 && (
                                <div className="absolute top-full inset-x-0 bg-white mt-2 rounded-2xl shadow-xl border border-slate-100 z-50 max-h-64 overflow-y-auto overflow-x-hidden p-2 space-y-1">
                                    {filteredStudents.map(s => (
                                        <button
                                            key={s.id}
                                            onClick={() => handleSelectStudent(s.id)}
                                            className="w-full text-right p-4 hover:bg-slate-50 rounded-xl transition-all flex items-center justify-between group"
                                        >
                                            <div>
                                                <p className="font-bold text-primary-navy group-hover:text-accent-blue transition-colors">{s.full_name}</p>
                                                <p className="text-[10px] font-black text-slate-400">#{s.admission_number}</p>
                                            </div>
                                            <ChevronRight size={16} className="text-slate-300" />
                                        </button>
                                    ))}
                                </div>
                            )}

                            {selectedStudent && (
                                <div className="mt-8 p-6 bg-accent-blue/5 rounded-[24px] border border-accent-blue/10 space-y-4 animate-in slide-in-from-top-2 duration-300">
                                    <div className="flex items-center gap-4">
                                        <div className="w-14 h-14 rounded-2xl bg-white p-0.5 overflow-hidden shadow-sm">
                                            <StudentAvatar name={selectedStudent.student_name} image={selectedStudent.image} size={52} className="rounded-xl" />
                                        </div>
                                        <div>
                                            <p className="font-black text-primary-navy">{selectedStudent.student_name}</p>
                                            <p className="text-xs font-bold text-accent-blue">{selectedStudent.classroom_name || 'بدون فصل'}</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3 pt-2">
                                        <div className="bg-white p-3 rounded-xl border border-slate-100 text-center">
                                            <p className="text-[9px] font-black text-slate-400 uppercase mb-1">المدفوع</p>
                                            <p className="text-sm font-black text-success-emerald arabic-number">{selectedStudent.total_paid.toLocaleString()} <span className="text-[10px]">جنيه</span></p>
                                        </div>
                                        <div className="bg-white p-3 rounded-xl border border-slate-100 text-center">
                                            <p className="text-[9px] font-black text-slate-400 uppercase mb-1">المتبقي</p>
                                            <p className="text-sm font-black text-danger-red arabic-number">{selectedStudent.balance.toLocaleString()} <span className="text-[10px]">جنيه</span></p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-2">
                    <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100 h-full relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-32 h-32 bg-accent-blue/5 rounded-full blur-3xl -ml-16 -mt-16" />
                        
                        <div className="flex items-center gap-3 mb-10 relative">
                            <div className="w-10 h-10 bg-success-emerald/10 rounded-xl flex items-center justify-center text-success-emerald">
                                <Banknote size={16} />
                            </div>
                            <h3 className="text-lg font-black text-primary-navy">٢. تفاصيل الدفعة</h3>
                        </div>

                        <form onSubmit={submit} className="space-y-8 relative">
                            <ValidationErrors errors={errors} />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-2 md:col-span-2 bg-slate-50 p-6 rounded-3xl border border-slate-100 flex items-center justify-between">
                                    <div className="space-y-1">
                                        <label className="text-sm font-bold text-slate-600 flex items-center gap-2">
                                            <Wallet size={16} className="text-accent-blue" />
                                            <span>المبلغ الإجمالي المستلم (جنيه سوداني)</span>
                                        </label>
                                        <p className="text-xs text-slate-400 font-medium">يتم حسابه تلقائياً بناءً على مبالغ الدفع المدخلة بالأسفل</p>
                                    </div>
                                    <div className="text-3xl font-black text-primary-navy arabic-number">
                                        {totalCalculatedAmount.toLocaleString()} <span className="text-lg font-bold">ج.س</span>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                        <Wallet size={16} className="text-success-emerald" />
                                        <span>المبلغ نقداً (كاش)</span>
                                    </label>
                                    <input 
                                        type="number" 
                                        value={cashAmount}
                                        onChange={e => setCashAmount(e.target.value)}
                                        placeholder="0"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-6 py-5 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-black text-xl arabic-number"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                        <CreditCard size={16} className="text-accent-blue" />
                                        <span>المبلغ تحويل بنكي (بنكك)</span>
                                    </label>
                                    <input 
                                        type="number" 
                                        value={bankAmount}
                                        onChange={e => setBankAmount(e.target.value)}
                                        placeholder="0"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-6 py-5 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-black text-xl arabic-number"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                        <CreditCard size={16} className="text-amber-500" />
                                        <span>المبلغ شيك</span>
                                    </label>
                                    <input 
                                        type="number" 
                                        value={checkAmount}
                                        onChange={e => setCheckAmount(e.target.value)}
                                        placeholder="0"
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-6 py-5 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-black text-xl arabic-number"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                        <Hash size={16} className="text-slate-400" />
                                        <span>رقم السند (آلي)</span>
                                    </label>
                                    <input 
                                        type="text" 
                                        value={selectedStudent?.next_receipt_number || ''}
                                        readOnly
                                        className="w-full bg-slate-100 border-none rounded-2xl px-6 py-5 text-slate-500 font-bold arabic-number cursor-not-allowed"
                                    />
                                </div>

                                {Number(bankAmount) > 0 && (
                                    <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-8 p-6 bg-accent-blue/5 rounded-3xl border border-accent-blue/10 animate-in slide-in-from-top-2 duration-300">
                                        <div className="md:col-span-2">
                                            <h4 className="font-black text-accent-blue text-sm">بيانات إشعار التحويل البنكي (بنكك)</h4>
                                            <p className="text-[11px] text-slate-400 font-bold">يرجى التحقق من صحة البيانات لمنع الاحتيال والتكرار</p>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-700">تاريخ التحويلة</label>
                                            <input 
                                                type="date" 
                                                value={bankakTransferDate}
                                                onChange={e => setBankakTransferDate(e.target.value)}
                                                className={`w-full bg-white border-2 rounded-2xl px-6 py-4 focus:border-accent-blue/30 outline-none transition-all font-bold ${errors.bankak_transfer_date ? 'border-danger-red/50 bg-danger-red/5' : 'border-slate-100'}`}
                                            />
                                            {errors.bankak_transfer_date && <p className="text-danger-red text-xs font-bold mt-1">{errors.bankak_transfer_date}</p>}
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-700">رقم العملية (المرجعي)</label>
                                            <input 
                                                type="text" 
                                                placeholder="أدخل رقم العملية..."
                                                value={bankakTransactionNumber}
                                                onChange={e => setBankakTransactionNumber(e.target.value)}
                                                className={`w-full bg-white border-2 rounded-2xl px-6 py-4 focus:border-accent-blue/30 outline-none transition-all font-bold arabic-number ${errors.bankak_transaction_number ? 'border-danger-red/50 bg-danger-red/5' : 'border-slate-100'}`}
                                            />
                                            {errors.bankak_transaction_number && <p className="text-danger-red text-xs font-bold mt-1">{errors.bankak_transaction_number}</p>}
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                        <Calendar size={16} className="text-slate-400" />
                                        <span>تاريخ السند</span>
                                    </label>
                                    <input 
                                        type="date" 
                                        value={paymentDate}
                                        onChange={e => setPaymentDate(e.target.value)}
                                        className={`w-full bg-slate-50 border-2 rounded-2xl px-6 py-5 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-bold ${errors.payment_date ? 'border-danger-red/50 bg-danger-red/5' : 'border-transparent'}`}
                                    />
                                    {errors.payment_date && <p className="text-danger-red text-xs font-bold mt-1">{errors.payment_date}</p>}
                                </div>

                                <div className="space-y-2">
                                    {/* Empty cell for layout symmetry */}
                                </div>

                                <div className="md:col-span-2 space-y-2">
                                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                        <FileText size={16} className="text-slate-400" />
                                        <span>ملاحظات إضافية</span>
                                    </label>
                                    <textarea 
                                        value={notes}
                                        onChange={e => setNotes(e.target.value)}
                                        placeholder="مثال: دفع القسط الدراسي الأول..."
                                        rows={3}
                                        className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-6 py-5 focus:bg-white focus:border-accent-blue/30 outline-none transition-all font-medium"
                                    ></textarea>
                                </div>
                            </div>

                            <div className="pt-6">
                                <button 
                                    type="submit"
                                    disabled={createPaymentMutation.isPending || !selectedStudent}
                                    className="w-full bg-success-emerald text-white font-black py-5 rounded-[24px] hover:bg-success-emerald/90 transition-all shadow-xl shadow-success-emerald/20 flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale"
                                >
                                    <Save size={18} />
                                    <span className="text-lg">حفظ وإصدار سند القبض</span>
                                </button>
                                {!selectedStudent && (
                                    <p className="text-center text-xs font-bold text-amber-500 mt-4 flex items-center justify-center gap-1">
                                        <BadgeAlert size={14} />
                                        <span>يرجى اختيار طالب أولاً لإكمال العملية</span>
                                    </p>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FinanceCollect;
