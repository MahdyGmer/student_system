import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, LogIn, ShieldCheck } from 'lucide-react';
import ApplicationLogo from '../../Components/ApplicationLogo';
import { useSettings } from '../../contexts/SettingsContext';

export default function Login({ status, canResetPassword }: { status?: string; canResetPassword?: boolean }) {
    const { login } = useAuth();
    const { settings } = useSettings();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [remember, setRemember] = useState(false);
    const [error, setError] = useState('');
    const [processing, setProcessing] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setProcessing(true);
        try {
            await login(email, password);
            navigate('/dashboard', { replace: true });
        } catch (err: any) {
            setError(err.message || 'فشل تسجيل الدخول');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row font-display overflow-hidden" dir="rtl">
            {/* Right Welcome Panel */}
            <div className="hidden lg:flex lg:w-1/2 bg-primary-navy relative items-center justify-center p-20 overflow-hidden">
                <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-accent-blue/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl animate-pulse" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-500/10 rounded-full translate-y-1/2 -translate-x-1/2 blur-3xl animate-pulse" />
                
                <div className="relative z-10 text-center space-y-8 max-w-lg">
                    <div className="w-24 h-24 bg-white/10 backdrop-blur-xl mx-auto rounded-[32px] flex items-center justify-center text-white shadow-2xl shadow-black/20 border border-white/20 rotate-6 transform transition-transform hover:rotate-0 duration-500 overflow-hidden">
                        {settings.school_logo ? (
                            <img src={settings.school_logo} alt="Logo" className="w-full h-full object-contain p-2" />
                        ) : (
                            <ApplicationLogo className="w-full h-full" />
                        )}
                    </div>
                    <div className="space-y-4">
                        <h1 className="text-5xl font-black text-white leading-tight">مرحباً بك في {settings.school_name || 'مؤسسة بشائر الخير التعليمية الخاصة'}</h1>
                        <p className="text-white/60 text-lg font-medium leading-relaxed">بوابة الإدارة الذكية لمستقبل تعليمي متميز. أدر بيانات طلابك، تقاريرك المالية، ونتائجك الأكاديمية بدقة متناهية.</p>
                    </div>
                </div>

                <div className="absolute bottom-10 flex gap-10">
                    <div className="flex items-center gap-3 text-white/40">
                        <ShieldCheck size={16} />
                        <span className="text-xs font-bold uppercase tracking-widest">نظام آمن ومحمي</span>
                    </div>
                </div>
            </div>

            {/* Left Login Panel */}
            <div className="flex-1 flex items-center justify-center p-8 sm:p-20 relative bg-white lg:bg-slate-50/50">
                <div className="absolute top-0 left-0 w-[400px] h-[400px] bg-accent-blue/5 rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 right-0 w-[300px] h-[300px] bg-primary-navy/5 rounded-full translate-x-1/3 translate-y-1/3 blur-3xl pointer-events-none" />
                
                <div className="w-full max-w-md space-y-10 relative z-10 bg-white lg:p-12 lg:rounded-[32px] lg:shadow-2xl lg:shadow-slate-200/60 lg:border lg:border-slate-100/80">
                    <div className="space-y-4">
                        <div className="lg:hidden w-16 h-16 bg-primary-navy rounded-2xl flex items-center justify-center text-white shadow-xl mb-6 overflow-hidden animate-in fade-in zoom-in-50 duration-500">
                            {settings.school_logo ? (
                                <img src={settings.school_logo} alt="Logo" className="w-full h-full object-contain p-1.5" />
                            ) : (
                                <ApplicationLogo className="w-full h-full text-white" />
                            )}
                        </div>
                        <h2 className="text-4xl font-black text-primary-navy">تسجيل الدخول</h2>
                        <p className="text-slate-400 font-bold">أدخل بياناتك للوصول إلى لوحة التحكم</p>
                    </div>

                    {status && (
                        <div className="p-4 bg-success-emerald/10 text-success-emerald rounded-2xl text-sm font-bold">
                            {status}
                        </div>
                    )}

                    {error && (
                        <div className="p-4 bg-danger-red/10 text-danger-red rounded-2xl text-sm font-bold">
                            {error}
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-8">
                        <div className="space-y-6">
                            <div className="space-y-3">
                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">البريد الإلكتروني</label>
                                <div className="relative group">
                                    <Mail className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-accent-blue transition-colors" size={16} />
                                    <input 
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="w-full bg-slate-100 border-none rounded-[24px] pr-14 pl-6 py-5 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 focus:bg-white outline-none transition-all"
                                        placeholder="admin@school.com"
                                        autoComplete="username"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div className="flex justify-between items-center px-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest">كلمة المرور</label>
                                </div>
                                <div className="relative group">
                                    <Lock className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-accent-blue transition-colors" size={16} />
                                    <input 
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full bg-slate-100 border-none rounded-[24px] pr-14 pl-6 py-5 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 focus:bg-white outline-none transition-all"
                                        placeholder="••••••••"
                                        autoComplete="current-password"
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center px-2">
                            <label className="flex items-center gap-3 cursor-pointer group">
                                <input 
                                    type="checkbox" 
                                    checked={remember}
                                    onChange={(e) => setRemember(e.target.checked)}
                                    className="w-5 h-5 rounded-lg border-slate-200 text-accent-blue focus:ring-accent-blue/20 transition-all cursor-pointer"
                                  />
                                <span className="text-sm font-bold text-slate-500 group-hover:text-primary-navy transition-colors">تذكرني على هذا الجهاز</span>
                            </label>
                        </div>

                        <button 
                            type="submit"
                            disabled={processing}
                            className="w-full bg-primary-navy hover:bg-primary-navy/90 text-white py-5 rounded-[24px] font-black text-lg flex items-center justify-center gap-3 shadow-2xl shadow-primary-navy/20 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                        >
                            <LogIn size={22} />
                            <span>{processing ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>
                        </button>
                    </form>

                    <p className="text-center text-slate-400 text-sm font-bold">
                        لا تملك حساباً؟ اتصل بإدارة المدرسة
                    </p>
                </div>
            </div>
        </div>
    );
}

