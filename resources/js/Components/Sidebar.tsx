import React from 'react';
import { 
  LayoutDashboard, 
  Users, 
  BookOpen, 
  BarChart3, 
  CalendarDays, 
  FileText, 
  Printer, 
  Database, 
  UsersRound, 
  LogOut,
  GraduationCap,
  School,
  Wallet,
  Banknote,
  Calendar,
  History,
  Settings
} from 'lucide-react';
import { Page, AuthUser } from '../types';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

import ApplicationLogo from './ApplicationLogo';

export function pathToPage(pathname: string): Page {
  if (pathname === '/dashboard' || pathname === '/') return Page.Dashboard;
  if (pathname.startsWith('/finance/balances')) return Page.FinanceBalances;
  if (pathname.startsWith('/finance/cashflow')) return Page.FinanceCashFlow;
  if (pathname.startsWith('/finance/fees')) return Page.FinanceFees;
  if (pathname.startsWith('/finance/payments')) return Page.FinancePayments;
  if (pathname.startsWith('/students-import') || pathname.startsWith('/students/import')) return Page.StudentImport;
  if (pathname.startsWith('/students/promote')) return Page.Promotion;
  if (pathname.startsWith('/students/former')) return Page.FormerStudents;
  if (pathname.startsWith('/students')) return Page.StudentsList;
  if (pathname.startsWith('/grades')) return Page.GradesEntry;
  if (pathname.startsWith('/general-reports')) return Page.GeneralReports;
  if (pathname.startsWith('/reports')) return Page.Reports;
  if (pathname.startsWith('/backup')) return Page.Backup;
  if (pathname.startsWith('/settings')) return Page.Settings;
  if (pathname.startsWith('/users')) return Page.Users;
  if (pathname.startsWith('/classrooms')) return Page.Classrooms;
  if (pathname.startsWith('/subjects')) return Page.Subjects;
  if (pathname.startsWith('/terms')) return Page.Terms;
  return Page.Dashboard;
}

const menuItems = [
  { id: Page.Dashboard, label: 'لوحة التحكم', icon: LayoutDashboard, href: '/dashboard' },
  { id: Page.StudentsList, label: 'الطلاب', icon: Users, href: '/students', roles: ['admin', 'registrar', 'teacher'] },
  { id: Page.Classrooms, label: 'المستويات الدراسية', icon: School, href: '/classrooms', roles: ['admin', 'registrar'] },
  { id: Page.Subjects, label: 'المناهج والمواد', icon: BookOpen, href: '/subjects', roles: ['admin', 'registrar'] },
  { id: Page.Promotion, label: 'ترفيع الطلاب', icon: GraduationCap, href: '/students/promote', roles: ['admin'] },
  { id: Page.FormerStudents, label: 'الطلاب السابقون', icon: History, href: '/students/former', roles: ['admin'] },
  { id: Page.FinanceFees, label: 'إدارة الرسوم', icon: Wallet, href: '/finance/fees', roles: ['admin', 'auditor'] },
  { id: Page.FinancePayments, label: 'سندات القبض', icon: Banknote, href: '/finance/payments', roles: ['admin', 'auditor'] },
  { id: Page.FinanceBalances, label: 'الأرصدة والمديونيات', icon: Wallet, href: '/finance/balances', roles: ['admin', 'auditor'] },
  { id: Page.FinanceCashFlow, label: 'النقدية والمسحوبات', icon: Banknote, href: '/finance/cashflow', roles: ['admin', 'auditor'] },
  { id: Page.Terms, label: 'الفصول الدراسية', icon: Calendar, href: '/terms', roles: ['admin'] },
  { id: Page.GradesEntry, label: 'إدخال الدرجات', icon: BookOpen, href: '/grades', roles: ['admin', 'teacher'] },
  { id: Page.Reports, label: 'الشهادات الفردية', icon: FileText, href: '/reports', roles: ['admin', 'auditor'] },
  { id: Page.GeneralReports, label: 'لوحة التقارير العامة', icon: BarChart3, href: '/general-reports', roles: ['admin', 'auditor'] },
  { id: Page.Users, label: 'المستخدمون', href: '/users', icon: UsersRound, roles: ['admin'] },
  { id: Page.Backup, label: 'النسخ الاحتياطي', icon: Database, href: '/backup', roles: ['admin'] },
  { id: Page.Settings, label: 'الإعدادات', icon: Settings, href: '/settings', roles: ['admin'] },
];

const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, onToggle }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  
  const currentPage = pathToPage(location.pathname);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <aside className={`${isCollapsed ? 'w-[100px]' : 'w-[270px]'} h-screen bg-primary-navy text-white fixed start-0 top-0 z-50 flex flex-col border-s border-white/10 no-print transition-all duration-300 overflow-hidden`}>
      <div className={`p-8 flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
        <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center overflow-hidden flex-shrink-0">
          {settings.school_logo ? (
            <img src={settings.school_logo} alt="Logo" className="w-full h-full object-contain p-1" />
          ) : (
            <ApplicationLogo className="w-full h-full" />
          )}
        </div>
        {!isCollapsed && (
          <div className="animate-in fade-in duration-300">
            <h1 className="font-display font-bold text-sm leading-tight w-32 line-clamp-2">{settings.school_name || 'مؤسسة بشائر الخير التعليمية الخاصة'}</h1>
            <p className="text-[10px] text-white/60">الهوية الجديدة</p>
          </div>
        )}
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto custom-scrollbar">
        {menuItems.map((item) => {
          if (user?.role === 'admin') {
            // Allow access
          } else if ((user as any)?.permissions && Array.isArray((user as any).permissions) && (user as any).permissions.length > 0) {
            if (!(user as any).permissions.includes(item.id)) return null;
          } else {
            if (item.id !== Page.Dashboard) {
              if (item.roles && !item.roles.includes(user?.role || '')) return null;
            }
          }
          
          return (
            <a
              key={item.label}
              href={item.href}
              onClick={(e) => { e.preventDefault(); navigate(item.href); }}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} px-4 py-3 rounded-xl transition-all duration-200 group ${
                currentPage === item.id 
                  ? 'bg-accent-blue text-white shadow-lg shadow-accent-blue/20' 
                  : 'text-white/60 hover:bg-white/5 hover:text-white'
              }`}
              title={isCollapsed ? item.label : ''}
            >
              <div className="flex items-center gap-3">
                <item.icon size={16} className={currentPage === item.id ? 'text-white' : 'text-white/40 group-hover:text-white'} />
                {!isCollapsed && <span className="font-medium animate-in fade-in slide-in-from-start-2 duration-300 text-[13px]">{item.label}</span>}
              </div>
              {!isCollapsed && item.roles && item.roles.length === 1 && item.roles[0] === 'admin' && <div className="w-2 h-2 rounded-full bg-danger-red" />}
            </a>
          );
        })}
      </nav>

      <div className={`p-6 mt-auto border-t border-white/10 ${isCollapsed ? 'items-center' : ''}`}>
        <button
          onClick={handleLogout}
          className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'} px-4 py-3 text-white/60 hover:text-danger-red hover:bg-danger-red/10 rounded-xl transition-all`}
          title={isCollapsed ? 'تسجيل الخروج' : ''}
        >
          <LogOut size={16} />
          {!isCollapsed && <span className="font-medium text-[13px]">تسجيل الخروج</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
