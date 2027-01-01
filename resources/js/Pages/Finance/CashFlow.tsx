import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { 
  Banknote, 
  Plus, 
  Trash2, 
  Search, 
  Printer, 
  Calendar, 
  TrendingUp, 
  TrendingDown, 
  Tag, 
  DollarSign,
  Edit2,
  X,
  Save,
  RotateCcw,
  Building2,
  Filter,
  Layers
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';

interface Withdrawal {
  id: number;
  title: string;
  amount: number;
  withdrawal_date: string;
  category: string;
  notes?: string;
  created_by?: string;
  created_at?: string;
}

interface CashFlowStats {
  total_cash_payments: number;
  total_bankak_payments: number;
  total_all_payments: number;
  total_withdrawals: number;
  net_balance: number;
}

const CATEGORIES = [
  { value: 'salaries', label: 'مرتبات وأجور' },
  { value: 'maintenance', label: 'صيانة وترميم' },
  { value: 'rent', label: 'إيجارات' },
  { value: 'services', label: 'كهرباء ومياه وخدمات' },
  { value: 'administrative', label: 'مصاريف مكتبية وإدارية' },
  { value: 'supplies', label: 'أدوات ومستلزمات دراسية' },
  { value: 'other', label: 'مصاريف أخرى' }
];

const DAYS_OF_WEEK = [
  { value: '6', label: 'السبت' },
  { value: '0', label: 'الأحد' },
  { value: '1', label: 'الإثنين' },
  { value: '2', label: 'الثلاثاء' },
  { value: '3', label: 'الأربعاء' },
  { value: '4', label: 'الخميس' },
  { value: '5', label: 'الجمعة' },
];

export default function CashFlow() {
  const token = getToken();
  const { user } = useAuth();
  const { settings } = useSettings();
  const queryClient = useQueryClient();

  // Filter States
  const [searchTitle, setSearchTitle] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterDayOfWeek, setFilterDayOfWeek] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  // Add Form States
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [withdrawalDate, setWithdrawalDate] = useState(new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState('other');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Edit/Refund Modal States
  const [editingWithdrawal, setEditingWithdrawal] = useState<Withdrawal | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState('other');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState('');

  // Queries
  const { data: statsData } = useQuery<CashFlowStats>({
    queryKey: ['cashflow-stats'],
    queryFn: () => apiCall<CashFlowStats>('cmd_get_cashflow_stats', { token }),
  });

  const { data: withdrawalsData = [], isLoading: isLoadingWithdrawals } = useQuery<Withdrawal[]>({
    queryKey: ['withdrawals', searchTitle],
    queryFn: () => apiCall<Withdrawal[]>('cmd_get_withdrawals', { token, search: searchTitle || undefined }),
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: any) => apiCall('cmd_create_withdrawal', { token, ...data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashflow-stats'] });
      queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
      setTitle('');
      setAmount('');
      setCategory('other');
      setNotes('');
      setFormError('');
    },
    onError: (err: any) => {
      setFormError(err.message || 'حدث خطأ أثناء إضافة السحب');
    }
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => apiCall('cmd_update_withdrawal', { token, ...data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashflow-stats'] });
      queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
      setEditingWithdrawal(null);
      setEditError('');
    },
    onError: (err: any) => {
      setEditError(err.message || 'حدث خطأ أثناء التعديل');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiCall('cmd_delete_withdrawal', { token, id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashflow-stats'] });
      queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim()) {
      setFormError('الرجاء إدخال الوصف أو العنوان');
      return;
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('الرجاء إدخال قيمة مالية صالحة أكبر من الصفر');
      return;
    }
    createMutation.mutate({
      title,
      amount: parsedAmount,
      withdrawal_date: withdrawalDate,
      category,
      notes: notes || undefined
    });
  };

  const startEdit = (w: Withdrawal) => {
    setEditingWithdrawal(w);
    setEditTitle(w.title);
    setEditAmount(w.amount.toString());
    setEditDate(w.withdrawal_date);
    setEditCategory(w.category || 'other');
    setEditNotes(w.notes || '');
    setEditError('');
  };

  const handleUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWithdrawal) return;
    setEditError('');
    const parsedAmount = parseFloat(editAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setEditError('الرجاء إدخال قيمة صالحة');
      return;
    }
    updateMutation.mutate({
      id: editingWithdrawal.id,
      title: editTitle,
      amount: parsedAmount,
      withdrawal_date: editDate,
      category: editCategory,
      notes: editNotes
    });
  };

  const handleDelete = (id: number) => {
    if (window.confirm('هل أنت متأكد من رغبتك في حذف عملية السحب هذه نهائياً؟')) {
      deleteMutation.mutate(id);
    }
  };

  const handlePrintReport = () => {
    window.print();
  };

  const getCategoryLabel = (catVal: string) => {
    return CATEGORIES.find(c => c.value === catVal)?.label || catVal;
  };

  // Advanced Filter logic
  const filteredWithdrawals = withdrawalsData.filter(w => {
    if (filterDate && w.withdrawal_date !== filterDate) return false;
    if (filterCategory && w.category !== filterCategory) return false;
    if (filterDayOfWeek !== '') {
      const dayNum = new Date(w.withdrawal_date).getDay().toString();
      if (dayNum !== filterDayOfWeek) return false;
    }
    if (searchTitle) {
      const matchTitle = w.title.toLowerCase().includes(searchTitle.toLowerCase());
      const matchNotes = w.notes?.toLowerCase().includes(searchTitle.toLowerCase());
      if (!matchTitle && !matchNotes) return false;
    }
    return true;
  });

  const stats = statsData || { 
    total_cash_payments: 0, 
    total_bankak_payments: 0, 
    total_all_payments: 0, 
    total_withdrawals: 0, 
    net_balance: 0 
  };

  const chartData = [
    {
      name: 'التدفقات النقدية والتحويلات',
      كاش: stats.total_cash_payments,
      بنكك: stats.total_bankak_payments,
      المسحوبات: stats.total_withdrawals,
    }
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 no-print">
        <div>
          <h2 className="text-3xl font-display font-black text-primary-navy">حركة الخزينة والمسحوبات</h2>
          <p className="text-sm font-bold text-slate-400 mt-1">متابعة تفصيلية لمتحصلات (كاش / بنكك) وإدارة المسحوبات وتعديل المبالغ</p>
        </div>
        <button 
          onClick={handlePrintReport}
          className="bg-primary-navy hover:bg-slate-800 text-white font-black px-6 py-3 rounded-2xl transition-all shadow-lg flex items-center gap-2 text-sm"
        >
          <Printer size={16} />
          طباعة كشف حركة الخزينة
        </button>
      </div>

      {/* DETAILED RECEIPTS & CASHFLOW KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 no-print">
        {/* Card 1: Cash Receipts */}
        <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-col justify-between group hover:shadow-lg transition-all">
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center font-black">
              <TrendingUp size={20} />
            </div>
            <span className="text-[10px] bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full font-black">كاش (نقدي)</span>
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold mb-1">المتحصلات النقدية بالخزينة</p>
            <h3 className="text-2xl font-display font-black text-emerald-600 arabic-number">
              {stats.total_cash_payments.toLocaleString()} <span className="text-xs font-bold text-slate-400">ج.س</span>
            </h3>
          </div>
        </div>

        {/* Card 2: Bankak Receipts */}
        <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-col justify-between group hover:shadow-lg transition-all">
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center font-black">
              <Building2 size={20} />
            </div>
            <span className="text-[10px] bg-blue-50 text-blue-700 px-3 py-1 rounded-full font-black">تطبيق بنكك</span>
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold mb-1">متحصلات التحويلات (بنكك)</p>
            <h3 className="text-2xl font-display font-black text-blue-600 arabic-number">
              {stats.total_bankak_payments.toLocaleString()} <span className="text-xs font-bold text-slate-400">ج.س</span>
            </h3>
          </div>
        </div>

        {/* Card 3: Total Withdrawals */}
        <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-col justify-between group hover:shadow-lg transition-all">
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center font-black">
              <TrendingDown size={20} />
            </div>
            <span className="text-[10px] bg-rose-50 text-rose-700 px-3 py-1 rounded-full font-black">المسحوبات</span>
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold mb-1">إجمالي المنصرفات والمسحوبات</p>
            <h3 className="text-2xl font-display font-black text-rose-600 arabic-number">
              -{stats.total_withdrawals.toLocaleString()} <span className="text-xs font-bold text-slate-400">ج.س</span>
            </h3>
          </div>
        </div>

        {/* Card 4: Net Treasury Cash Balance */}
        <div className="bg-primary-navy p-6 rounded-[32px] shadow-xl shadow-primary-navy/20 flex flex-col justify-between text-white relative overflow-hidden">
          <div className="flex items-center justify-between mb-3 relative z-10">
            <div className="w-11 h-11 bg-white/10 text-white rounded-2xl flex items-center justify-center">
              <Banknote size={20} />
            </div>
            <span className="text-[10px] bg-white/10 text-white/90 px-3 py-1 rounded-full font-black">صافي الكاش النقدي</span>
          </div>
          <div className="relative z-10">
            <p className="text-white/60 text-xs font-bold mb-1">صافي الرصيد بفيزياء الخزينة</p>
            <h3 className="text-2xl font-display font-black arabic-number text-emerald-400">
              {stats.net_balance.toLocaleString()} <span className="text-xs font-normal text-white/60">ج.س</span>
            </h3>
          </div>
        </div>
      </div>

      {/* MAIN DASHBOARD CONTENT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 no-print">
        {/* Form Column */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm space-y-6">
            <div>
              <h3 className="font-display font-bold text-lg text-primary-navy">تسجيل مسحوبات جديدة</h3>
              <p className="text-xs text-slate-400 font-bold mt-1">قم بتوثيق أي سحوبات مالية أو بنود مصروفات</p>
            </div>

            {formError && (
              <div className="p-4 bg-rose-50 text-rose-700 rounded-2xl text-xs font-bold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">وصف السحب / البند</label>
                <input 
                  type="text" 
                  value={title} 
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-accent-blue rounded-2xl px-5 py-3.5 font-bold text-slate-700 outline-none transition-all text-sm"
                  placeholder="مثال: فاتورة صيانة معامل الحاسوب"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">المبلغ (ج.س)</label>
                  <input 
                    type="number" 
                    value={amount} 
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-accent-blue rounded-2xl px-5 py-3.5 font-bold text-slate-700 outline-none transition-all text-sm arabic-number"
                    placeholder="50000"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">التاريخ</label>
                  <input 
                    type="date" 
                    value={withdrawalDate} 
                    onChange={(e) => setWithdrawalDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-accent-blue rounded-2xl px-5 py-3.5 font-bold text-slate-700 outline-none transition-all text-sm"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">تصنيف المصروف</label>
                <select 
                  value={category} 
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-accent-blue rounded-2xl px-5 py-3.5 font-bold text-slate-700 outline-none transition-all text-sm cursor-pointer"
                >
                  {CATEGORIES.map(c => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">ملاحظات إضافية</label>
                <textarea 
                  value={notes} 
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-accent-blue rounded-2xl px-5 py-3.5 font-bold text-slate-700 outline-none transition-all text-sm h-24 resize-none"
                  placeholder="أي تفاصيل حول السحب..."
                />
              </div>

              <button 
                type="submit" 
                disabled={createMutation.isPending}
                className="w-full bg-primary-navy hover:bg-slate-800 text-white font-black py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Plus size={18} />
                <span>{createMutation.isPending ? 'جاري الحفظ...' : 'تسجيل عملية سحب'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Withdrawals Logs Table & Advanced Search Filters */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-display font-bold text-lg text-primary-navy">سجل المسحوبات وتعديل المبالغ المرتجعة</h3>
                <p className="text-xs text-slate-400 font-bold mt-1">إمكانية تصفية المسحوبات وتعديل المبالغ أو تسجيل مبلغ مرتجع</p>
              </div>
              <span className="text-xs font-bold text-slate-400 bg-slate-100 px-3 py-1.5 rounded-xl">
                {filteredWithdrawals.length} سحوبات مسجلة
              </span>
            </div>

            {/* ADVANCED FILTERING CONTROLS */}
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Search by Title/Notes */}
              <div className="space-y-1">
                <label className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                  <Search size={12} /> بحث باسم السحب
                </label>
                <input 
                  type="text"
                  value={searchTitle}
                  onChange={(e) => setSearchTitle(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:border-accent-blue rounded-xl px-3.5 py-2 font-bold text-slate-700 outline-none transition-all text-xs"
                  placeholder="اسم أو وصف السحب..."
                />
              </div>

              {/* Filter by Day of Week */}
              <div className="space-y-1">
                <label className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                  <Calendar size={12} /> تصفية بيوم الأسبوع
                </label>
                <select 
                  value={filterDayOfWeek}
                  onChange={(e) => setFilterDayOfWeek(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:border-accent-blue rounded-xl px-3 py-2 font-bold text-slate-700 outline-none transition-all text-xs cursor-pointer"
                >
                  <option value="">جميع أيام الأسبوع</option>
                  {DAYS_OF_WEEK.map(d => (
                    <option key={d.value} value={d.value}>يوم {d.label}</option>
                  ))}
                </select>
              </div>

              {/* Filter by Date */}
              <div className="space-y-1">
                <label className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                  <Calendar size={12} /> التاريخ المحدد
                </label>
                <input 
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:border-accent-blue rounded-xl px-3.5 py-2 font-bold text-slate-700 outline-none transition-all text-xs"
                />
              </div>

              {/* Filter by Category */}
              <div className="space-y-1">
                <label className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                  <Filter size={12} /> تصفية بالتصنيف
                </label>
                <div className="flex gap-2">
                  <select 
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:border-accent-blue rounded-xl px-3 py-2 font-bold text-slate-700 outline-none transition-all text-xs cursor-pointer"
                  >
                    <option value="">جميع التصنيفات</option>
                    {CATEGORIES.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                  {(searchTitle || filterDate || filterDayOfWeek || filterCategory) && (
                    <button 
                      onClick={() => { setSearchTitle(''); setFilterDate(''); setFilterDayOfWeek(''); setFilterCategory(''); }}
                      className="p-2 bg-slate-200 text-slate-600 rounded-xl hover:bg-slate-300 text-xs font-bold shrink-0"
                      title="مسح الفلاتر"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Table Container */}
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 text-xs font-black">
                    <th className="py-4 px-4">البند والوصف</th>
                    <th className="py-4 px-4">التصنيف</th>
                    <th className="py-4 px-4 text-center">التاريخ</th>
                    <th className="py-4 px-4 text-left">مبلغ السحب</th>
                    <th className="py-4 px-4 text-center">الإجراءات والتحكم</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoadingWithdrawals ? (
                    <tr>
                      <td colSpan={5} className="text-center py-10">
                        <div className="inline-block animate-spin w-6 h-6 border-2 border-primary-navy border-t-transparent rounded-full" />
                      </td>
                    </tr>
                  ) : filteredWithdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-12 text-slate-400 font-bold text-sm">
                        لا توجد مسحوبات مطابقة للبحث المسجل.
                      </td>
                    </tr>
                  ) : (
                    filteredWithdrawals.map((w) => (
                      <tr key={w.id} className="border-b border-slate-50 text-slate-700 hover:bg-slate-50/50 transition-colors text-xs font-bold">
                        <td className="py-4 px-4">
                          <div>
                            <p className="text-slate-800 font-black">{w.title}</p>
                            {w.notes && <p className="text-[10px] text-slate-400 font-normal mt-1">{w.notes}</p>}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-slate-500">
                          <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 px-2.5 py-1 rounded-lg text-[10px] font-black">
                            <Tag size={10} />
                            {getCategoryLabel(w.category)}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-slate-500 text-center arabic-number">
                          {w.withdrawal_date}
                        </td>
                        <td className="py-4 px-4 text-rose-600 font-black text-left arabic-number">
                          -{w.amount.toLocaleString()} ج.س
                        </td>
                        <td className="py-4 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {/* Button to Edit / Modify Refunded Amount */}
                            <button
                              onClick={() => startEdit(w)}
                              className="p-2 bg-slate-100 text-slate-600 hover:bg-amber-100 hover:text-amber-700 rounded-xl transition-all font-black flex items-center gap-1 text-[11px]"
                              title="تعديل المبلغ / تسجيل مبلغ مرتجع"
                            >
                              <Edit2 size={13} />
                              <span>تعديل/إرجاع</span>
                            </button>
                            <button 
                              onClick={() => handleDelete(w.id)}
                              className="p-2 hover:bg-rose-50 text-rose-500 rounded-xl transition-all"
                              title="حذف المصروف"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* EDIT / PARTIAL REFUND MODAL */}
      {editingWithdrawal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-primary-navy/50 backdrop-blur-xs" onClick={() => setEditingWithdrawal(null)} />
          <div className="bg-white w-full max-w-lg rounded-[32px] shadow-2xl relative z-10 overflow-hidden p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center">
                  <Edit2 size={18} />
                </div>
                <div>
                  <h3 className="font-black text-lg text-primary-navy">تعديل قيمة السحب / المبلغ المرتجع</h3>
                  <p className="text-xs text-slate-400 font-bold">يمكنك تعديل كمية المبلغ المسحوب أو الخصم منه عند إرجاع جزء</p>
                </div>
              </div>
              <button onClick={() => setEditingWithdrawal(null)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl">
                <X size={18} />
              </button>
            </div>

            {editError && (
              <div className="p-4 bg-rose-50 text-rose-700 rounded-2xl text-xs font-bold">
                {editError}
              </div>
            )}

            <form onSubmit={handleUpdateSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-600 mr-1">وصف السحب / البند</label>
                <input 
                  type="text" 
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-600 mr-1">المبلغ المعدل (ج.س)</label>
                  <input 
                    type="number" 
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none text-sm arabic-number"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-600 mr-1">التاريخ</label>
                  <input 
                    type="date" 
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none text-sm"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-slate-600 mr-1">التصنيف</label>
                <select 
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none text-sm cursor-pointer"
                >
                  {CATEGORIES.map(c => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-slate-600 mr-1">ملاحظات والتفاصيل</label>
                <textarea 
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none text-sm h-20 resize-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-4">
                <button 
                  type="submit" 
                  disabled={updateMutation.isPending}
                  className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-black py-3.5 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2"
                >
                  <Save size={16} />
                  <span>{updateMutation.isPending ? 'جاري التعديل...' : 'حفظ المبلغ المعدل'}</span>
                </button>
                <button 
                  type="button" 
                  onClick={() => setEditingWithdrawal(null)}
                  className="px-5 py-3.5 bg-slate-100 text-slate-600 font-bold rounded-2xl hover:bg-slate-200"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE REPORT RECEIPT */}
      <div className="print-receipt-container hidden print:block bg-white w-full p-6 text-xs text-slate-800" dir="rtl">
        <div style={{ borderBottom: '2px solid #1e3a8a', paddingBottom: '12px', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          {settings.school_logo && (
            <img src={settings.school_logo} alt="Logo" style={{ width: '50px', height: '50px', objectFit: 'contain' }} />
          )}
          <div style={{ flex: 1, textAlign: 'center' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 900, color: '#1e3a8a', fontFamily: 'Tajawal, Arial, sans-serif', margin: 0 }}>
              {settings.school_name || 'مؤسسة بشائر الخير التعليمية الخاصة'}
            </h1>
            <p style={{ color: '#64748b', fontWeight: 800, fontSize: '13px', marginTop: '4px' }}>تقرير كشف حركة الخزينة وتفصيل المقبوضات</p>
          </div>
          {settings.school_logo && (
            <div style={{ width: '50px', height: '50px' }} />
          )}
        </div>

        {/* Report Meta */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '16px', fontSize: '10px', fontWeight: 'bold' }}>
          <div>متحصلات الكاش: <span className="font-black text-emerald-600">{stats.total_cash_payments.toLocaleString()} ج.س</span></div>
          <div>متحصلات بنكك: <span className="font-black text-blue-600">{stats.total_bankak_payments.toLocaleString()} ج.س</span></div>
          <div>إجمالي المسحوبات: <span className="font-black text-rose-600">-{stats.total_withdrawals.toLocaleString()} ج.س</span></div>
          <div>صافي الخزينة النقدية: <span className="font-black text-primary-navy">{stats.net_balance.toLocaleString()} ج.س</span></div>
        </div>

        <h3 className="text-sm font-black text-slate-800 border-b border-slate-200 pb-1 mb-2">كشف تفصيلي بالمسحوبات والمصروفات</h3>
        <table className="w-full text-right border-collapse" style={{ fontSize: '10px' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #cbd5e1', fontWeight: '900', color: '#475569' }}>
              <th style={{ padding: '6px 4px' }}>بند السحب والوصف</th>
              <th style={{ padding: '6px 4px' }}>التصنيف</th>
              <th style={{ padding: '6px 4px', textAlign: 'center' }}>التاريخ</th>
              <th style={{ padding: '6px 4px', textAlign: 'left' }}>القيمة</th>
              <th style={{ padding: '6px 4px', textAlign: 'center' }}>المدخل</th>
            </tr>
          </thead>
          <tbody>
            {filteredWithdrawals.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '12px 0', textAlign: 'center', color: '#94a3b8' }}>
                  لا يوجد مسحوبات مسجلة.
                </td>
              </tr>
            ) : (
              filteredWithdrawals.map((w) => (
                <tr key={w.id} style={{ borderBottom: '1px solid #e2e8f0', color: '#334155' }}>
                  <td style={{ padding: '6px 4px' }}>
                    <span style={{ fontWeight: 'bold' }}>{w.title}</span>
                    {w.notes && <p style={{ fontSize: '9px', color: '#64748b', margin: '2px 0 0 0' }}>{w.notes}</p>}
                  </td>
                  <td style={{ padding: '6px 4px' }}>{getCategoryLabel(w.category)}</td>
                  <td style={{ padding: '6px 4px', textAlign: 'center' }}>{w.withdrawal_date}</td>
                  <td style={{ padding: '6px 4px', textAlign: 'left', fontWeight: 'bold', color: '#b91c1c' }}>-{w.amount.toLocaleString()} ج.س</td>
                  <td style={{ padding: '6px 4px', textAlign: 'center' }}>{w.created_by || 'المدير'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Footer print signatures */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginTop: '32px', textAlign: 'center', fontSize: '10px', fontWeight: 'bold' }}>
          <div>
            <p className="mb-4">توقيع المسؤول المالي</p>
            <p className="border-t border-slate-300 w-36 mx-auto pt-1"></p>
          </div>
          <div>
            <p className="mb-4">توقيع مدير المؤسسة</p>
            <p className="border-t border-slate-300 w-36 mx-auto pt-1"></p>
          </div>
        </div>
      </div>
    </div>
  );
}
