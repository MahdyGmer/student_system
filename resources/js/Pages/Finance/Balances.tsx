import React, { useState } from 'react';
import { 
  Wallet, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle2, 
  Search,
  Users,
  ArrowUpRight,
  TrendingDown
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { useSettings } from '@/contexts/SettingsContext';

interface StudentBalance {
    student_id: number;
    student_name: string;
    admission_number: string;
    classroom_name: string;
    total_fees: number;
    total_paid: number;
    balance: number;
}

interface ClassroomItem {
    id: number;
    name: string;
    level_order: number;
}

const BalancesIndex = () => {
    const token = getToken();
    const { settings } = useSettings();
    const [debtorsOnly, setDebtorsOnly] = useState(true);
    const [classroomId, setClassroomId] = useState<number | undefined>(undefined);
    
    // PDF Export States
    const { data: balancesData, isLoading: isLoadingBalances } = useQuery<StudentBalance[]>({
        queryKey: ['balances', debtorsOnly, classroomId],
        queryFn: () => apiCall<StudentBalance[]>('cmd_get_balances', {
            token,
            classroom_id: classroomId,
        }),
    });

    const { data: classroomsData } = useQuery<ClassroomItem[]>({
        queryKey: ['balances-classrooms'],
        queryFn: () => apiCall<ClassroomItem[]>('cmd_get_classrooms', { token }),
    });

    const allBalances = balancesData || [];
    const classrooms = classroomsData || [];

    const students = debtorsOnly ? allBalances.filter(s => s.balance > 0) : allBalances;

    const totalExpected = allBalances.reduce((s, x) => s + x.total_fees, 0);
    const totalCollected = allBalances.reduce((s, x) => s + x.total_paid, 0);
    const totalRemaining = allBalances.reduce((s, x) => s + x.balance, 0);

    const stats = {
        total_expected: totalExpected,
        total_collected: totalCollected,
        total_remaining: totalRemaining,
        collection_rate: totalExpected > 0 ? (totalCollected / totalExpected) * 100 : 0
    };

    const toggleDebtors = () => {
        setDebtorsOnly(prev => !prev);
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            

            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 flex flex-col justify-between group hover:shadow-xl transition-all">
                    <div className="w-12 h-12 bg-teal-50 text-teal-500 rounded-2xl flex items-center justify-center group-hover:bg-teal-500 group-hover:text-white transition-all">
                        <CheckCircle2 size={18} />
                    </div>
                    <div className="mt-6">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي المبالغ المحصلة</p>
                        <h4 className="text-2xl font-display font-black text-teal-600 arabic-number">{stats.total_collected.toLocaleString()} <span className="text-xs opacity-40">ج.س</span></h4>
                    </div>
                </div>

                <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 flex flex-col justify-between group hover:shadow-xl transition-all">
                    <div className="w-12 h-12 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center group-hover:bg-rose-500 group-hover:text-white transition-all">
                        <AlertCircle size={18} />
                    </div>
                    <div className="mt-6">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي الديون المتبقية</p>
                        <h4 className="text-2xl font-display font-black text-rose-600 arabic-number">{stats.total_remaining.toLocaleString()} <span className="text-xs opacity-40">ج.س</span></h4>
                    </div>
                </div>

                <div className="bg-primary-navy p-8 rounded-[40px] shadow-2xl shadow-primary-navy/20 flex flex-col justify-between relative overflow-hidden">
                    <TrendingUp className="absolute -bottom-4 left-0 text-white/5 w-32 h-32" />
                    <div className="w-12 h-12 bg-white/10 text-white rounded-2xl flex items-center justify-center">
                        <Wallet size={18} />
                    </div>
                    <div className="mt-6 relative">
                        <p className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-1">نسبة التحصيل العامة</p>
                        <h4 className="text-3xl font-display font-black text-white arabic-number">{stats.collection_rate.toFixed(1)}%</h4>
                    </div>
                </div>
            </div>

            <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <button 
                        onClick={toggleDebtors}
                        className={`px-6 py-3 rounded-2xl font-black text-sm transition-all flex items-center gap-2 ${debtorsOnly ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                    >
                        <TrendingDown size={14} />
                        {debtorsOnly ? 'عرض جميع الطلاب' : 'عرض المديونيات فقط'}
                    </button>
                    <select 
                        className="bg-slate-50 border-none rounded-2xl px-5 py-3 text-sm font-bold text-slate-600 focus:ring-2 focus:ring-accent-blue/20 outline-none"
                        value={classroomId || ''}
                        onChange={e => { setClassroomId(e.target.value ? parseInt(e.target.value) : undefined); }}
                    >
                        <option value="">كل المستويات</option>
                        {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
            </div>

            <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right">
                        <thead>
                            <tr className="bg-slate-50/50 text-slate-400 text-[10px] uppercase tracking-widest font-black">
                                <th className="px-8 py-5">الطالب</th>
                                <th className="px-8 py-5">الصف</th>
                                <th className="px-8 py-5">إجمالي الرسوم</th>
                                <th className="px-8 py-5">المسدد</th>
                                <th className="px-8 py-5">المتبقي</th>
                                <th className="px-8 py-5 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {isLoadingBalances ? (
                                <tr>
                                    <td colSpan={6} className="px-8 py-20 text-center">
                                        <div className="loader-circle mx-auto" />
                                    </td>
                                </tr>
                            ) : students.map((student) => (
                                <tr key={student.student_id} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-8 py-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                                                <Users size={16} />
                                            </div>
                                            <div>
                                                <p className="font-bold text-primary-navy">{student.student_name}</p>
                                                <p className="text-[10px] font-black text-slate-400 uppercase">#{student.admission_number}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6">
                                        <span className="text-sm font-bold text-slate-500">{student.classroom_name}</span>
                                    </td>
                                    <td className="px-8 py-6">
                                        <span className="font-black text-primary-navy arabic-number">{student.total_fees.toLocaleString()}</span>
                                    </td>
                                    <td className="px-8 py-6 text-teal-600 font-bold arabic-number">
                                        {student.total_paid.toLocaleString()}
                                    </td>
                                    <td className="px-8 py-6">
                                        <span className={`font-black arabic-number ${student.balance > 0 ? 'text-rose-600' : 'text-slate-300'}`}>
                                            {student.balance.toLocaleString()}
                                        </span>
                                    </td>
                                    <td className="px-8 py-6 text-center">
                                        <div className="flex items-center justify-center gap-2">
                                            <Link 
                                                to={`/finance/collect?student_id=${student.student_id}`}
                                                className="p-3 bg-slate-50 text-slate-400 hover:text-accent-blue hover:bg-accent-blue/10 rounded-xl transition-all"
                                                title="تحصيل رسوم"
                                            >
                                                <Wallet size={14} />
                                            </Link>
                                            <Link 
                                                to={`/students/${student.student_id}`}
                                                className="p-3 bg-slate-50 text-slate-400 hover:text-primary-navy hover:bg-slate-100 rounded-xl transition-all"
                                                title="عرض الملف"
                                            >
                                                <ArrowUpRight size={14} />
                                            </Link>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {!isLoadingBalances && students.length === 0 && (
                    <div className="p-20 text-center space-y-4">
                        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
                            <Search size={28} />
                        </div>
                        <p className="text-slate-400 font-bold">لا يوجد نتائج تطابق بحثك حالياً.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BalancesIndex;
