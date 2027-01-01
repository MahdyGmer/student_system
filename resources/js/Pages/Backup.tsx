import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiCall, getToken } from '../services/api';
import { 
  Database, 
  Download, 
  ShieldAlert, 
  Loader2,
  HardDrive,
  RotateCcw,
  CloudUpload,
  Settings,
  History,
  RefreshCw,
  Trash2,
  Usb
} from 'lucide-react';

interface BackupItem {
  name: string;
  size: number;
  date: string;
  status: string;
}

const formatStatus = (status: string) => status === 'success' ? 'ناجح' : 'فشل';

const formatSize = (bytes: number) => {
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} ميجابايت` : `${(bytes / 1024).toFixed(1)} كيلوبايت`;
};

const Backup: React.FC = () => {
  const token = getToken();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const { data: backups = [], refetch } = useQuery<BackupItem[]>({
    queryKey: ['backups'],
    queryFn: async () => {
      const raw = await apiCall<any[]>('cmd_get_backups', { token });
      return raw.map(item => ({
        name: item.filename,
        size: item.size,
        date: item.created_at,
        status: 'success',
      }));
    },
  });

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      const savedPath = await apiCall<string | null>('cmd_create_backup_custom', { token });
      if (savedPath) {
        alert(`تم إنشاء النسخة الاحتياطية وحفظها بنجاح في:\n${savedPath}`);
      }
      await queryClient.invalidateQueries({ queryKey: ['backups'] });
    } catch (err: any) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (filename: string) => {
    if (!confirm('تحذير! استعادة النسخة الاحتياطية ستستبدل جميع البيانات الحالية. هل أنت متأكد؟')) return;
    try {
      await apiCall('cmd_restore_backup', { token, filename });
      alert('تمت استعادة النسخة الاحتياطية بنجاح');
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleRestoreCustom = async () => {
    if (!confirm('تحذير! استعادة نسخة احتياطية خارجية ستستبدل جميع البيانات الحالية بشكل كامل. هل أنت متأكد؟')) return;
    setRestoring(true);
    try {
      const restoredPath = await apiCall<string | null>('cmd_restore_backup_custom', { token });
      if (restoredPath) {
        alert('تمت استعادة البيانات بنجاح وإعادة تشغيل التطبيق بالنسخة الجديدة.');
        await queryClient.invalidateQueries({ queryKey: ['backups'] });
      }
    } catch (err: any) {
      alert('حدث خطأ أثناء الاستعادة: ' + err.message);
    } finally {
      setRestoring(false);
    }
  };

  const handleDelete = async (filename: string) => {
    if (!confirm('هل أنت متأكد من حذف هذه النسخة الاحتياطية؟')) return;
    try {
      await apiCall('cmd_delete_backup', { token, filename });
      await queryClient.invalidateQueries({ queryKey: ['backups'] });
    } catch (err: any) {
      alert(err.message);
    }
  };

  const lastSuccessful = backups.find(b => b.status === 'success');

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-display font-black text-primary-navy">النسخ الاحتياطي</h2>
          <p className="text-slate-500 font-medium">قم بحماية بيانات مدرستك عبر عمل نسخ احتياطية دورية</p>
        </div>
      </div>

      {/* Status Card */}
      <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="w-20 h-20 bg-success-emerald/10 text-success-emerald rounded-[30px] flex items-center justify-center relative">
            <Database size={24} />
            <div className="absolute -top-1 -start-1 w-6 h-6 bg-success-emerald border-4 border-white rounded-full animate-pulse" />
          </div>
          <div>
            <h3 className="text-xl font-display font-bold text-primary-navy mb-1 leading-tight">آخر نسخة احتياطية ناجحة</h3>
            <p className="text-slate-500 font-medium">{lastSuccessful ? lastSuccessful.date : 'لا توجد نسخ احتياطية بعد'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-slate-50 px-6 py-3 rounded-2xl border border-slate-100">
          <div className="w-3 h-3 bg-success-emerald rounded-full animate-pulse" />
          <span className="text-sm font-bold text-slate-600">{backups.length} نسخة احتياطية</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 text-center space-y-6 hover:shadow-xl transition-all group">
          <div className="w-20 h-20 bg-accent-blue/10 text-accent-blue rounded-[30px] flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
            <CloudUpload size={28} />
          </div>
          <div>
            <h4 className="text-lg font-display font-bold text-primary-navy mb-2">إنشاء نسخة احتياطية الآن</h4>
            <p className="text-xs text-slate-400 font-medium px-4 leading-relaxed">سيقوم النظام بضغط كافة البيانات والجداول في ملف واحد وحفظه محلياً.</p>
          </div>
          <button
            onClick={handleCreateBackup}
            disabled={creating}
            className="w-full bg-accent-blue hover:bg-accent-blue/90 text-white font-black py-4 rounded-2xl shadow-lg shadow-accent-blue/20 transition-all disabled:opacity-50"
          >
            {creating ? (
              <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> جاري النسخ...</span>
            ) : 'بدء عملية النسخ'}
          </button>
        </div>

        <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 text-center space-y-6 hover:shadow-xl transition-all group">
          <div className="w-20 h-20 bg-success-emerald/10 text-success-emerald rounded-[30px] flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
            <RotateCcw size={28} />
          </div>
          <div>
            <h4 className="text-lg font-display font-bold text-primary-navy mb-2">استعادة نسخة خارجية</h4>
            <p className="text-xs text-slate-400 font-medium px-4 leading-relaxed">اختر ملف قاعدة بيانات (.sqlite) خارجي من جهازك واستعد البيانات بالكامل.</p>
          </div>
          <button
            onClick={handleRestoreCustom}
            disabled={restoring}
            className="w-full bg-success-emerald hover:bg-success-emerald/90 text-white font-black py-4 rounded-2xl shadow-lg shadow-success-emerald/20 transition-all disabled:opacity-50"
          >
            {restoring ? (
              <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> جاري الاستعادة...</span>
            ) : 'استيراد واستعادة'}
          </button>
        </div>

        <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 text-center space-y-6 hover:shadow-xl transition-all group">
          <div className="w-20 h-20 bg-warning-amber/10 text-warning-amber rounded-[30px] flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
            <Settings size={28} />
          </div>
          <div>
            <h4 className="text-lg font-display font-bold text-primary-navy mb-2">جدولة النسخ التلقائي</h4>
            <p className="text-xs text-slate-400 font-medium px-4 leading-relaxed">اضبط الوقت والمجلد المفضل ليقوم النظام بعمل النسخ الاحتياطي تلقائياً.</p>
          </div>
          <Link to="/settings" className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-black py-4 rounded-2xl transition-all block text-center">
            فتح الإعدادات
          </Link>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 border-b border-slate-100 flex items-center gap-4">
          <History size={18} className="text-slate-400" />
          <h3 className="font-display font-black text-xl text-primary-navy">سجل النسخ الاحتياطي</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[11px] uppercase tracking-widest font-black">
                <th className="px-8 py-5">اسم الملف</th>
                <th className="px-8 py-5">التاريخ والوقت</th>
                <th className="px-8 py-5">الحجم</th>
                <th className="px-8 py-5 text-center">الحالة</th>
                <th className="px-8 py-5 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {backups.map((bk, i) => (
                <tr key={i} className="hover:bg-slate-50/50 transition-all group">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-3">
                      <Database size={14} className="text-slate-300" />
                      <span className="text-sm font-bold text-slate-600 font-mono tracking-tight">{bk.name}</span>
                    </div>
                  </td>
                  <td className="px-8 py-5 text-sm font-medium text-slate-400 arabic-number">{bk.date}</td>
                  <td className="px-8 py-5 text-sm font-bold text-slate-500 arabic-number">{formatSize(bk.size)}</td>
                  <td className="px-8 py-5 text-center">
                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase ${bk.status === 'success' ? 'bg-success-emerald/10 text-success-emerald' : 'bg-danger-red/10 text-danger-red'}`}>
                      {formatStatus(bk.status)}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center justify-center gap-2">
                       <button onClick={() => handleRestore(bk.name)} className="p-2 text-accent-blue hover:bg-accent-blue/10 rounded-xl transition-all" title="استعادة">
                         <RefreshCw size={14} />
                       </button>
                       <button onClick={() => handleDelete(bk.name)} className="p-2 text-danger-red hover:bg-danger-red/10 rounded-xl transition-all" title="حذف">
                         <Trash2 size={14} />
                       </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Backup;
