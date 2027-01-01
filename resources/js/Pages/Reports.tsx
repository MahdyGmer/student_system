import React, { useState, useEffect } from 'react';
import { 
  Search, 
  FileText,
  Trophy,
  Printer,
  Users
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { useSettings } from '@/contexts/SettingsContext';



const Reports = () => {
    const token = getToken();
    const { settings } = useSettings();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedAcademicYear, setSelectedAcademicYear] = useState('');
    const [selectedClassroom, setSelectedClassroom] = useState('');
    const [selectedTerm, setSelectedTerm] = useState('');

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

    // 3. Fetch terms
    const { data: terms = [] } = useQuery({
        queryKey: ['terms', selectedAcademicYear],
        queryFn: () => apiCall<any[]>('cmd_get_terms', { token, academic_year_id: selectedAcademicYear ? Number(selectedAcademicYear) : null }),
        enabled: !!selectedAcademicYear,
    });

    // Set defaults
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

    useEffect(() => {
        if (terms.length > 0) {
            const exists = terms.some((t: any) => t.id.toString() === selectedTerm);
            if (!exists) {
                setSelectedTerm(terms[0].id.toString());
            }
        } else {
            setSelectedTerm('');
        }
    }, [terms, selectedTerm]);

    // 4. Fetch students using the new command with filters
    const { data: studentsData = [], isLoading: isLoadingStudents } = useQuery({
        queryKey: ['reportStudents', selectedAcademicYear, selectedClassroom],
        queryFn: () => apiCall<any[]>('cmd_get_report_students', { 
            token, 
            academic_year_id: selectedAcademicYear ? Number(selectedAcademicYear) : null,
            classroom_id: selectedClassroom ? Number(selectedClassroom) : null 
        }),
        enabled: !!selectedAcademicYear,
    });

    const filteredStudents = studentsData.filter((s: any) => 
        (s.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
        (s.admission_number || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-left-4 duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-display font-black text-primary-navy">الشهادات والنتائج الأكاديمية</h2>
                    <p className="text-slate-500 font-medium mt-1">استخرج الشهادات الدراسية الفردية للطلاب أو طباعة كافة شهادات الصف دفعة واحدة</p>
                </div>
                <Link
                    to={selectedClassroom && selectedTerm ? `/reports/classroom-certificates?classroomId=${selectedClassroom}&termId=${selectedTerm}` : `/reports/classroom-certificates`}
                    className="bg-primary-navy hover:bg-slate-800 text-white font-black px-6 py-3.5 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 text-xs"
                >
                    <Printer size={16} />
                    <span>طباعة جميع شهادات الصف (دفعة واحدة)</span>
                </Link>
            </div>

            {/* Filters Section */}
            <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-6">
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


                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">الفترة (للطباعة والشهادة)</label>
                    <select 
                        value={selectedTerm}
                        onChange={(e) => setSelectedTerm(e.target.value)}
                        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all cursor-pointer"
                    >
                        {terms.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mr-1">البحث السريع</label>
                    <div className="relative">
                        <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input 
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="ابحث بالاسم أو رقم القيد..."
                            className="w-full bg-slate-50 border-none rounded-2xl pr-12 pl-4 py-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-accent-blue/20 outline-none transition-all"
                        />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                {/* Main Table Column */}
                <div className="lg:col-span-3 space-y-6">
                    <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
                        <div className="p-8 border-b border-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <h3 className="font-display font-black text-xl text-primary-navy flex items-center gap-3">
                                <Users size={20} className="text-accent-blue" />
                                <span>قائمة الطلاب المفلترة للشهادات</span>
                            </h3>
                        </div>

                        {isLoadingStudents ? (
                            <div className="p-20 text-center"><div className="loader-circle mx-auto" /></div>
                        ) : filteredStudents.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-right" dir="rtl">
                                    <thead>
                                        <tr className="bg-slate-50 text-slate-400 text-[11px] uppercase tracking-widest font-black border-b border-slate-100">
                                            <th className="px-8 py-5">رقم القيد</th>
                                            <th className="px-8 py-5">الاسم الكامل</th>
                                            <th className="px-8 py-5">الصف</th>
                                            <th className="px-8 py-5 text-center">الجنس</th>
                                            <th className="px-8 py-5 text-center">تاريخ الميلاد</th>
                                            <th className="px-8 py-5 text-center">الشهادة</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredStudents.map((student: any) => (
                                            <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="px-8 py-5 font-mono text-sm text-slate-500 font-bold">{student.admission_number}</td>
                                                <td className="px-8 py-5 font-black text-primary-navy">{student.full_name}</td>
                                                <td className="px-8 py-5 font-bold text-slate-500">{student.classroom_name || student.classroom || 'غير محدد'}</td>
                                                <td className="px-8 py-5 text-center font-bold text-slate-400">{student.gender === 'female' ? 'أنثى' : 'ذكر'}</td>
                                                <td className="px-8 py-5 text-center font-mono text-sm text-slate-500">{student.date_of_birth}</td>
                                                <td className="px-8 py-5 text-center">
                                                    <Link 
                                                        to={`/students/${student.id}/certificate/${selectedTerm}`}
                                                        className="bg-accent-blue/10 text-accent-blue hover:bg-accent-blue hover:text-white px-4 py-2 rounded-xl font-black text-xs transition-all inline-flex items-center gap-1.5"
                                                    >
                                                        <span>استخراج</span>
                                                        <Printer size={14} />
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="p-20 text-center text-slate-400 font-bold">لا يوجد طلاب يطابقون الفلترة المحددة</div>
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
                        <h4 className="font-display font-black text-base mb-4 relative z-10">إحصائيات سريعة للفلاتر</h4>
                        <div className="space-y-4 relative z-10 text-sm">
                            <div className="flex justify-between items-center py-2 border-b border-white/10">
                                <span className="text-white/60">إجمالي طلاب الكشف:</span>
                                <span className="font-black text-accent-blue text-base">{filteredStudents.length}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-white/10">
                                <span className="text-white/60">ذكور:</span>
                                <span className="font-bold">{filteredStudents.filter((s: any) => s.gender === 'male').length}</span>
                            </div>
                            <div className="flex justify-between items-center py-2">
                                <span className="text-white/60">إناث:</span>
                                <span className="font-bold">{filteredStudents.filter((s: any) => s.gender === 'female').length}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Reports;
