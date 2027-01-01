import React, { useState } from 'react';
import { 
  Banknote, 
  Search, 
  Plus, 
  Printer, 
  Calendar, 
  FileText,
  Eye,
  Download
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { useSettings } from '../../contexts/SettingsContext';

interface Payment {
    id: number;
    student_id: number;
    student_name: string;
    amount: number;
    payment_date: string;
    receipt_number: string;
    payment_method: string;
    notes?: string;
    created_by: string;
    created_at: string;
    split_payments?: string | null;
    bankak_transaction_number?: string | null;
    bankak_transfer_date?: string | null;
}

const PaymentsIndex = () => {
    const token = getToken();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { settings } = useSettings();
    const [search, setSearch] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [printPayment, setPrintPayment] = useState<Payment | null>(null);

    const { data: payments = [] } = useQuery<Payment[]>({
        queryKey: ['payments', search],
        queryFn: () => apiCall<Payment[]>('cmd_get_payments', { token }),
    });

    const deletePaymentMutation = useMutation({
        mutationFn: (id: number) =>
            apiCall('cmd_delete_payment', { token, id }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['payments'] });
        },
    });

    const filtered = payments.filter(p =>
        !search || p.receipt_number.includes(search) || (p.student_name && p.student_name.includes(search))
    );

    const handleSearch = (value: string) => {
        setSearch(value);
    };

    const handlePrint = (payment: Payment) => {
        setPrintPayment(payment);
        setTimeout(() => {
            window.print();
        }, 150);
    };

    const methodLabel = (m: string) => {
        if (m === 'cash') return 'نقداً';
        if (m === 'bank_transfer') return 'تحويل بنكي';
        if (m === 'check') return 'شيك';
        if (m === 'multiple') return 'متعدد';
        return m;
    };

    const renderPaymentMethod = (payment: Payment) => {
        if (payment.payment_method === 'multiple' && payment.split_payments) {
            try {
                const parsed = JSON.parse(payment.split_payments);
                const labels: string[] = [];
                if (parsed.cash) labels.push(`كاش: ${Number(parsed.cash).toLocaleString()}`);
                if (parsed.bank_transfer) labels.push(`تحويل: ${Number(parsed.bank_transfer).toLocaleString()}`);
                if (parsed.check) labels.push(`شيك: ${Number(parsed.check).toLocaleString()}`);
                return `متعدد (${labels.join(' + ')})`;
            } catch {
                return 'متعدد';
            }
        }
        return methodLabel(payment.payment_method);
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">سجل المدفوعات</h2>
                    <p className="text-slate-500 font-medium">عرض وإدارة كافة سندات القبض الصادرة</p>
                </div>
                <div className="flex items-center gap-3">
                    <Link 
                        to="/finance/payments/create"
                        className="bg-accent-blue text-white px-8 py-4 rounded-[24px] font-black text-sm flex items-center gap-2 hover:bg-accent-blue/90 transition-all shadow-xl shadow-accent-blue/20"
                    >
                        <Plus size={16} />
                        <span>إصدار سند جديد</span>
                    </Link>
                </div>
            </div>

            <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-[300px] relative">
                    <Search className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input 
                        type="text" 
                        placeholder="البحث برقم السند أو اسم الطالب..."
                        value={searchInput}
                        onChange={e => setSearchInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleSearch(searchInput)}
                        className="w-full bg-slate-50 border-none rounded-2xl pr-14 pl-6 py-4 outline-none focus:ring-2 focus:ring-accent-blue/20 transition-all font-bold"
                    />
                </div>
            </div>

            <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right">
                        <thead>
                            <tr className="bg-slate-50/50 text-slate-400 text-[11px] uppercase tracking-widest font-black">
                                <th className="px-8 py-6">السند</th>
                                <th className="px-8 py-6">الطالب</th>
                                <th className="px-8 py-6 text-center">المبلغ</th>
                                <th className="px-8 py-6">التاريخ</th>
                                <th className="px-8 py-6 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filtered.map((payment) => (
                                <tr key={payment.id} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-8 py-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 bg-success-emerald/10 text-success-emerald rounded-2xl flex items-center justify-center">
                                                <FileText size={16} />
                                            </div>
                                            <div>
                                                <p className="font-black text-primary-navy arabic-number">{payment.receipt_number}</p>
                                                <p className="text-[10px] font-bold text-slate-500 uppercase">{renderPaymentMethod(payment)}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6">
                                        <div>
                                            <p className="font-bold text-primary-navy">{payment.student_name || '—'}</p>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6 text-center">
                                        <span className="bg-slate-100 text-primary-navy px-4 py-1.5 rounded-xl font-black arabic-number">
                                            {Number(payment.amount).toLocaleString()} <span className="text-[9px]">ج.س</span>
                                        </span>
                                    </td>
                                    <td className="px-8 py-6">
                                        <div className="flex items-center gap-2 text-slate-400">
                                            <Calendar size={14} />
                                            <span className="text-xs font-bold arabic-number">{payment.payment_date}</span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6 text-center">
                                        <div className="flex items-center justify-center gap-2">
                                             <button
                                                 onClick={() => handlePrint(payment)}
                                                 className="p-2.5 bg-slate-50 text-slate-500 hover:bg-accent-blue/10 hover:text-accent-blue rounded-xl transition-all flex items-center gap-2"
                                                 title="طباعة سند القبض"
                                             >
                                                 <Printer size={14} />
                                                 <span className="text-xs font-black">طباعة السند</span>
                                             </button>
                                             <button
                                                 onClick={() => navigate(`/finance/payments/create?student_id=${payment.student_id}`)}
                                                 className="p-2.5 bg-slate-50 text-slate-500 hover:bg-primary-navy/10 hover:text-primary-navy rounded-xl transition-all"
                                                 title="تفاصيل"
                                             >
                                                 <Eye size={14} />
                                             </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filtered.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-8 py-20 text-center">
                                        <div className="flex flex-col items-center gap-4 text-slate-300">
                                            <Banknote size={32} />
                                            <p className="font-bold text-slate-400">لا يوجد سندات قبض مسجلة حالياً</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            {/* Hidden Printable Receipt Voucher */}
            {printPayment && (
                <div className="print-receipt-container hidden print:block bg-white w-[148mm] p-8 border-2 border-slate-800 text-sm text-slate-800" dir="rtl">
                    <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4 mb-4 gap-6">
                        {settings.school_logo && (
                            <img src={settings.school_logo} alt="Logo" className="w-20 h-20 object-contain" />
                        )}
                        <div className="flex-1 text-right">
                            <h2 className="text-2xl font-black text-slate-900">{settings.school_name || 'مؤسسة بشائر الخير التعليمية الخاصة'}</h2>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2 text-xs text-slate-600 font-bold">
                                {settings.school_address && <div>📍 {settings.school_address}</div>}
                                {settings.school_phone && <div className="arabic-number">📞 {settings.school_phone}</div>}
                                {settings.school_email && <div>✉️ {settings.school_email}</div>}
                                {settings.school_website && <div>🌐 {settings.school_website}</div>}
                            </div>
                        </div>
                        <div className="text-left">
                            <h3 className="text-lg font-black text-slate-700">سند قبض مالي</h3>
                            <span className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded">سند رسمي</span>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 text-sm font-bold border-b border-slate-300 pb-4 mb-4">
                        <div>
                            <span className="text-slate-500">رقم السند: </span>
                            <span className="text-slate-800 font-mono">{printPayment.receipt_number}</span>
                        </div>
                        <div className="text-left">
                            <span className="text-slate-500">التاريخ: </span>
                            <span className="text-slate-800 font-mono">{printPayment.payment_date}</span>
                        </div>
                    </div>

                    <div className="space-y-4 text-sm leading-loose border-b border-slate-300 pb-4 mb-4">
                        <p>
                            وصلنا من الطالب/الطالبة: <span className="font-black border-b border-dashed border-slate-800 px-4">{printPayment.student_name}</span>
                        </p>
                        <p>
                            مبلغ وقدره: <span className="font-black border-b border-dashed border-slate-800 px-4">{Number(printPayment.amount).toLocaleString()} جنيه سوداني</span>
                        </p>

                        {/* Payment method details block */}
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 my-2 space-y-2">
                            <p className="text-xs text-slate-500 font-black mb-1">تفاصيل طريقة الدفع:</p>
                            {printPayment.payment_method === 'multiple' && printPayment.split_payments ? (() => {
                                try {
                                    const parsed = JSON.parse(printPayment.split_payments);
                                    return (
                                        <div className="grid grid-cols-3 gap-4 text-xs font-bold">
                                            {parsed.cash && <div>• نقداً (كاش): <span className="font-black">{Number(parsed.cash).toLocaleString()} ج.س</span></div>}
                                            {parsed.bank_transfer && <div>• تحويل بنكي: <span className="font-black">{Number(parsed.bank_transfer).toLocaleString()} ج.س</span></div>}
                                            {parsed.check && <div>• شيك: <span className="font-black">{Number(parsed.check).toLocaleString()} ج.س</span></div>}
                                        </div>
                                    );
                                } catch {
                                    return <div className="text-xs font-bold">• متعدد</div>;
                                }
                            })() : (
                                <div className="text-xs font-bold">• {methodLabel(printPayment.payment_method)}: {Number(printPayment.amount).toLocaleString()} ج.س</div>
                            )}
                        </div>

                        {/* Bankak Details block */}
                        {(printPayment.bankak_transaction_number || printPayment.bankak_transfer_date) && (
                            <div className="bg-accent-blue/5 p-4 rounded-xl border border-accent-blue/10 my-2 text-xs space-y-1">
                                <p className="text-accent-blue font-black mb-1">تفاصيل التحويل البنكي (بنكك):</p>
                                <div className="grid grid-cols-2 gap-4">
                                    {printPayment.bankak_transaction_number && (
                                        <div>رقم العملية (المرجعي): <span className="font-mono font-black text-slate-900">{printPayment.bankak_transaction_number}</span></div>
                                    )}
                                    {printPayment.bankak_transfer_date && (
                                        <div>تاريخ التحويلة: <span className="font-mono font-black text-slate-900">{printPayment.bankak_transfer_date}</span></div>
                                    )}
                                </div>
                            </div>
                        )}

                        <p>
                            وذلك عبارة عن: <span className="font-bold border-b border-dashed border-slate-800 px-4">{printPayment.notes || 'رسوم دراسية'}</span>
                        </p>
                    </div>

                    <div className="flex justify-between items-center text-xs pt-4 font-bold text-slate-500">
                        <div>اسم المستلم: {printPayment.created_by || 'المحاسب'}</div>
                        <div>توقيع المستلم: __________________</div>
                        <div>ختم المدرسة</div>
                    </div>
                </div>
            )}

            <style dangerouslySetInnerHTML={{ __html: `
                @media print {
                    body * { visibility: hidden; }
                    .print-receipt-container, .print-receipt-container * { visibility: visible; }
                    .print-receipt-container {
                        position: absolute;
                        left: 50%;
                        top: 40px;
                        transform: translateX(-50%);
                        width: 148mm;
                        border: 2px solid #000 !important;
                        border-radius: 8px;
                        padding: 24px !important;
                        display: block !important;
                        background: #fff !important;
                    }
                }
            `}} />
        </div>
    );
};

export default PaymentsIndex;
