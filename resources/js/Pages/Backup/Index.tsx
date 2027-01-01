import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '../../services/api';
import { 
  Database, 
  Download, 
  ShieldCheck, 
  AlertCircle,
  Clock,
  HardDrive,
  Upload,
  ShieldAlert,
  Loader2,
  FileJson,
  RotateCcw,
  CalendarSync,
  Hourglass
} from 'lucide-react';

interface Backup {
    name: string;
    size: number;
    date: string;
}

const formatSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
};

const BackupIndex = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const [isDownloading, setIsDownloading] = useState(false);
    const [backupFile, setBackupFile] = useState<File | null>(null);
    const [restoring, setRestoring] = useState(false);
    const [scheduleFreq, setScheduleFreq] = useState('disabled');
    const [savingSchedule, setSavingSchedule] = useState(false);

    const { data: settings = [] } = useQuery<{ key: string; value: string }[]>({
        queryKey: ['backup-settings'],
        queryFn: () => apiCall<{ key: string; value: string }[]>('cmd_get_settings', { token }),
    });

    // Initialize schedule frequency from settings
    React.useEffect(() => {
        const freqSetting = settings.find((s: any) => s.key === 'auto_backup_frequency');
        if (freqSetting) {
            setScheduleFreq(freqSetting.value);
        }
    }, [settings]);

    const handleSaveSchedule = async () => {
        setSavingSchedule(true);
        try {
            await apiCall('cmd_save_setting', { token, key: 'auto_backup_frequency', value: scheduleFreq });
            alert('تم حفظ إعدادات الجدولة بنجاح');
        } catch (err: any) {
            alert('خطأ في حفظ الإعدادات: ' + err.message);
        } finally {
            setSavingSchedule(false);
        }
    };

    const { data: backups = [] } = useQuery<Backup[]>({
        queryKey: ['backups'],
        queryFn: async () => {
            const raw = await apiCall<any[]>('cmd_get_backups', { token });
            return raw.map(item => ({
                name: item.filename,
                size: item.size,
                date: item.created_at,
            }));
        },
    });

    const handleBackup = async () => {
        setIsDownloading(true);
        try {
            await apiCall('cmd_create_backup', { token });
            await queryClient.invalidateQueries({ queryKey: ['backups'] });
            alert('تم إنشاء النسخة الاحتياطية بنجاح');
        } catch (err: any) {
            alert('حدث خطأ أثناء حفظ النسخة الاحتياطية: ' + err.message);
        } finally {
            setIsDownloading(false);
        }
    };

    const handleRestore = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!backupFile) return;
        if (!confirm('تحذير! استعادة النسخة الاحتياطية ستستبدل جميع البيانات الحالية. هل أنت متأكد؟')) return;
        setRestoring(true);
        try {
            await apiCall('cmd_restore_backup', { token, filename: backupFile.name });
            alert('تمت استعادة النسخة الاحتياطية بنجاح');
            setBackupFile(null);
            await queryClient.invalidateQueries({ queryKey: ['backups'] });
        } catch (err: any) {
            alert('فشل استعادة النسخة الاحتياطية: ' + err.message);
        } finally {
            setRestoring(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="text-center space-y-4">
                <div className="w-24 h-24 bg-accent-blue/10 rounded-[40px] flex items-center justify-center text-accent-blue mx-auto shadow-inner">
                    <Database size={32} />
                </div>
                <h2 className="text-4xl font-display font-black text-primary-navy">مركز أمان البيانات</h2>
                <p className="text-slate-500 font-medium max-w-lg mx-auto text-lg">قم بحماية سجلات مدرستك عبر إنشاء واستعادة النسخ الاحتياطية.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Export Card */}
                <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100 flex flex-col items-center text-center space-y-6">
                    <div className="p-4 bg-teal-50 text-teal-600 rounded-2xl">
                        <Download size={24} />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-2xl font-black text-primary-navy">تصدير كامل للبيانات</h3>
                        <p className="text-slate-500 text-sm font-medium">تحميل نسخة شاملة لكل البيانات والصور بصيغة SQLite أو ZIP.</p>
                    </div>
                    <button 
                        onClick={handleBackup}
                        disabled={isDownloading}
                        className="w-full bg-primary-navy hover:bg-slate-800 text-white font-black py-5 rounded-3xl transition-all shadow-xl shadow-primary-navy/20 flex items-center justify-center gap-3 disabled:opacity-70"
                    >
                        {isDownloading ? (
                            <Loader2 size={18} className="animate-spin" />
                        ) : (
                            <ShieldCheck size={18} />
                        )}
                        <span>بدء عملية النسخ الاحتياطي</span>
                    </button>
                </div>

                {/* Restore Card */}
                <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100 flex flex-col items-center text-center space-y-6">
                    <div className="p-4 bg-amber-50 text-amber-600 rounded-2xl">
                        <Upload size={24} />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-2xl font-black text-primary-navy">استعادة قاعدة البيانات</h3>
                        <p className="text-slate-500 text-sm font-medium">ارفع نسخة احتياطية سابقة لاستعادة النظام إلى حالتها.</p>
                    </div>
                    <form onSubmit={handleRestore} className="w-full space-y-4">
                        <label className={`w-full border-2 border-dashed rounded-3xl p-6 cursor-pointer transition-all flex flex-col items-center gap-3 ${backupFile ? 'border-success-emerald/50 bg-success-emerald/5' : 'border-slate-200 hover:border-accent-blue/30 hover:bg-accent-blue/[0.02]'}`}>
                            <input 
                                type="file" 
                                accept=".sqlite,.db,.zip"
                                onChange={e => setBackupFile(e.target.files?.[0] || null)}
                                className="hidden"
                            />
                            {backupFile ? (
                                <>
                                    <FileJson size={28} className="text-success-emerald" />
                                    <span className="font-bold text-sm text-success-emerald">{backupFile.name}</span>
                                </>
                            ) : (
                                <>
                                    <Upload size={28} className="text-slate-300" />
                                    <span className="font-bold text-sm text-slate-400">اختر ملف .sqlite أو .zip</span>
                                </>
                            )}
                        </label>
                        <button 
                            type="submit"
                            disabled={restoring || !backupFile}
                            className="w-full bg-amber-500 hover:bg-amber-600 text-white font-black py-4 rounded-3xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale"
                        >
                            {restoring ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : (
                                <RotateCcw size={16} />
                            )}
                            <span>استعادة النسخة الاحتياطية</span>
                        </button>
                    </form>
                </div>
            </div>

            {/* Auto Backup Schedule */}
            <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100">
                <div className="flex items-center gap-4 mb-8">
                    <div className="p-4 bg-accent-blue/10 text-accent-blue rounded-2xl">
                        <CalendarSync size={24} />
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-primary-navy">الجدولة التلقائية للنسخ الاحتياطي</h3>
                        <p className="text-slate-500 text-sm font-medium">يعمل التطبيق في الخلفية وينشئ نسخ احتياطية تلقائياً حسب الجدول المحدد.</p>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-end gap-6">
                    <div className="flex-1 w-full space-y-2">
                        <label className="text-sm font-bold text-slate-700">تكرار النسخ الاحتياطي التلقائي</label>
                        <select
                            value={scheduleFreq}
                            onChange={e => setScheduleFreq(e.target.value)}
                            className="w-full bg-slate-50 border-2 border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:border-accent-blue/30 focus:ring-4 focus:ring-accent-blue/5 outline-none transition-all font-bold text-slate-600"
                        >
                            <option value="disabled">معطل</option>
                            <option value="every_30min">كل 30 دقيقة</option>
                            <option value="hourly">كل ساعة</option>
                            <option value="daily">يومياً</option>
                            <option value="weekly">أسبوعياً</option>
                            <option value="monthly">شهرياً</option>
                        </select>
                    </div>
                    <button
                        onClick={handleSaveSchedule}
                        disabled={savingSchedule}
                        className="w-full md:w-auto bg-primary-navy hover:bg-slate-800 text-white font-black py-4 px-10 rounded-2xl transition-all shadow-xl shadow-primary-navy/20 flex items-center gap-3 disabled:opacity-50"
                    >
                        {savingSchedule ? (
                            <Loader2 size={16} className="animate-spin" />
                        ) : (
                            <Clock size={16} />
                        )}
                        <span>حفظ الإعدادات</span>
                    </button>
                </div>

                {scheduleFreq !== 'disabled' && (
                    <div className="mt-6 p-4 bg-success-emerald/5 rounded-2xl border border-success-emerald/10 flex items-center gap-4">
                        <Hourglass size={20} className="text-success-emerald" />
                        <p className="text-sm font-bold text-success-emerald">
                            النسخ الاحتياطي التلقائي نشط — سيتم إنشاء نسخة جديدة {scheduleFreq === 'every_30min' ? 'كل 30 دقيقة' : scheduleFreq === 'hourly' ? 'كل ساعة' : scheduleFreq === 'daily' ? 'يومياً' : scheduleFreq === 'weekly' ? 'أسبوعياً' : 'شهرياً'}.
                        </p>
                    </div>
                )}
            </div>

            {/* Info Card */}
            <div className="bg-slate-900 p-10 rounded-[40px] shadow-2xl text-white space-y-8 relative overflow-hidden">
                <div className="absolute top-0 start-0 w-64 h-64 bg-accent-blue/10 rounded-full blur-3xl -ms-20 -mt-20" />
                
                <h3 className="text-xl font-black flex items-center gap-2 relative">
                    <ShieldAlert className="text-amber-400" />
                    <span>تعليمات هامة</span>
                </h3>

                <ul className="space-y-6 relative">
                    <li className="flex gap-4">
                        <div className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-black italic">١</div>
                        <p className="text-sm text-slate-300 font-medium leading-relaxed">ينصح بإجراء نسخة احتياطية <span className="text-white font-bold underline underline-offset-4 decoration-accent-blue">مرة واحدة أسبوعياً</span> على الأقل.</p>
                    </li>
                    <li className="flex gap-4">
                        <div className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-black italic">٢</div>
                        <p className="text-sm text-slate-300 font-medium leading-relaxed">احتفظ بالملف الناتج في وحدة تخزين خارجية (USB) أو سحابة إلكترونية آمنة.</p>
                    </li>
                    <li className="flex gap-4">
                        <div className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-black italic">٣</div>
                        <p className="text-sm text-slate-300 font-medium leading-relaxed">استعادة النسخة الاحتياطية ستستبدل جميع البيانات الحالية. يتم إنشاء نسخة احتياطية تلقائية قبل الاستعادة.</p>
                    </li>
                </ul>
            </div>

            {/* Backups List */}
            {backups.length > 0 && (
                <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
                    <div className="px-10 py-6 border-b border-slate-100 flex items-center gap-3">
                        <Clock size={16} className="text-slate-400" />
                        <h3 className="font-black text-primary-navy">النسخ الاحتياطية المخزنة محلياً</h3>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {backups.slice(0, 10).map((bk, i) => (
                            <div key={i} className="px-10 py-5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                                        <FileJson size={14} />
                                    </div>
                                    <div>
                                        <p className="font-bold text-primary-navy text-sm">{bk.name}</p>
                                        <p className="text-xs text-slate-400 font-medium">{bk.date} - {formatSize(bk.size)}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Status Bar */}
            <div className="bg-white px-8 py-6 rounded-[32px] border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
                        <Clock size={16} />
                    </div>
                    <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">توقيت النظام الحالي</p>
                        <p className="text-lg font-bold text-primary-navy arabic-number">{new Date().toLocaleString('ar-EG')}</p>
                    </div>
                </div>
                <div className="hidden md:flex items-center gap-3 text-success-emerald bg-success-emerald/5 px-4 py-2 rounded-xl border border-success-emerald/10">
                    <ShieldCheck size={14} />
                    <span className="text-sm font-black">اتصال قاعدة البيانات آمن</span>
                </div>
            </div>
        </div>
    );
};

export default BackupIndex;
