import React, { useState, useEffect } from 'react';
import { 
  Settings as SettingsIcon, 
  Save, 
  Building2, 
  Phone, 
  Mail, 
  MapPin, 
  Globe, 
  Image as ImageIcon,
  Database,
  RefreshCw,
  Upload,
  Trash2,
  FileText,
  Wallet,
  Edit3
} from 'lucide-react';
import { apiCall, getToken } from '../services/api';
import { useSettings } from '../contexts/SettingsContext';

interface SettingItem {
    id: number;
    key: string;
    value: string;
}

const Settings = () => {
    const token = getToken();
    const { settings: globalSettings, refresh } = useSettings();
    
    const [schoolName, setSchoolName] = useState('');
    const [schoolPhone, setSchoolPhone] = useState('');
    const [schoolEmail, setSchoolEmail] = useState('');
    const [schoolAddress, setSchoolAddress] = useState('');
    const [schoolWebsite, setSchoolWebsite] = useState('');
    const [schoolLogo, setSchoolLogo] = useState('');
    const [autoBackupFrequency, setAutoBackupFrequency] = useState('off');
    const [autoBackupDirectory, setAutoBackupDirectory] = useState('');
    
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);
    const [successMessage, setSuccessMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [selectingDir, setSelectingDir] = useState(false);

    const [discountTypesList, setDiscountTypesList] = useState<any[]>([]);
    const [newDiscountName, setNewDiscountName] = useState('');
    const [newDiscountPercentage, setNewDiscountPercentage] = useState<number>(0);
    const [editingDiscountId, setEditingDiscountId] = useState<number | null>(null);
    const [discountSubmitting, setDiscountSubmitting] = useState(false);

    const fetchDiscountTypes = async () => {
        try {
            const list = await apiCall<any[]>('cmd_get_discount_types', { token });
            setDiscountTypesList(list);
        } catch (err) {
            console.error('Failed to fetch discount types:', err);
        }
    };

    useEffect(() => {
        fetchDiscountTypes();
    }, [token]);

    const handleSaveDiscountType = async () => {
        setDiscountSubmitting(true);
        try {
            await apiCall('cmd_upsert_discount_type', {
                token,
                id: editingDiscountId,
                name: newDiscountName,
                percentage: newDiscountPercentage,
            });
            clearDiscountForm();
            await fetchDiscountTypes();
            setSuccessMessage('تم حفظ بند التخفيض بنجاح.');
        } catch (err: any) {
            setErrorMessage(err.message || 'فشل في حفظ بند التخفيض.');
        } finally {
            setDiscountSubmitting(false);
        }
    };

    const handleEditDiscountType = (dt: any) => {
        setEditingDiscountId(dt.id);
        setNewDiscountName(dt.name);
        setNewDiscountPercentage(dt.percentage);
    };

    const handleDeleteDiscountType = async (id: number) => {
        if (!confirm('هل أنت متأكد من رغبتك في حذف بند التخفيض هذا؟ سيتم إزالته من جميع الطلاب المرتبطين به.')) return;
        try {
            await apiCall('cmd_delete_discount_type', { token, id });
            await fetchDiscountTypes();
            setSuccessMessage('تم حذف بند التخفيض بنجاح.');
        } catch (err: any) {
            setErrorMessage(err.message || 'فشل في حذف بند التخفيض.');
        }
    };

    const clearDiscountForm = () => {
        setEditingDiscountId(null);
        setNewDiscountName('');
        setNewDiscountPercentage(0);
    };

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const list = await apiCall<SettingItem[]>('cmd_get_settings', { token });
                list.forEach(s => {
                    if (s.key === 'school_name') setSchoolName(s.value);
                    else if (s.key === 'school_phone') setSchoolPhone(s.value);
                    else if (s.key === 'school_email') setSchoolEmail(s.value);
                    else if (s.key === 'school_address') setSchoolAddress(s.value);
                    else if (s.key === 'school_website') setSchoolWebsite(s.value);
                    else if (s.key === 'school_logo') setSchoolLogo(s.value);
                    else if (s.key === 'auto_backup_frequency') setAutoBackupFrequency(s.value);
                    else if (s.key === 'auto_backup_directory') setAutoBackupDirectory(s.value);
                });
            } catch (err: any) {
                setErrorMessage('فشل في تحميل الإعدادات من النظام.');
            } finally {
                setLoading(false);
            }
        };
        fetchSettings();
    }, [token]);

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > 1024 * 1024) { // 1MB limit
            alert('حجم الشعار كبير جداً. يرجى اختيار صورة أصغر من 1 ميجابايت.');
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            if (event.target?.result) {
                setSchoolLogo(event.target.result as string);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleRemoveLogo = () => {
        setSchoolLogo('');
    };

    const [openingLogs, setOpeningLogs] = useState(false);

    const handleOpenLogsDirectory = async () => {
        setOpeningLogs(true);
        try {
            await apiCall('cmd_open_logs_directory', { token });
        } catch (err: any) {
            alert('حدث خطأ أثناء فتح مجلد سجل الأخطاء: ' + err.message);
        } finally {
            setOpeningLogs(false);
        }
    };

    const handleSelectDirectory = async () => {
        setSelectingDir(true);
        try {
            const path = await apiCall<string | null>('cmd_select_directory', { token });
            if (path) {
                setAutoBackupDirectory(path);
            }
        } catch (err: any) {
            alert('حدث خطأ أثناء اختيار المجلد: ' + err.message);
        } finally {
            setSelectingDir(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setSuccessMessage('');
        setErrorMessage('');

        const settingsToSave = [
            { key: 'school_name', value: schoolName },
            { key: 'school_phone', value: schoolPhone },
            { key: 'school_email', value: schoolEmail },
            { key: 'school_address', value: schoolAddress },
            { key: 'school_website', value: schoolWebsite },
            { key: 'school_logo', value: schoolLogo },
            { key: 'auto_backup_frequency', value: autoBackupFrequency },
            { key: 'auto_backup_directory', value: autoBackupDirectory }
        ];

        try {
            for (const setting of settingsToSave) {
                await apiCall('cmd_save_setting', { 
                    token, 
                    key: setting.key, 
                    value: setting.value 
                });
            }
            await refresh(); // Refresh global settings context
            setSuccessMessage('تم حفظ إعدادات النظام بنجاح.');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err: any) {
            setErrorMessage(err.message || 'حدث خطأ أثناء حفظ الإعدادات.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="loader-circle" />
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">إعدادات النظام</h2>
                    <p className="text-slate-500 font-medium">إدارة هوية المدرسة، الشعار، وإعدادات النظام الأساسية</p>
                </div>
            </div>

            {successMessage && (
                <div className="bg-success-emerald/10 border border-success-emerald/20 text-success-emerald p-4 rounded-2xl text-sm font-black flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-success-emerald animate-pulse" />
                    {successMessage}
                </div>
            )}

            {errorMessage && (
                <div className="bg-danger-red/10 border border-danger-red/20 text-danger-red p-4 rounded-2xl text-sm font-black flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-danger-red" />
                    {errorMessage}
                </div>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Right Column: General Info Form */}
                <div className="lg:col-span-2 bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 space-y-6">
                    <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-6">
                        <Building2 className="text-accent-blue" size={20} />
                        <h3 className="font-display font-bold text-lg text-primary-navy">بيانات هوية المدرسة</h3>
                    </div>

                    <div className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">اسم المؤسسة التعليمية</label>
                            <input 
                                type="text"
                                value={schoolName}
                                onChange={e => setSchoolName(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                placeholder="مثال: مدرسة قرطبة الثانوية الخاصة"
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2 flex items-center gap-1">
                                    <Phone size={12} /> رقم الهاتف
                                </label>
                                <input 
                                    type="text"
                                    value={schoolPhone}
                                    onChange={e => setSchoolPhone(e.target.value)}
                                    className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none text-left"
                                    placeholder="+249XXXXXXXXX"
                                    dir="ltr"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2 flex items-center gap-1">
                                    <Mail size={12} /> البريد الإلكتروني
                                </label>
                                <input 
                                    type="email"
                                    value={schoolEmail}
                                    onChange={e => setSchoolEmail(e.target.value)}
                                    className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none text-left"
                                    placeholder="info@school.com"
                                    dir="ltr"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2 flex items-center gap-1">
                                <MapPin size={12} /> العنوان الفعلي للمؤسسة
                            </label>
                            <input 
                                type="text"
                                value={schoolAddress}
                                onChange={e => setSchoolAddress(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none"
                                placeholder="الولاية، المدينة، الحي، الشارع الرئيسي"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2 flex items-center gap-1">
                                <Globe size={12} /> الموقع الإلكتروني
                            </label>
                            <input 
                                type="text"
                                value={schoolWebsite}
                                onChange={e => setSchoolWebsite(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-bold text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none text-left"
                                placeholder="www.school.com"
                                dir="ltr"
                            />
                        </div>
                    </div>
                </div>

                {/* Left Column: Logo & System Settings */}
                <div className="space-y-8">
                    {/* Logo Box */}
                    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 space-y-6">
                        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                            <ImageIcon className="text-accent-blue" size={20} />
                            <h3 className="font-display font-bold text-lg text-primary-navy">شعار المدرسة</h3>
                        </div>

                        <div className="flex flex-col items-center justify-center space-y-4">
                            <div className="w-40 h-40 rounded-3xl bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden relative group transition-all">
                                {schoolLogo ? (
                                    <>
                                        <img src={schoolLogo} alt="Logo Preview" className="w-full h-full object-contain p-2" />
                                        <div className="absolute inset-0 bg-primary-navy/40 backdrop-blur-sm opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                                            <button 
                                                type="button"
                                                onClick={handleRemoveLogo}
                                                className="p-3 bg-red-600 hover:bg-red-700 text-white rounded-full transition-transform hover:scale-110 shadow-lg"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <div className="flex flex-col items-center justify-center text-slate-400">
                                        <ImageIcon size={32} className="mb-2 opacity-50" />
                                        <span className="text-xs font-bold">لا يوجد شعار</span>
                                    </div>
                                )}
                            </div>

                            <label className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 py-3 rounded-2xl font-bold flex items-center justify-center gap-2 cursor-pointer transition-all text-sm">
                                <Upload size={16} />
                                <span>رفع شعار جديد</span>
                                <input 
                                    type="file"
                                    accept="image/*"
                                    onChange={handleLogoUpload}
                                    className="hidden"
                                />
                            </label>
                            <p className="text-[10px] text-slate-400 font-bold text-center">يدعم صيغ PNG, JPG بحد أقصى 1 ميجابايت. يُنصح بخلفية شفافة.</p>
                        </div>
                    </div>

                    {/* System Settings Box */}
                    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 space-y-6">
                        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                            <Database className="text-accent-blue" size={20} />
                            <h3 className="font-display font-bold text-lg text-primary-navy">النسخ الاحتياطي التلقائي</h3>
                        </div>

                        <div className="space-y-4">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">تكرار النسخ التلقائي</label>
                            <select 
                                value={autoBackupFrequency}
                                onChange={e => setAutoBackupFrequency(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 font-black text-slate-700 focus:ring-4 focus:ring-accent-blue/10 transition-all outline-none cursor-pointer"
                            >
                                <option value="off">معطل</option>
                                <option value="daily">يومياً</option>
                                <option value="weekly">أسبوعياً</option>
                                <option value="monthly">شهرياً</option>
                            </select>
                        </div>

                        <div className="space-y-4">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-2">مجلد حفظ النسخ التلقائية</label>
                            <div className="flex gap-2">
                                <input 
                                    type="text"
                                    readOnly
                                    value={autoBackupDirectory || 'لم يتم تحديد مجلد'}
                                    className="flex-1 bg-slate-50 border-none rounded-2xl px-4 py-3 font-bold text-slate-600 text-xs truncate outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={handleSelectDirectory}
                                    disabled={selectingDir}
                                    className="bg-accent-blue hover:bg-accent-blue/90 text-white px-4 py-3 rounded-2xl font-bold text-xs transition-all disabled:opacity-50"
                                >
                                    {selectingDir ? 'جاري...' : 'اختر مجلد'}
                                </button>
                            </div>
                            <p className="text-[10px] text-slate-400 font-bold leading-relaxed">
                                سيقوم النظام بجدولة عمليات نسخ احتياطي تلقائي لقاعدة البيانات وحفظها في المجلد المختار بناءً على اختيارك.
                            </p>
                        </div>
                    </div>

                    {/* Technical Support & Logs Box */}
                    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 space-y-6">
                        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                            <FileText className="text-accent-blue" size={20} />
                            <h3 className="font-display font-bold text-lg text-primary-navy">الدعم الفني وتشخيص الأعطال</h3>
                        </div>

                        <div className="space-y-4">
                            <p className="text-xs text-slate-500 font-medium leading-relaxed">
                                يقوم النظام بجمع وتسجيل الأخطاء البرمجية والتحذيرات محلياً في ملف سجلات آمن ومحمي بالكامل لحفظ خصوصية بيانات المدرسة.
                            </p>
                            <button
                                type="button"
                                onClick={handleOpenLogsDirectory}
                                disabled={openingLogs}
                                className="w-full bg-slate-50 hover:bg-slate-100 text-slate-700 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 border border-slate-200 transition-all text-xs"
                            >
                                {openingLogs ? <RefreshCw className="animate-spin" size={14} /> : <FileText size={14} />}
                                <span>فتح مجلد سجل الأخطاء (Logs)</span>
                            </button>
                            <p className="text-[10px] text-slate-400 font-bold leading-relaxed">
                                عند طلب الدعم الفني، يمكنك النقر على الزر أعلاه وإرسال ملف السجلات (schoolsystem.log) لفريق التطوير لمساعدتك في حل المشكلة بسرعة.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Submit Row */}
                <div className="lg:col-span-3">
                    <button 
                        type="submit"
                        disabled={saving}
                        className="w-full bg-primary-navy hover:bg-primary-navy/90 text-white py-5 rounded-2xl font-black flex items-center justify-center gap-3 shadow-xl shadow-primary-navy/20 transition-all disabled:opacity-50"
                    >
                        {saving ? <RefreshCw className="animate-spin" size={16} /> : <Save size={16} />}
                        <span>{saving ? 'جاري حفظ التغييرات...' : 'حفظ الإعدادات بالكامل'}</span>
                    </button>
                </div>
            </form>

            {/* Discount Types Management */}
            <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                        <Wallet className="text-accent-blue" size={20} />
                        <h3 className="font-display font-bold text-lg text-primary-navy">إدارة بنود تخفيض الرسوم الدراسية</h3>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Add/Edit Discount Type Form */}
                    <div className="md:col-span-1 bg-slate-50 p-6 rounded-2xl space-y-4">
                        <h4 className="font-bold text-slate-700 text-sm">
                            {editingDiscountId ? 'تعديل بند تخفيض' : 'إضافة بند تخفيض جديد'}
                        </h4>
                        
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-400">اسم بند التخفيض</label>
                                <input
                                    type="text"
                                    value={newDiscountName}
                                    onChange={e => setNewDiscountName(e.target.value)}
                                    placeholder="مثال: أبناء المعلمين"
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm font-bold text-slate-700 outline-none focus:border-accent-blue/30"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-400">نسبة التخفيض (%)</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={newDiscountPercentage || ''}
                                    onChange={e => setNewDiscountPercentage(Number(e.target.value))}
                                    placeholder="نسبة الخصم المئوية"
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm font-bold text-slate-700 outline-none focus:border-accent-blue/30"
                                />
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={handleSaveDiscountType}
                                    disabled={discountSubmitting || !newDiscountName || newDiscountPercentage < 0}
                                    className="flex-1 bg-accent-blue hover:bg-accent-blue/90 text-white font-bold py-2 rounded-xl text-xs transition-all disabled:opacity-50"
                                >
                                    {discountSubmitting ? 'جاري...' : (editingDiscountId ? 'حفظ التعديل' : 'إضافة')}
                                </button>
                                {editingDiscountId && (
                                    <button
                                        type="button"
                                        onClick={clearDiscountForm}
                                        className="bg-slate-200 hover:bg-slate-300 text-slate-600 font-bold px-3 rounded-xl text-xs transition-all"
                                    >
                                        إلغاء
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Discount Types List */}
                    <div className="md:col-span-2 space-y-4">
                        <h4 className="font-bold text-slate-700 text-sm">البنود الحالية ونسب التخفيض المطبقة</h4>
                        
                        {discountTypesList.length === 0 ? (
                            <p className="text-xs text-slate-400 font-medium">لا توجد بنود تخفيض مضافة حالياً.</p>
                        ) : (
                            <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden bg-slate-50/50">
                                {discountTypesList.map(dt => (
                                    <div key={dt.id} className="flex items-center justify-between p-4 bg-white hover:bg-slate-50 transition-colors">
                                        <div>
                                            <p className="font-bold text-slate-700 text-sm">{dt.name}</p>
                                            <p className="text-xs text-emerald-600 font-black">خصم {dt.percentage}% من رسوم الصف</p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleEditDiscountType(dt)}
                                                className="p-2 text-slate-400 hover:text-accent-blue hover:bg-slate-100 rounded-lg transition-all"
                                                title="تعديل"
                                            >
                                                <Edit3 size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteDiscountType(dt.id)}
                                                className="p-2 text-slate-400 hover:text-danger-red hover:bg-red-50 rounded-lg transition-all"
                                                title="حذف"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Settings;
