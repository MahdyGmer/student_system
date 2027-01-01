import React from 'react';
import { ChevronDown, User as UserIcon, Home, LayoutGrid, LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Link, useNavigate } from 'react-router-dom';
import ApplicationLogo from '@/Components/ApplicationLogo';

interface HeaderProps {
  breadcrumbs: string[];
  isCollapsed?: boolean;
  onToggleSidebar?: () => void;
  title?: string;
}

const roleLabels: Record<string, string> = {
    admin: 'مدير النظام',
    registrar: 'موظف تسجيل',
    teacher: 'مدرس',
    auditor: 'مراجع مالي',
};

const Header: React.FC<HeaderProps> = ({ breadcrumbs, title }) => {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-40 backdrop-blur-md bg-white/90 no-print shadow-sm">
      <div className="flex items-center gap-6">
        <Link 
          to="/dashboard"
          className="flex items-center gap-3 bg-slate-50 hover:bg-slate-100 p-2.5 rounded-2xl transition-all border border-slate-200 group"
          title="اللوحة الرئيسية"
        >
          <div className="w-9 h-9 bg-primary-navy rounded-xl flex items-center justify-center text-white overflow-hidden shrink-0 group-hover:scale-105 transition-transform">
            {settings.school_logo ? (
              <img src={settings.school_logo} alt="Logo" className="w-full h-full object-contain p-1" />
            ) : (
              <ApplicationLogo className="w-full h-full" />
            )}
          </div>
          <div className="hidden sm:block text-right">
            <h1 className="font-display font-black text-xs text-primary-navy leading-tight line-clamp-1 max-w-[180px]">
              {settings.school_name || 'مؤسسة بشائر الخير'}
            </h1>
            <span className="text-[10px] text-accent-blue font-bold flex items-center gap-1">
              <Home size={10} /> الرئيسية
            </span>
          </div>
        </Link>

        <nav className="flex text-sm text-slate-500 font-medium">
          {breadcrumbs.map((crumb, index) => (
            <React.Fragment key={crumb}>
              <span className={index === breadcrumbs.length - 1 ? 'text-primary-navy font-bold' : ''}>
                {crumb}
              </span>
              {index < breadcrumbs.length - 1 && (
                <span className="mx-2 text-slate-300">/</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-4">
        <Link
          to="/dashboard"
          className="flex items-center gap-2 bg-accent-blue/10 hover:bg-accent-blue/20 text-accent-blue px-4 py-2.5 rounded-xl text-xs font-black transition-all"
        >
          <LayoutGrid size={16} />
          <span>القائمة الرئيسية</span>
        </Link>

        <div className="flex items-center gap-3 border-s border-slate-200 ps-4 ms-2">
          <div className="flex items-center gap-2 p-1.5 rounded-xl">
             <div className="text-end me-1">
                <p className="text-xs font-bold text-primary-navy">{user?.name || ''}</p>
                <p className="text-[10px] text-slate-400 font-semibold">
                    {user ? roleLabels[user.role] || user.role : ''}
                </p>
             </div>
             <div className="w-9 h-9 rounded-xl bg-primary-navy/10 flex items-center justify-center text-primary-navy">
                <UserIcon size={16} />
             </div>
          </div>

          <button
            onClick={handleLogout}
            className="p-2 text-slate-400 hover:text-danger-red hover:bg-danger-red/10 rounded-xl transition-all"
            title="تسجيل الخروج"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;

