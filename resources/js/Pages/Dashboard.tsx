import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { Page } from '../types';
import { 
  Users, 
  School, 
  BookOpen, 
  GraduationCap, 
  History, 
  Wallet, 
  Banknote, 
  Calendar, 
  FileText, 
  BarChart3, 
  UsersRound, 
  Database, 
  Settings,
  ShieldAlert,
  ArrowLeft,
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface DashboardCardItem {
  id: Page;
  label: string;
  description: string;
  icon: React.ElementType;
  href: string;
  color: string;
  bg: string;
  borderColor: string;
  roles?: string[];
}

const dashboardNavItems: DashboardCardItem[] = [
  {
    id: Page.StudentsList,
    label: 'سجل الطلاب',
    description: 'عرض وإدارة ملفات الطلاب والبيانات الشخصية وإضافة جديد',
    icon: Users,
    href: '/students',
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    borderColor: 'hover:border-blue-500',
    roles: ['admin', 'registrar', 'teacher'],
  },
  {
    id: Page.Classrooms,
    label: 'المستويات الدراسية',
    description: 'إدارة الصفوف الدراسية والفصول وعرض الطلاب المسجلين بها',
    icon: School,
    href: '/classrooms',
    color: 'text-indigo-600',
    bg: 'bg-indigo-50',
    borderColor: 'hover:border-indigo-500',
    roles: ['admin', 'registrar'],
  },
  {
    id: Page.Subjects,
    label: 'المناهج والمواد',
    description: 'توزيع وتعيين المواد الدراسية على المستويات والفصول',
    icon: BookOpen,
    href: '/subjects',
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
    borderColor: 'hover:border-emerald-500',
    roles: ['admin', 'registrar'],
  },
  {
    id: Page.GradesEntry,
    label: 'إدخال درجات الفترات',
    description: 'رصد درجات الطلاب للفترات الدراسية الأساسية والشهادات',
    icon: BookOpen,
    href: '/grades',
    color: 'text-violet-600',
    bg: 'bg-violet-50',
    borderColor: 'hover:border-violet-500',
    roles: ['admin', 'teacher', 'registrar'],
  },
  {
    id: 'monthly-exams',
    label: 'الامتحانات الشهرية والاختبارات',
    description: 'إنشاء ورصد الامتحانات الشهرية والاختبارات وحساب الترتيب',
    icon: FileText,
    href: '/monthly-exams',
    color: 'text-sky-600',
    bg: 'bg-sky-50',
    borderColor: 'hover:border-sky-500',
    roles: ['admin', 'teacher', 'registrar'],
  },
  {
    id: Page.Promotion,
    label: 'ترفيع الطلاب',
    description: 'نقل الطلاب بنجاح إلى المستويات الدراسية التالية',
    icon: GraduationCap,
    href: '/students/promote',
    color: 'text-teal-600',
    bg: 'bg-teal-50',
    borderColor: 'hover:border-teal-500',
    roles: ['admin'],
  },
  {
    id: Page.FormerStudents,
    label: 'الطلاب السابقون',
    description: 'أرشيف الطلاب المتخرجين والمنسحبين من المدرسة',
    icon: History,
    href: '/students/former',
    color: 'text-slate-600',
    bg: 'bg-slate-100',
    borderColor: 'hover:border-slate-500',
    roles: ['admin'],
  },
  {
    id: Page.FinanceFees,
    label: 'إدارة الرسوم',
    description: 'تحديد هيكل الرسوم الدراسية والخصومات لكل مستوى',
    icon: Wallet,
    href: '/finance/fees',
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    borderColor: 'hover:border-amber-500',
    roles: ['admin', 'auditor'],
  },
  {
    id: Page.FinancePayments,
    label: 'سندات القبض',
    description: 'تسجيل وتحصيل المدفوعات وإصدار الإيصالات المالية',
    icon: Banknote,
    href: '/finance/payments',
    color: 'text-green-600',
    bg: 'bg-green-50',
    borderColor: 'hover:border-green-500',
    roles: ['admin', 'auditor'],
  },
  {
    id: Page.FinanceBalances,
    label: 'الأرصدة والمديونيات',
    description: 'متابعة المتبقي والمديونيات المستحقة على الطلاب',
    icon: Wallet,
    href: '/finance/balances',
    color: 'text-rose-600',
    bg: 'bg-rose-50',
    borderColor: 'hover:border-rose-500',
    roles: ['admin', 'auditor'],
  },
  {
    id: Page.FinanceCashFlow,
    label: 'النقدية والمسحوبات',
    description: 'إدارة الخزينة والمسحوبات والإيرادات المالية اليومية',
    icon: Banknote,
    href: '/finance/cashflow',
    color: 'text-cyan-600',
    bg: 'bg-cyan-50',
    borderColor: 'hover:border-cyan-500',
    roles: ['admin', 'auditor'],
  },
  {
    id: Page.Terms,
    label: 'الفصول الدراسية',
    description: 'تحديد وتفعيل الأعوام والفترات الدراسية الأكاديمية',
    icon: Calendar,
    href: '/terms',
    color: 'text-orange-600',
    bg: 'bg-orange-50',
    borderColor: 'hover:border-orange-500',
    roles: ['admin'],
  },
  {
    id: Page.Reports,
    label: 'الشهادات الفردية',
    description: 'طباعة وتصدير كشوفات النتيجة والشهادات الأكاديمية',
    icon: FileText,
    href: '/reports',
    color: 'text-purple-600',
    bg: 'bg-purple-50',
    borderColor: 'hover:border-purple-500',
    roles: ['admin', 'auditor'],
  },
  {
    id: Page.GeneralReports,
    label: 'لوحة التقارير العامة',
    description: 'تقارير وشاملة للطلاب والمالية والإحصائيات الكلية',
    icon: BarChart3,
    href: '/general-reports',
    color: 'text-sky-600',
    bg: 'bg-sky-50',
    borderColor: 'hover:border-sky-500',
    roles: ['admin', 'auditor'],
  },
  {
    id: Page.Users,
    label: 'المستخدمون والصلاحيات',
    description: 'إدارة حسابات الموظفين والمعلمين وتحديد أدوارهم',
    icon: UsersRound,
    href: '/users',
    color: 'text-pink-600',
    bg: 'bg-pink-50',
    borderColor: 'hover:border-pink-500',
    roles: ['admin'],
  },
  {
    id: Page.Backup,
    label: 'النسخ الاحتياطي',
    description: 'تصدير واسترجاع نسخ احتياطية لقواعد البيانات بأمان',
    icon: Database,
    href: '/backup',
    color: 'text-teal-700',
    bg: 'bg-teal-50',
    borderColor: 'hover:border-teal-600',
    roles: ['admin'],
  },
  {
    id: Page.Settings,
    label: 'إعدادات النظام',
    description: 'تخصيص بيانات المدرسة والنسخ التلقائي والهوية الكلية',
    icon: Settings,
    href: '/settings',
    color: 'text-slate-700',
    bg: 'bg-slate-100',
    borderColor: 'hover:border-slate-600',
    roles: ['admin'],
  },
];

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();

  // Filter menu items by permissions / role
  const visibleItems = dashboardNavItems.filter((item) => {
    if (user?.role === 'admin') return true;
    if ((user as any)?.permissions && Array.isArray((user as any).permissions) && (user as any).permissions.length > 0) {
      return (user as any).permissions.includes(item.id);
    }
    if (item.roles && !item.roles.includes(user?.role || '')) return false;
    return true;
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">
      {/* Backup Settings Warning */}
      {(!settings.auto_backup_frequency || settings.auto_backup_frequency === 'off' || !settings.auto_backup_directory) && (
        <div className="bg-amber-500/10 border-2 border-amber-500/20 text-amber-800 p-5 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-4 text-right">
            <ShieldAlert size={26} className="text-amber-600 shrink-0" />
            <div>
              <h4 className="font-black text-sm">تنبيه: النسخ الاحتياطي التلقائي غير نشط</h4>
              <p className="text-xs font-semibold opacity-85 mt-0.5">لحماية بيانات المدرسة من الضياع، يرجى تفعيل ميزة النسخ الاحتياطي التلقائي واختيار مجلد الحفظ.</p>
            </div>
          </div>
          <Link to="/settings" className="bg-amber-600 hover:bg-amber-700 text-white font-black text-xs px-5 py-2.5 rounded-xl transition-all shrink-0 shadow-md">
            اضبط الإعدادات الآن
          </Link>
        </div>
      )}

      {/* Hero Welcome Header */}
      <div className="bg-gradient-to-r from-primary-navy via-slate-800 to-primary-navy p-8 md:p-10 rounded-[36px] shadow-2xl text-white relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <Sparkles className="absolute left-6 top-6 text-white/10 w-32 h-32 rotate-12 pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-bold text-white/90 mb-3">
            <span className="w-2 h-2 rounded-full bg-accent-blue animate-pulse" />
            النظام الإداري المدرسي الشامل
          </div>
          <h1 className="text-3xl md:text-4xl font-display font-black leading-tight">
            مرحباً بك، {user?.name || 'المستخدم'} 👋
          </h1>
          <p className="text-white/70 text-sm mt-2 font-medium leading-relaxed">
            اختر إحدى الخدمات أو الشاشات أدناه للبدء بالعمل والوصول إلى كافة مهام الإدارة المدرسية.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-3 bg-white/5 border border-white/10 p-4 rounded-2xl backdrop-blur-md">
          <div className="text-right">
            <p className="text-xs text-white/50 font-bold">المدرسة الحالية</p>
            <p className="text-sm font-black text-white">{settings.school_name || 'مؤسسة بشائر الخير التعليمية'}</p>
          </div>
        </div>
      </div>

      {/* Main Grid Navigation */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-display font-black text-primary-navy">قائمة الخدمات العامة</h2>
            <p className="text-slate-500 text-sm font-medium">اضغط على أي بطاقة للانتقال الفوري إلى الشاشة المطلوبة</p>
          </div>
          <span className="text-xs font-black bg-slate-100 text-slate-600 px-4 py-2 rounded-xl">
            {visibleItems.length} خدمة مريحة
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                onClick={() => navigate(item.href)}
                className={`bg-white p-6 rounded-[28px] border-2 border-slate-100 ${item.borderColor} shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer group flex flex-col justify-between relative overflow-hidden`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`${item.bg} ${item.color} p-3.5 rounded-2xl group-hover:scale-110 transition-transform`}>
                      <Icon size={24} />
                    </div>
                    <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 group-hover:bg-accent-blue group-hover:text-white transition-all">
                      <ArrowLeft size={16} className="rotate-180 group-hover:rotate-0 transition-transform" />
                    </div>
                  </div>
                  <h3 className="text-lg font-black text-primary-navy mb-1.5 group-hover:text-accent-blue transition-colors">
                    {item.label}
                  </h3>
                  <p className="text-slate-500 text-xs font-medium leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-bold">
                  <span>فتح الشاشة</span>
                  <span className="text-accent-blue font-black opacity-0 group-hover:opacity-100 transition-opacity">انتقال ←</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
