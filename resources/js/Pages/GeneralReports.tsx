import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  FileText,
  Trophy,
  Calendar,
  Printer,
  Medal,
  BarChart3,
  Download,
  Users,
  Eye,
  X,
  CreditCard,
  TrendingDown,
  FileSpreadsheet,
  FileCode
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { useSettings } from '@/contexts/SettingsContext';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { stripOklchFromDocument } from '@/utils/pdfHelper';
import { exportToExcel, exportToWord } from '@/utils/exportHelpers';

interface StudentData {
    id: number;
    full_name: string;
    admission_number: string;
    classroom_name?: string;
    classroom?: string;
    gender: string;
    date_of_birth: string;
    is_active: boolean;
}

interface PaymentData {
    id: number;
    receipt_number: string;
    student_name: string;
    amount: number;
    payment_date: string;
    payment_method: string;
    notes?: string;
    created_by?: string;
    split_payments?: string | null;
    bankak_transaction_number?: string | null;
    bankak_transfer_date?: string | null;
}

interface BalanceData {
    student_id: number;
    student_name: string;
    admission_number: string;
    classroom_name: string;
    total_fees: number;
    total_paid: number;
    balance: number;
}

const GeneralReports = () => {
    const token = getToken();
    const { settings } = useSettings();
    
    // Tab State: 'students' | 'payments' | 'balances'
    const [activeTab, setActiveTab] = useState<'students' | 'payments' | 'balances'>('students');

    // Common Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedAcademicYear, setSelectedAcademicYear] = useState('');
    const [selectedClassroom, setSelectedClassroom] = useState('');
    
    // Date Range Filters for Payments
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    // Balances Filters
    const [debtorsOnly, setDebtorsOnly] = useState(false);

    // Modal & PDF Preview State
    const [pdfDownloading, setPdfDownloading] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    const pdfReportRef = useRef<HTMLDivElement>(null);

    // 1. Fetch classrooms
    const { data: classrooms = [] } = useQuery({
        queryKey: ['classrooms'],
        queryFn: () => apiCall<any[]>('cmd_get_classrooms', { token }),
    });

    // 2. Fetch academic years
    const { data: academicYears = [] } = useQuery({
        queryKey: ['academicYears'],
        queryFn: () => apiCall<any[]>('cmd_get_academic_years', { token }),
    });

    // Set default academic year
    useEffect(() => {
        if (academicYears.length > 0 && !selectedAcademicYear) {
            const active = academicYears.find((y: any) => y.is_active);
            if (active) {
                setSelectedAcademicYear(active.id.toString());
            } else {
                setSelectedAcademicYear(academicYears[0].id.toString());
            }
        }
    }, [academicYears, selectedAcademicYear]);

    // 3. Fetch Students data
    const { data: studentsData = [], isLoading: isLoadingStudents } = useQuery({
        queryKey: ['reportStudents', selectedAcademicYear, selectedClassroom],
        queryFn: () => apiCall<StudentData[]>('cmd_get_report_students', { 
            token, 
            academic_year_id: selectedAcademicYear ? Number(selectedAcademicYear) : null,
            classroom_id: selectedClassroom ? Number(selectedClassroom) : null 
        }),
        enabled: activeTab === 'students' && !!selectedAcademicYear,
    });

    // 4. Fetch Payments data
    const { data: paymentsData = [], isLoading: isLoadingPayments } = useQuery({
        queryKey: ['reportPayments', selectedClassroom, dateFrom, dateTo],
        queryFn: () => apiCall<PaymentData[]>('cmd_get_payments', { 
            token,
            classroom_id: selectedClassroom ? Number(selectedClassroom) : null,
            date_from: dateFrom || null,
            date_to: dateTo || null
        }),
        enabled: activeTab === 'payments',
    });

    // 5. Fetch Balances data
    const { data: balancesData = [], isLoading: isLoadingBalances } = useQuery({
        queryKey: ['reportBalances', selectedClassroom],
        queryFn: () => apiCall<BalanceData[]>('cmd_get_balances', { 
            token,
            classroom_id: selectedClassroom ? Number(selectedClassroom) : null 
        }),
        enabled: activeTab === 'balances',
    });

    // Filter Logic depending on Active Tab
    const getFilteredData = () => {
        const search = searchTerm.toLowerCase();
        if (activeTab === 'students') {
            return studentsData.filter(s => 
                (s.full_name || '').toLowerCase().includes(search) || 
                (s.admission_number || '').toLowerCase().includes(search)
            );
        } else if (activeTab === 'payments') {
            return paymentsData.filter(p => 
                (p.student_name || '').toLowerCase().includes(search) || 
                (p.receipt_number || '').toLowerCase().includes(search)
            );
        } else {
            let list = balancesData;
            if (debtorsOnly) {
                list = list.filter(b => b.balance > 0);
            }
            return list.filter(b => 
                (b.student_name || '').toLowerCase().includes(search) || 
                (b.admission_number || '').toLowerCase().includes(search)
            );
        }
    };

    const filteredList = getFilteredData();

    // Helper to label payment method
    const getMethodLabel = (payment: PaymentData) => {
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
        if (payment.payment_method === 'cash') return 'نقداً';
        if (payment.payment_method === 'bank_transfer') return 'تحويل بنكي';
        if (payment.payment_method === 'check') return 'شيك';
        return payment.payment_method;
    };

    // EXPORTS HANDLERS
    const getExportMetadata = () => {
        const yearName = academicYears.find((y: any) => y.id.toString() === selectedAcademicYear)?.name || '';
        const className = classrooms.find((c: any) => c.id.toString() === selectedClassroom)?.name || 'كل الصفوف';
        
        if (activeTab === 'students') {
            return {
                title: `كشف أسماء الطلاب التفصيلي - صف ${className} - عام ${yearName}`,
                fileName: `كشف_الطلاب_${className.replace(/\s+/g, '_')}_${yearName.replace(/\s+/g, '_')}`,
                headers: ['#', 'رقم القيد', 'اسم الطالب الكامل', 'الصف الدراسي', 'الجنس', 'تاريخ الميلاد', 'حالة النشاط'],
                rows: filteredList.map((s: any, idx) => [
                    idx + 1,
                    s.admission_number,
                    s.full_name,
                    s.classroom_name || s.classroom || 'غير محدد',
                    s.gender === 'female' ? 'أنثى' : 'ذكر',
                    s.date_of_birth,
                    s.is_active ? 'نشط' : 'غير نشط'
                ])
            };
        } else if (activeTab === 'payments') {
            return {
                title: `كشف المدفوعات والتسديدات التفصيلي - صف ${className}`,
                fileName: `كشف_المدفوعات_${className.replace(/\s+/g, '_')}`,
                headers: ['#', 'رقم السند', 'اسم الطالب', 'طريقة الدفع', 'رقم العملية (بنكك)', 'المبلغ', 'التاريخ', 'أضيف بواسطة'],
                rows: filteredList.map((p: any, idx) => [
                    idx + 1,
                    p.receipt_number,
                    p.student_name,
                    getMethodLabel(p),
                    p.bankak_transaction_number || '—',
                    p.amount.toLocaleString(),
                    p.payment_date,
                    p.created_by || 'المحاسب'
                ])
            };
        } else {
            return {
                title: `كشف متأخرات ومديونيات الطلاب - صف ${className}`,
                fileName: `كشف_المديونيات_${className.replace(/\s+/g, '_')}`,
                headers: ['#', 'رقم القيد', 'اسم الطالب', 'الصف الدراسي', 'الرسوم الكلية', 'إجمالي المسدد', 'المديونية المتبقية'],
                rows: filteredList.map((b: any, idx) => [
                    idx + 1,
                    b.admission_number,
                    b.student_name,
                    b.classroom_name || '—',
                    b.total_fees.toLocaleString(),
                    b.total_paid.toLocaleString(),
                    b.balance.toLocaleString()
                ])
            };
        }
    };

    const handleExportExcel = async () => {
        if (filteredList.length === 0) return;
        const { title, headers, rows, fileName } = getExportMetadata();
        await exportToExcel(title, headers, rows, fileName);
    };

    const handleExportWord = async () => {
        if (filteredList.length === 0) return;
        const { title, headers, rows, fileName } = getExportMetadata();
        await exportToWord(title, headers, rows, fileName);
    };

    const handleDownloadPdf = async () => {
        if (!pdfReportRef.current || pdfDownloading || filteredList.length === 0) return;
        setPdfDownloading(true);

        try {
            const element = pdfReportRef.current;
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                allowTaint: true,
                logging: false,
                backgroundColor: '#ffffff',
                onclone: (clonedDoc) => {
                    stripOklchFromDocument(clonedDoc);
                }
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.98);
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = 210;
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            const a4Height = 297;

            if (pdfHeight <= a4Height) {
                pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
            } else {
                let remainingHeight = canvas.height;
                let position = 0;
                const pageCanvasHeight = (canvas.width * a4Height) / pdfWidth;
                while (remainingHeight > 0) {
                    const pageCanvas = document.createElement('canvas');
                    pageCanvas.width = canvas.width;
                    pageCanvas.height = Math.min(pageCanvasHeight, remainingHeight);
                    const ctx = pageCanvas.getContext('2d')!;
                    ctx.drawImage(canvas, 0, position, canvas.width, pageCanvas.height, 0, 0, canvas.width, pageCanvas.height);
                    const pageImg = pageCanvas.toDataURL('image/jpeg', 0.98);
                    const pageH = (pageCanvas.height * pdfWidth) / canvas.width;
                    if (position > 0) pdf.addPage();
                    pdf.addImage(pageImg, 'JPEG', 0, 0, pdfWidth, pageH, undefined, 'FAST');
                    position += pageCanvasHeight;
                    remainingHeight -= pageCanvasHeight;
                }
            }
            
            const { fileName } = getExportMetadata();
            const pdfBuffer = pdf.output('arraybuffer');
            await apiCall('cmd_save_file', {
                token,
                default_name: `${fileName}.pdf`,
                extension: 'pdf',
                filter_name: 'PDF Files',
                contents: Array.from(new Uint8Array(pdfBuffer))
            });
        } catch (error: any) {
            console.error('Failed to generate PDF:', error);
            alert('حدث خطأ أثناء تحميل ملف الـ PDF: ' + (error?.message || String(error)));
        } finally {
            setPdfDownloading(false);
        }
    };

    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-left-4 duration-500">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">لوحة التقارير العامة</h2>
                    <p className="text-slate-500 font-medium">استخرج كشوفات ومستندات الطلاب والمالية بصيغ إكسل ووورد وبي دي إف</p>
                </div>
            </div>

            {/* Tabs Selector */}
            <div className="flex items-center gap-2 p-2 bg-white rounded-[24px] shadow-sm border border-slate-100 w-fit">
                <button 
                    onClick={() => { setActiveTab('students'); setSearchTerm(''); }}
                    className={`px-8 py-3 rounded-2xl font-black text-sm transition-all flex items-center gap-2 ${activeTab === 'students' ? 'bg-primary-navy text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
                >
                    <Users size={16} />
                    كشف الطلاب بالتفصيل
                </button>
                <button 
                    onClick={() => { setActiveTab('payments'); setSearchTerm(''); }}
                    className={`px-8 py-3 rounded-2xl font-black text-sm transition-all flex items-center gap-2 ${activeTab === 'payments' ? 'bg-primary-navy text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
                >
                    <CreditCard size={16} />
                    كشف المدفوعات بالتفصيل
                </button>
                <button 
                    onClick={() => { setActiveTab('balances'); setSearchTerm(''); }}
                    className={`px-8 py-3 rounded-2xl font-black text-sm transition-all flex items-center gap-2 ${activeTab === 'balances' ? 'bg-primary-navy text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
                >
                    <TrendingDown size={16} />
                    كشف المتأخرات والديون
                </button>
            </div>

            {/* Responsive Filter Container */}
            <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-6">
                
                {activeTab === 'students' && (
                    <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">العام الدراسي</label>
                        <select 
                            value={selectedAcademicYear}
                            onChange={(e) => setSelectedAcademicYear(e.target.value)}
                            className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all cursor-pointer"
                        >
                            <option value="">اختر العام الدراسي</option>
                            {academicYears.map((y: any) => <option key={y.id} value={y.id}>{y.name}</option>)}
                        </select>
                    </div>
                )}

                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">الصف الدراسي</label>
                    <select 
                        value={selectedClassroom}
                        onChange={(e) => setSelectedClassroom(e.target.value)}
                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all cursor-pointer"
                    >
                        <option value="">كل الصفوف الدراسية</option>
                        {classrooms.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>

                {activeTab === 'payments' && (
                    <>
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">من تاريخ</label>
                            <input 
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">إلى تاريخ</label>
                            <input 
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all"
                            />
                        </div>
                    </>
                )}

                {activeTab === 'balances' && (
                    <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">نوع الكشف</label>
                        <button
                            onClick={() => setDebtorsOnly(prev => !prev)}
                            className={`w-full font-bold px-5 py-4 rounded-2xl text-sm transition-all flex items-center justify-center gap-2 border-2 ${debtorsOnly ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-slate-50 border-transparent text-slate-500'}`}
                        >
                            <TrendingDown size={16} />
                            <span>{debtorsOnly ? 'المديونيات والمتأخرات فقط' : 'عرض جميع الطلاب'}</span>
                        </button>
                    </div>
                )}

                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">البحث السريع</label>
                    <div className="relative">
                        <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input 
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="ابحث بالاسم أو القيد..."
                            className="w-full bg-slate-50 border-none rounded-2xl pr-12 pl-4 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all"
                        />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                {/* Main Table Column */}
                <div className="lg:col-span-3 space-y-6">
                    <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
                        <div className="p-6 border-b border-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <h3 className="font-display font-black text-lg text-primary-navy flex items-center gap-2">
                                <FileText size={18} className="text-accent-blue" />
                                <span>
                                    {activeTab === 'students' && 'كشف أسماء الطلاب المفلتر'}
                                    {activeTab === 'payments' && 'تقرير حركة المدفوعات المفلتر'}
                                    {activeTab === 'balances' && 'كشف مديونيات ومتأخرات الطلاب'}
                                </span>
                            </h3>
                            {filteredList.length > 0 && (
                                <div className="flex items-center gap-1 flex-wrap">
                                    <button
                                        onClick={handleExportExcel}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[10px] transition-all flex items-center gap-1 shadow-sm"
                                        title="تصدير ملف إكسل"
                                    >
                                        <FileSpreadsheet size={12} />
                                        <span>Excel</span>
                                    </button>
                                    <button
                                        onClick={handleExportWord}
                                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[10px] transition-all flex items-center gap-1 shadow-sm"
                                        title="تصدير ملف وورد"
                                    >
                                        <FileCode size={12} />
                                        <span>Word</span>
                                    </button>
                                    <button
                                        onClick={() => setShowPreview(true)}
                                        className="bg-primary-navy hover:bg-primary-navy/90 text-white font-bold px-2.5 py-1.5 rounded-lg text-[10px] transition-all flex items-center gap-1 shadow-sm"
                                        title="عرض ومعاينة ملف PDF"
                                    >
                                        <Eye size={12} />
                                        <span>معاينة PDF</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Loading States & Tables */}
                        {(isLoadingStudents || isLoadingPayments || isLoadingBalances) ? (
                            <div className="p-20 text-center"><div className="loader-circle mx-auto" /></div>
                        ) : filteredList.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-right" dir="rtl">
                                    {activeTab === 'students' && (
                                        <>
                                            <thead>
                                                <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest font-black border-b border-slate-100">
                                                    <th className="px-4 py-3">رقم القيد</th>
                                                    <th className="px-4 py-3">الاسم الكامل</th>
                                                    <th className="px-4 py-3">الصف</th>
                                                    <th className="px-4 py-3 text-center">الجنس</th>
                                                    <th className="px-4 py-3 text-center">تاريخ الميلاد</th>
                                                    <th className="px-4 py-3 text-center">الحالة</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {filteredList.map((student: any) => (
                                                    <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                                                        <td className="px-4 py-3.5 font-mono text-xs text-slate-500 font-bold">{student.admission_number}</td>
                                                        <td className="px-4 py-3.5 font-black text-xs md:text-sm text-primary-navy">{student.full_name}</td>
                                                        <td className="px-4 py-3.5 font-bold text-xs text-slate-500">{student.classroom_name || student.classroom || 'غير محدد'}</td>
                                                        <td className="px-4 py-3.5 text-center font-bold text-xs text-slate-400">{student.gender === 'female' ? 'أنثى' : 'ذكر'}</td>
                                                        <td className="px-4 py-3.5 text-center font-mono text-xs text-slate-500">{student.date_of_birth}</td>
                                                        <td className="px-4 py-3.5 text-center">
                                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${student.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
                                                                {student.is_active ? 'نشط' : 'غير نشط'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </>
                                    )}

                                    {activeTab === 'payments' && (
                                        <>
                                            <thead>
                                                <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest font-black border-b border-slate-100">
                                                    <th className="px-4 py-3">رقم السند</th>
                                                    <th className="px-4 py-3">اسم الطالب</th>
                                                    <th className="px-4 py-3">طريقة الدفع</th>
                                                    <th className="px-4 py-3 text-center">رقم العملية (بنكك)</th>
                                                    <th className="px-4 py-3 text-center">المبلغ</th>
                                                    <th className="px-4 py-3 text-center">التاريخ</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {filteredList.map((payment: any) => (
                                                    <tr key={payment.id} className="hover:bg-slate-50/50 transition-colors group">
                                                        <td className="px-4 py-3.5 font-mono text-xs text-slate-500 font-bold">{payment.receipt_number}</td>
                                                        <td className="px-4 py-3.5 font-black text-xs md:text-sm text-primary-navy">{payment.student_name}</td>
                                                        <td className="px-4 py-3.5 font-bold text-slate-500 text-[11px]">{getMethodLabel(payment)}</td>
                                                        <td className="px-4 py-3.5 text-center font-mono text-xs text-slate-600">{payment.bankak_transaction_number || '—'}</td>
                                                        <td className="px-4 py-3.5 text-center font-black text-xs md:text-sm text-primary-navy arabic-number">
                                                            {Number(payment.amount).toLocaleString()} ج.س
                                                        </td>
                                                        <td className="px-4 py-3.5 text-center font-mono text-xs text-slate-400">{payment.payment_date}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </>
                                    )}

                                    {activeTab === 'balances' && (
                                        <>
                                            <thead>
                                                <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest font-black border-b border-slate-100">
                                                    <th className="px-4 py-3">رقم القيد</th>
                                                    <th className="px-4 py-3">اسم الطالب</th>
                                                    <th className="px-4 py-3">الصف</th>
                                                    <th className="px-4 py-3 text-center">الرسوم الكلية</th>
                                                    <th className="px-4 py-3 text-center">المسدد</th>
                                                    <th className="px-4 py-3 text-center text-rose-600">المتبقي (المديونية)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {filteredList.map((balance: any) => (
                                                    <tr key={balance.student_id} className="hover:bg-slate-50/50 transition-colors group">
                                                        <td className="px-4 py-3.5 font-mono text-xs text-slate-500 font-bold">{balance.admission_number}</td>
                                                        <td className="px-4 py-3.5 font-black text-xs md:text-sm text-primary-navy">{balance.student_name}</td>
                                                        <td className="px-4 py-3.5 font-bold text-xs text-slate-500">{balance.classroom_name}</td>
                                                        <td className="px-4 py-3.5 text-center font-bold text-xs text-slate-600 arabic-number">{Number(balance.total_fees).toLocaleString()} ج.س</td>
                                                        <td className="px-4 py-3.5 text-center font-bold text-xs text-emerald-600 arabic-number">{Number(balance.total_paid).toLocaleString()} ج.س</td>
                                                        <td className="px-4 py-3.5 text-center font-black text-xs md:text-sm text-rose-600 arabic-number">{Number(balance.balance).toLocaleString()} ج.س</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </>
                                    )}
                                </table>
                            </div>
                        ) : (
                            <div className="p-20 text-center text-slate-400 font-bold">لا يوجد بيانات تطابق الفلترة المحددة</div>
                        )}
                    </div>
                </div>

                {/* Sidebar Column */}
                <div className="lg:col-span-1 space-y-8">
                    <Link 
                        to="/reports/ranking"
                        className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 hover:border-accent-blue/20 hover:shadow-xl hover:shadow-accent-blue/5 transition-all group flex flex-col items-center text-center block"
                    >
                        <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-3xl flex items-center justify-center mb-6 group-hover:bg-amber-500 group-hover:text-white transition-all shadow-inner">
                            <Trophy size={24} />
                        </div>
                        <h3 className="text-lg font-black text-primary-navy mb-2">أوائل الطلبة والترتيب</h3>
                        <p className="text-slate-400 font-bold text-xs leading-relaxed">عرض قائمة المتفوقين وترتيب الطلاب للفصل الدراسي المختار.</p>
                    </Link>

                    <div className="bg-primary-navy p-8 rounded-[40px] shadow-2xl text-white relative overflow-hidden">
                        <div className="absolute top-0 start-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />
                        <h4 className="font-display font-black text-base mb-4 relative z-10">إحصائيات الكشف المفلتر</h4>
                        <div className="space-y-4 relative z-10 text-sm">
                            <div className="flex justify-between items-center py-2 border-b border-white/10">
                                <span className="text-white/60">إجمالي الصفوف/السجلات:</span>
                                <span className="font-black text-accent-blue text-base">{filteredList.length}</span>
                            </div>
                            {activeTab === 'students' && (
                                <>
                                    <div className="flex justify-between items-center py-2 border-b border-white/10">
                                        <span className="text-white/60">ذكور:</span>
                                        <span className="font-bold">{filteredList.filter((s: any) => s.gender === 'male').length}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2">
                                        <span className="text-white/60">إناث:</span>
                                        <span className="font-bold">{filteredList.filter((s: any) => s.gender === 'female').length}</span>
                                    </div>
                                </>
                            )}
                            {activeTab === 'payments' && (
                                <>
                                    <div className="flex justify-between items-center py-2">
                                        <span className="text-white/60">إجمالي المدفوعات:</span>
                                        <span className="font-black text-emerald-400 text-base">
                                            {filteredList.reduce((sum, p: any) => sum + Number(p.amount), 0).toLocaleString()} ج.س
                                        </span>
                                    </div>
                                </>
                            )}
                            {activeTab === 'balances' && (
                                <>
                                    <div className="flex justify-between items-center py-2 border-b border-white/10">
                                        <span className="text-white/60">إجمالي المحصل:</span>
                                        <span className="font-bold text-emerald-400">{filteredList.reduce((sum, b: any) => sum + Number(b.total_paid), 0).toLocaleString()} ج.س</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2">
                                        <span className="text-white/60">إجمالي المتأخرات:</span>
                                        <span className="font-black text-rose-400">{filteredList.reduce((sum, b: any) => sum + Number(b.balance), 0).toLocaleString()} ج.س</span>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* PDF Preview Modal */}
            {showPreview && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowPreview(false)}>
                    <div className="bg-white rounded-3xl shadow-2xl w-[95vw] max-w-[900px] h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-6 border-b border-slate-100">
                            <h3 className="text-lg font-black text-primary-navy flex items-center gap-2">
                                <FileText size={20} />
                                معاينة الكشف الرسمي
                            </h3>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handleDownloadPdf}
                                    disabled={pdfDownloading}
                                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all disabled:opacity-50"
                                >
                                    <Download size={16} />
                                    <span>{pdfDownloading ? 'جاري التحميل...' : 'تحميل PDF'}</span>
                                </button>
                                <button onClick={() => setShowPreview(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                                    <X size={20} className="text-slate-500" />
                                </button>
                            </div>
                        </div>
                        {/* Modal Body - Scrollable Preview */}
                        <div className="flex-1 overflow-auto p-6 bg-slate-50" dir="rtl">
                            <div ref={pdfReportRef} style={{ width: '800px', maxWidth: '100%', margin: '0 auto', backgroundColor: '#ffffff', padding: '48px', fontFamily: 'Tajawal, Arial, sans-serif', color: '#1e293b', direction: 'rtl', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                                
                                {/* School Header Details */}
                                <div style={{ borderBottom: '4px solid #1e3a8a', paddingBottom: '24px', marginBottom: '32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                                    {settings.school_logo && (
                                        <img src={settings.school_logo} alt="Logo" style={{ width: '80px', height: '80px', objectFit: 'contain' }} />
                                    )}
                                    <div style={{ flex: 1, textAlign: 'right', paddingRight: settings.school_logo ? '16px' : '0' }}>
                                        <h1 style={{ fontSize: '26px', fontWeight: 900, color: '#1e3a8a', fontFamily: 'Tajawal, Arial, sans-serif', margin: 0 }}>
                                            {settings.school_name || 'مؤسسة بشائر الخير التعليمية الخاصة'}
                                        </h1>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '10px', fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>
                                            {settings.school_address && <div>📍 {settings.school_address}</div>}
                                            {settings.school_phone && <div>📞 {settings.school_phone}</div>}
                                            {settings.school_email && <div>✉️ {settings.school_email}</div>}
                                            {settings.school_website && <div>🌐 {settings.school_website}</div>}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'left' }}>
                                        <h3 style={{ fontSize: '18px', fontWeight: 900, color: '#0284C7', margin: 0 }}>
                                            {activeTab === 'students' && 'كشف أسماء الطلاب التفصيلي'}
                                            {activeTab === 'payments' && 'تقرير كشف المدفوعات المالي'}
                                            {activeTab === 'balances' && 'كشف مديونيات ومتأخرات الطلاب'}
                                        </h3>
                                        <span style={{ fontSize: '10px', padding: '2px 8px', backgroundColor: '#f1f5f9', color: '#475569', borderRadius: '4px', display: 'inline-block', marginTop: '6px', fontWeight: 'bold' }}>كشف رسمي صادق</span>
                                    </div>
                                </div>
                                    
                                {/* Report Context Info */}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px', marginTop: '24px', padding: '16px', backgroundColor: '#f8fafc', borderRadius: '16px', border: '1px solid #e2e8f0', fontSize: '13px', fontWeight: 700, color: '#475569' }}>
                                    {activeTab === 'students' && (
                                        <div>
                                            <span style={{ color: '#94a3b8' }}>العام الدراسي: </span>
                                            <span>{academicYears.find((y: any) => y.id.toString() === selectedAcademicYear)?.name || 'غير محدد'}</span>
                                        </div>
                                    )}
                                    <div>
                                        <span style={{ color: '#94a3b8' }}>الصف الدراسي: </span>
                                        <span>{classrooms.find((c: any) => c.id.toString() === selectedClassroom)?.name || 'كل الصفوف'}</span>
                                    </div>
                                    <div>
                                        <span style={{ color: '#94a3b8' }}>عدد السجلات الكلي: </span>
                                        <span>{filteredList.length} سجل</span>
                                    </div>
                                </div>

                                {/* Dynamic Table Rendering in PDF */}
                                <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #cbd5e1', marginTop: '24px' }}>
                                    {activeTab === 'students' && (
                                        <>
                                            <thead>
                                                <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', fontSize: '13px', fontWeight: 900 }}>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>#</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>رقم القيد</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>اسم الطالب الكامل</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>الصف</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'center' }}>الجنس</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'center' }}>تاريخ الميلاد</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredList.map((student: any, idx: number) => (
                                                    <tr key={student.id} style={{ fontSize: '12px' }}>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', color: '#64748b', fontWeight: 700 }}>{idx + 1}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', fontFamily: 'monospace', color: '#475569', fontWeight: 600 }}>{student.admission_number}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', fontWeight: 700, color: '#1e293b' }}>{student.full_name}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', fontWeight: 600, color: '#475569' }}>{student.classroom_name || student.classroom || 'غير محدد'}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', textAlign: 'center', color: '#475569', fontWeight: 600 }}>{student.gender === 'female' ? 'أنثى' : 'ذكر'}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', textAlign: 'center', fontFamily: 'monospace', color: '#475569' }}>{student.date_of_birth}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </>
                                    )}

                                    {activeTab === 'payments' && (
                                        <>
                                            <thead>
                                                <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', fontSize: '13px', fontWeight: 900 }}>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>#</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>رقم السند</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>اسم الطالب</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>طريقة الدفع</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'center' }}>رقم العملية</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'center' }}>المبلغ</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'center' }}>التاريخ</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredList.map((payment: any, idx: number) => (
                                                    <tr key={payment.id} style={{ fontSize: '12px' }}>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', color: '#64748b', fontWeight: 700 }}>{idx + 1}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', fontFamily: 'monospace', color: '#475569', fontWeight: 600 }}>{payment.receipt_number}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', fontWeight: 700, color: '#1e293b' }}>{payment.student_name}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', fontWeight: 600, color: '#475569' }}>{getMethodLabel(payment)}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', textAlign: 'center', fontFamily: 'monospace', color: '#475569' }}>{payment.bankak_transaction_number || '—'}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', textAlign: 'center', fontWeight: 700, color: '#1e293b' }}>{Number(payment.amount).toLocaleString()} ج.س</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', textAlign: 'center', fontFamily: 'monospace', color: '#64748b' }}>{payment.payment_date}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </>
                                    )}

                                    {activeTab === 'balances' && (
                                        <>
                                            <thead>
                                                <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', fontSize: '13px', fontWeight: 900 }}>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>#</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>رقم القيد</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'right' }}>اسم الطالب</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'center' }}>الرسوم الكلية</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'center' }}>المسدد</th>
                                                    <th style={{ border: '1px solid #cbd5e1', padding: '10px 14px', textAlign: 'center' }}>المديونية</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredList.map((balance: any, idx: number) => (
                                                    <tr key={balance.student_id} style={{ fontSize: '12px' }}>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', color: '#64748b', fontWeight: 700 }}>{idx + 1}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', fontFamily: 'monospace', color: '#475569', fontWeight: 600 }}>{balance.admission_number}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', fontWeight: 700, color: '#1e293b' }}>{balance.student_name}</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', textAlign: 'center', color: '#475569' }}>{Number(balance.total_fees).toLocaleString()} ج.س</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', textAlign: 'center', color: '#10b981', fontWeight: 600 }}>{Number(balance.total_paid).toLocaleString()} ج.س</td>
                                                        <td style={{ border: '1px solid #cbd5e1', padding: '8px 14px', textAlign: 'center', color: '#ef4444', fontWeight: 700 }}>{Number(balance.balance).toLocaleString()} ج.س</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </>
                                    )}
                                </table>

                                {/* PDF Summary Block */}
                                <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '16px', fontSize: '13px', fontWeight: 'bold' }}>
                                    {activeTab === 'payments' && (
                                        <div style={{ padding: '12px 24px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', color: '#065f46' }}>
                                            إجمالي الدفعات: {filteredList.reduce((sum, p: any) => sum + Number(p.amount), 0).toLocaleString()} ج.س
                                        </div>
                                    )}
                                    {activeTab === 'balances' && (
                                        <>
                                            <div style={{ padding: '12px 24px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', color: '#065f46' }}>
                                                إجمالي المحصل: {filteredList.reduce((sum, b: any) => sum + Number(b.total_paid), 0).toLocaleString()} ج.س
                                            </div>
                                            <div style={{ padding: '12px 24px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#991b1b' }}>
                                                إجمالي المتأخرات: {filteredList.reduce((sum, b: any) => sum + Number(b.balance), 0).toLocaleString()} ج.س
                                            </div>
                                        </>
                                    )}
                                </div>

                                {/* Footer Signatures */}
                                <div style={{ marginTop: '64px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px', fontWeight: 700, color: '#94a3b8', borderTop: '1px solid #f1f5f9', paddingTop: '24px' }}>
                                    <div>تاريخ استخراج التقرير: {new Date().toLocaleDateString('ar-SD')}</div>
                                    <div>توقيع وختم الإدارة: _______________________</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GeneralReports;
