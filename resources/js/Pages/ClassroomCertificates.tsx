import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiCall, getToken } from '../services/api';
import { useSettings } from '../contexts/SettingsContext';
import { 
  Printer, 
  ArrowRight,
  RotateCcw,
  Edit3,
  CheckCircle,
  Sliders,
  Users,
  GraduationCap,
  Sparkles,
  ChevronDown
} from 'lucide-react';

interface ReportItem {
  subject_name: string;
  passing_grade: number;
  max_grade: number;
  score: string | number | null;
  appreciation: string;
  is_pass: boolean;
}

interface StudentCertData {
  student: {
    id: number;
    full_name: string;
    father_name: string;
    classroom: string;
    admission_number: string;
  };
  term: {
    name: string;
    year: string;
  };
  reportData: ReportItem[];
  totalScore: number;
  average: number;
  rank?: string;
}

interface StudentOverride {
  customTitle?: string;
  customStudentName?: string;
  customClassroom?: string;
  customRank?: string;
  customOverallAppr?: string;
  mowazaba?: string;
  musharaka?: string;
  mulahedhat?: string;
  activityName?: string;
  activityAppr?: string;
}

interface Classroom {
  id: number;
  name: string;
}

interface Term {
  id: number;
  name: string;
  year: string;
}

export default function ClassroomCertificates() {
  const [searchParams, setSearchParams] = useSearchParams();
  const token = getToken();
  const { settings } = useSettings();

  const selectedClassroomId = searchParams.get('classroomId') || '';
  const selectedTermId = searchParams.get('termId') || '';

  // Classrooms and Terms queries for selectors
  const { data: classrooms = [] } = useQuery<Classroom[]>({
    queryKey: ['classrooms'],
    queryFn: () => apiCall<Classroom[]>('cmd_get_classrooms', { token }),
  });

  const { data: terms = [] } = useQuery<Term[]>({
    queryKey: ['terms'],
    queryFn: () => apiCall<Term[]>('cmd_get_terms', { token }),
  });

  // Main Classroom Certificates Query
  const { data: certificatesData = [], error: queryError, isLoading, refetch } = useQuery<StudentCertData[], Error>({
    queryKey: ['classroomCertificates', selectedClassroomId, selectedTermId],
    queryFn: () => apiCall<StudentCertData[]>('cmd_get_classroom_certificates', {
      token,
      classroom_id: Number(selectedClassroomId),
      term_id: Number(selectedTermId),
    }),
    enabled: !!selectedClassroomId && !!selectedTermId,
    retry: false,
  });

  // Per-student overrides map state: studentId -> StudentOverride
  const [overridesMap, setOverridesMap] = useState<Record<number, StudentOverride>>({});
  
  // Currently open edit drawer for a student ID
  const [activeEditingStudentId, setActiveEditingStudentId] = useState<number | null>(null);

  const calculateOverallAppreciation = (avg: number) => {
    if (avg >= 90) return 'ممتاز';
    if (avg >= 80) return 'جيد جداً';
    if (avg >= 70) return 'جيد';
    if (avg >= 50) return 'وسط';
    return 'دون الوسط';
  };

  const updateStudentOverride = (studentId: number, field: keyof StudentOverride, value: string) => {
    setOverridesMap(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: value
      }
    }));
  };

  const getStudentOverride = (cert: StudentCertData): StudentOverride => {
    const studentId = cert.student.id;
    const existing = overridesMap[studentId] || {};
    return {
      customTitle: existing.customTitle !== undefined ? existing.customTitle : `نتيجة ${cert.term.name} – ${cert.term.year}م`,
      customStudentName: existing.customStudentName !== undefined ? existing.customStudentName : cert.student.full_name,
      customClassroom: existing.customClassroom !== undefined ? existing.customClassroom : cert.student.classroom,
      customRank: existing.customRank !== undefined ? existing.customRank : (cert.rank ? `المركز ${cert.rank}` : 'الأول'),
      customOverallAppr: existing.customOverallAppr !== undefined ? existing.customOverallAppr : calculateOverallAppreciation(cert.average),
      mowazaba: existing.mowazaba !== undefined ? existing.mowazaba : 'ممتاز',
      musharaka: existing.musharaka !== undefined ? existing.musharaka : 'متميز',
      mulahedhat: existing.mulahedhat !== undefined ? existing.mulahedhat : 'طالب مجتهد ومواظب',
      activityName: existing.activityName !== undefined ? existing.activityName : 'النشاط الثقافي والرياضي',
      activityAppr: existing.activityAppr !== undefined ? existing.activityAppr : 'ممتاز',
    };
  };

  const handlePrint = () => {
    window.print();
  };

  const modifiedCount = Object.keys(overridesMap).length;

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 font-sans rtl flex flex-col items-center">
      {/* Top Header & Selectors Bar */}
      <div className="w-full max-w-[210mm] mb-6 space-y-4 no-print">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-display font-black text-primary-navy flex items-center gap-2">
              <GraduationCap size={24} className="text-accent-blue" />
              <span>طباعة وتعديل شهادات الصف الكلية</span>
            </h2>
            <p className="text-xs font-bold text-slate-400 mt-1">
              استعراض شهادات كافة طلاب المستوى، وتعديل أي شهادة مستقلاً قبل الطباعة الجماعية بصفحات A4
            </p>
          </div>

          <Link 
            to="/reports"
            className="flex items-center gap-2 text-slate-600 font-bold bg-slate-100 hover:bg-slate-200 px-5 py-2.5 rounded-2xl text-xs transition-all"
          >
            <ArrowRight size={16} />
            <span>العودة للتقارير</span>
          </Link>
        </div>

        {/* Level and Term Selectors Card */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-1.5">
            <label className="text-xs font-black text-slate-500">اختر المستوى الدراسي / الصف:</label>
            <select
              value={selectedClassroomId}
              onChange={(e) => setSearchParams({ classroomId: e.target.value, termId: selectedTermId })}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold text-slate-700 outline-none focus:border-accent-blue cursor-pointer"
            >
              <option value="">-- اختر الصف الدراسي --</option>
              {classrooms.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-black text-slate-500">اختر الامتحان / الفترة الدراسية:</label>
            <select
              value={selectedTermId}
              onChange={(e) => setSearchParams({ classroomId: selectedClassroomId, termId: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold text-slate-700 outline-none focus:border-accent-blue cursor-pointer"
            >
              <option value="">-- اختر الامتحان / الفترة --</option>
              {terms.map(t => (
                <option key={t.id} value={t.id}>{t.name} ({t.year}م)</option>
              ))}
            </select>
          </div>

          <div>
            <button
              onClick={handlePrint}
              disabled={!selectedClassroomId || !selectedTermId || certificatesData.length === 0}
              className="w-full bg-primary-navy hover:bg-slate-800 text-white font-black py-3.5 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 text-xs disabled:opacity-50"
            >
              <Printer size={16} />
              <span>طباعة جميع الشهادات (A4)</span>
            </button>
          </div>
        </div>

        {/* Quick Jump Bar & Modification Status */}
        {certificatesData.length > 0 && (
          <div className="bg-slate-900 text-white p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs font-bold">
            <div className="flex items-center gap-3">
              <span className="bg-accent-blue text-white px-3 py-1 rounded-full font-black arabic-number">
                {certificatesData.length} شهادات جاهزة للطباعة
              </span>
              {modifiedCount > 0 && (
                <span className="bg-amber-500 text-white px-3 py-1 rounded-full font-black flex items-center gap-1">
                  <Sparkles size={12} />
                  <span>تم تعديل {modifiedCount} شهادات أوفلاين</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-300">الانتقال السريع لطالب:</span>
              <select
                onChange={(e) => {
                  const el = document.getElementById(`cert-student-${e.target.value}`);
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="bg-white/10 text-white border border-white/20 rounded-xl px-3 py-1.5 outline-none cursor-pointer"
              >
                <option value="" className="text-slate-800">-- اختر اسماً للتمرير --</option>
                {certificatesData.map(c => (
                  <option key={c.student.id} value={c.student.id} className="text-slate-800">
                    {c.student.full_name} ({c.rank ? `المركز ${c.rank}` : ''})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {!selectedClassroomId || !selectedTermId ? (
        <div className="w-full max-w-[210mm] bg-white rounded-3xl p-16 text-center space-y-4 border border-slate-200 shadow-sm no-print">
          <GraduationCap size={48} className="mx-auto text-slate-300" />
          <h3 className="text-lg font-black text-slate-700">يرجى اختيار الصف الدراسي والامتحان للبدء</h3>
          <p className="text-xs font-bold text-slate-400 max-w-sm mx-auto">
            قم باختيار المستوى الدراسي والفترة من القائمة أعلاه لاستعراض وتعديل وطباعة شهادات كافة طلاب الصف.
          </p>
        </div>
      ) : isLoading ? (
        <div className="py-20 text-center space-y-3">
          <div className="loader-circle mx-auto" />
          <p className="text-slate-500 font-black text-sm">جاري جلب شهادات طلاب الصف...</p>
        </div>
      ) : queryError ? (
        <div className="w-full max-w-[210mm] bg-white rounded-3xl p-12 text-center space-y-4 border border-slate-200 shadow-sm no-print">
          <RotateCcw size={36} className="mx-auto text-rose-500" />
          <h3 className="text-base font-black text-slate-800">تنبيه الشهادات</h3>
          <p className="text-xs font-bold text-slate-500">{queryError.message}</p>
        </div>
      ) : certificatesData.length === 0 ? (
        <div className="w-full max-w-[210mm] bg-white rounded-3xl p-12 text-center space-y-4 border border-slate-200 shadow-sm no-print">
          <Users size={36} className="mx-auto text-slate-300" />
          <h3 className="text-base font-black text-slate-800">لا توجد شهادات مسجلة لهذا الصف</h3>
          <p className="text-xs font-bold text-slate-400">تأكد من رصد درجات المواد لطلاب هذا الصف أولاً.</p>
        </div>
      ) : (
        /* Sequence of Printable Student Certificates */
        <div className="space-y-12 w-full max-w-[210mm]">
          {certificatesData.map((cert) => {
            const studentId = cert.student.id;
            const override = getStudentOverride(cert);
            const isEditing = activeEditingStudentId === studentId;

            const totalMaxScore = cert.reportData.reduce((s, r) => s + r.max_grade, 0);

            return (
              <div 
                key={studentId}
                id={`cert-student-${studentId}`}
                className="cert-page-wrapper relative"
              >
                {/* Per-student Action Header (No Print) */}
                <div className="no-print mb-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="bg-primary-navy text-white text-xs font-black px-3 py-1 rounded-xl">
                      {cert.student.full_name}
                    </span>
                    <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-xl">
                      {override.customRank}
                    </span>
                  </div>

                  <button
                    onClick={() => setActiveEditingStudentId(isEditing ? null : studentId)}
                    className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
                      isEditing ? 'bg-amber-500 text-white shadow-md' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <Edit3 size={14} />
                    <span>{isEditing ? 'إغلاق التعديل الخـاص' : 'تعديل شهادة هذا الطالب ✏️'}</span>
                  </button>
                </div>

                {/* Per-student Edit Drawer Panel */}
                {isEditing && (
                  <div className="no-print mb-6 bg-slate-900 text-white border border-slate-700 rounded-3xl p-6 shadow-xl space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <h4 className="font-black text-sm text-amber-400 flex items-center gap-2">
                        <Sliders size={16} />
                        <span>لوحة التعديل الخاص بالطالب: ({cert.student.full_name})</span>
                      </h4>
                      <span className="text-[11px] font-bold text-slate-400">التعديل في هذه اللوحة ينطبق فقط على هذا الطالب بدون المساس ببقية الشهادات</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-bold text-slate-300">
                      {/* Title Subtitle Override */}
                      <div className="space-y-1">
                        <label className="text-slate-400">عنوان الشهادة الخـاص:</label>
                        <input 
                          type="text"
                          value={override.customTitle}
                          onChange={(e) => updateStudentOverride(studentId, 'customTitle', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Custom Student Name */}
                      <div className="space-y-1">
                        <label className="text-slate-400">اسم الطالب بالعرض:</label>
                        <input 
                          type="text"
                          value={override.customStudentName}
                          onChange={(e) => updateStudentOverride(studentId, 'customStudentName', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Rank Override */}
                      <div className="space-y-1">
                        <label className="text-slate-400">الترتيب الخـاص (المركز):</label>
                        <input 
                          type="text"
                          value={override.customRank}
                          onChange={(e) => updateStudentOverride(studentId, 'customRank', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Overall Appreciation Override */}
                      <div className="space-y-1">
                        <label className="text-slate-400">التقدير العام الخـاص:</label>
                        <input 
                          type="text"
                          value={override.customOverallAppr}
                          onChange={(e) => updateStudentOverride(studentId, 'customOverallAppr', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Mowazaba */}
                      <div className="space-y-1">
                        <label className="text-slate-400">المواظبة:</label>
                        <input 
                          type="text"
                          value={override.mowazaba}
                          onChange={(e) => updateStudentOverride(studentId, 'mowazaba', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Musharaka */}
                      <div className="space-y-1">
                        <label className="text-slate-400">المشاركة:</label>
                        <input 
                          type="text"
                          value={override.musharaka}
                          onChange={(e) => updateStudentOverride(studentId, 'musharaka', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Mulahedhat */}
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-slate-400">الملاحظات السلوكية الخاصة:</label>
                        <input 
                          type="text"
                          value={override.mulahedhat}
                          onChange={(e) => updateStudentOverride(studentId, 'mulahedhat', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Activity Name */}
                      <div className="space-y-1">
                        <label className="text-slate-400">النشاط والجمعيات الخـاص:</label>
                        <input 
                          type="text"
                          value={override.activityName}
                          onChange={(e) => updateStudentOverride(studentId, 'activityName', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Activity Appr */}
                      <div className="space-y-1">
                        <label className="text-slate-400">تقدير النشاط الخـاص:</label>
                        <input 
                          type="text"
                          value={override.activityAppr}
                          onChange={(e) => updateStudentOverride(studentId, 'activityAppr', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Printable Certificate Container (A4 Portrait) */}
                <div 
                  className="a4-container relative bg-white shadow-2xl print:shadow-none font-sans text-slate-900 p-8 flex flex-col justify-between select-none"
                  style={{
                    width: '210mm',
                    minHeight: '297mm',
                    boxSizing: 'border-box',
                    border: '12px double #1e293b',
                    margin: '0 auto',
                    pageBreakAfter: 'always'
                  }}
                >
                  {/* HEADER SECTION WITH TOP-RIGHT AND TOP-LEFT LOGOS */}
                  <div className="relative text-center space-y-1 pt-2 border-b-2 border-slate-900 pb-4">
                    <div className="absolute top-0 right-0 w-24 h-24 flex items-center justify-center">
                      <img 
                        src="/images/school_logo.png" 
                        alt="شعار المدرسة" 
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>

                    <div className="absolute top-0 left-0 w-24 h-24 flex items-center justify-center">
                      <img 
                        src="/images/school_logo.png" 
                        alt="شعار المدرسة" 
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>

                    <p className="text-xs font-bold text-slate-700">بسم الله الرحمن الرحيم</p>
                    <h4 className="text-sm font-black text-slate-800">جمهورية السودان – ولاية كسلا</h4>
                    <h4 className="text-sm font-black text-slate-800">وزارة التربية والتوجيه – إدارة التعليم غير الحكومي</h4>
                    <h1 className="text-2xl font-black text-primary-navy tracking-tight my-1 px-20">
                      {settings.school_name || 'مؤسسة بشائر الخير التعليمية الخاصة'}
                    </h1>
                    <h3 className="text-base font-black text-accent-blue border-y border-slate-300 py-1 inline-block px-6">
                      {override.customTitle}
                    </h3>
                    <div className="pt-2 text-right">
                      <span className="text-sm font-black text-slate-800 border-b border-slate-400 pb-0.5">
                        الصف: {override.customClassroom}
                      </span>
                    </div>
                  </div>

                  {/* STUDENT INFO LINE */}
                  <div className="flex items-center justify-between my-4 text-sm font-black text-slate-900">
                    <div className="flex-1 flex items-center gap-2">
                      <span>الاسم:</span>
                      <span className="border-b-2 border-dotted border-slate-800 flex-1 px-2 text-base font-black text-primary-navy">
                        {override.customStudentName}
                      </span>
                    </div>
                    <div className="w-56 flex items-center gap-2 justify-end">
                      <span>الترتيب:</span>
                      <span className="border-b-2 border-dotted border-slate-800 px-3 text-base font-black text-amber-700">
                        {override.customRank}
                      </span>
                    </div>
                  </div>

                  {/* HORIZONTAL GRADES MATRIX TABLE */}
                  <div className="my-4 overflow-hidden border-2 border-slate-900 rounded-lg">
                    <table className="w-full text-center border-collapse text-xs font-black">
                      <tbody>
                        {/* Row 1: Subject Names */}
                        <tr className="bg-slate-100 border-b-2 border-slate-900 text-slate-900">
                          <td className="p-2 border-l-2 border-slate-900 w-28 bg-slate-200 font-black text-sm">المادة</td>
                          {cert.reportData.map((r, i) => (
                            <td key={i} className="p-2 border-l border-slate-400">{r.subject_name}</td>
                          ))}
                          <td className="p-2 bg-slate-200 font-black text-sm text-primary-navy">المجموع</td>
                        </tr>

                        {/* Row 2: Max / Full Scores */}
                        <tr className="border-b border-slate-400 text-slate-700">
                          <td className="p-2 border-l-2 border-slate-900 bg-slate-100 font-black">الدرجة الكاملة</td>
                          {cert.reportData.map((r, i) => (
                            <td key={i} className="p-2 border-l border-slate-300 arabic-number">{r.max_grade}</td>
                          ))}
                          <td className="p-2 bg-slate-100 font-black arabic-number text-slate-900">{totalMaxScore}</td>
                        </tr>

                        {/* Row 3: Student Scores */}
                        <tr className="bg-white font-black text-sm">
                          <td className="p-2.5 border-l-2 border-slate-900 bg-slate-100 font-black text-slate-900">درجة التلميذ</td>
                          {cert.reportData.map((r, i) => (
                            <td key={i} className={`p-2.5 border-l border-slate-300 arabic-number ${r.score !== null && Number(r.score) < r.passing_grade ? 'text-rose-600 font-black' : 'text-slate-900'}`}>
                              {r.score !== null ? r.score : '---'}
                            </td>
                          ))}
                          <td className="p-2.5 bg-accent-blue/10 font-black text-base text-accent-blue arabic-number">{cert.totalScore}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* EVALUATION & PARTICIPATION BOXES */}
                  <div className="grid grid-cols-3 gap-4 my-4 items-center">
                    {/* Box 1: Mowazaba & Participation Table */}
                    <div className="border border-slate-800 rounded-lg p-2 bg-slate-50/50">
                      <h5 className="text-xs font-black text-center mb-1 text-slate-800">المواظبة والمشاركة</h5>
                      <table className="w-full text-center border-collapse text-[11px] font-bold">
                        <thead>
                          <tr className="border-b border-slate-400 bg-slate-200/60">
                            <th className="p-1 border-l border-slate-300">المواظبة</th>
                            <th className="p-1 border-l border-slate-300">المشاركة</th>
                            <th className="p-1">الملاحظات</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="h-10">
                            <td className="border-l border-slate-300 p-1 font-bold text-slate-800">{override.mowazaba}</td>
                            <td className="border-l border-slate-300 p-1 font-bold text-slate-800">{override.musharaka}</td>
                            <td className="p-1 font-bold text-slate-800">{override.mulahedhat}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Box 2: Center Golden Crest Badge - Overall Appreciation */}
                    <div className="flex flex-col items-center justify-center space-y-1">
                      <div className="relative w-28 h-28 flex items-center justify-center">
                        <svg className="absolute inset-0 w-full h-full text-amber-500 drop-shadow-sm" viewBox="0 0 100 100" fill="none">
                          <defs>
                            <linearGradient id={`goldGrad-${studentId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#fef08a" />
                              <stop offset="50%" stopColor="#f59e0b" />
                              <stop offset="100%" stopColor="#d97706" />
                            </linearGradient>
                            <linearGradient id={`innerGrad-${studentId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#ffffff" />
                              <stop offset="100%" stopColor="#fffbeb" />
                            </linearGradient>
                          </defs>
                          <path 
                            d="M50,5 L58,18 L73,12 L75,27 L90,28 L85,43 L97,50 L85,57 L90,72 L75,73 L73,88 L58,82 L50,95 L42,82 L27,88 L25,73 L10,72 L15,57 L3,50 L15,43 L10,28 L25,27 L27,12 L42,18 Z" 
                            fill={`url(#goldGrad-${studentId})`} 
                            stroke="#b45309" 
                            strokeWidth="1.5" 
                          />
                          <circle cx="50" cy="50" r="32" fill={`url(#innerGrad-${studentId})`} stroke="#d97706" strokeWidth="2" />
                          <circle cx="50" cy="50" r="28" fill="none" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2,2" />
                        </svg>
                        <div className="relative z-10 text-center px-2">
                          <span className="block text-[9px] font-black text-amber-900 tracking-tight border-b border-amber-300 pb-0.5 mb-0.5">
                            التقدير العام
                          </span>
                          <span className="block text-xs font-black text-primary-navy leading-tight">
                            {override.customOverallAppr}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Box 3: Activities & Societies */}
                    <div className="border border-slate-800 rounded-lg p-2 bg-slate-50/50">
                      <h5 className="text-xs font-black text-center mb-1 text-slate-800">النشاطات والجمعيات</h5>
                      <table className="w-full text-center border-collapse text-[11px] font-bold">
                        <thead>
                          <tr className="border-b border-slate-400 bg-slate-200/60">
                            <th className="p-1 border-l border-slate-300">النشاط</th>
                            <th className="p-1">التقدير</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="h-10">
                            <td className="border-l border-slate-300 p-1 font-bold text-slate-800">{override.activityName}</td>
                            <td className="p-1 font-bold text-slate-800">{override.activityAppr}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* FOOTER & SIGNATURES */}
                  <div className="mt-4 pt-4 border-t-2 border-slate-900 space-y-6">
                    {/* Grade Criteria Box */}
                    <div className="border-2 border-slate-800 rounded-xl p-3 text-center bg-slate-50/80 shadow-xs">
                      <p className="text-xs font-black text-slate-800">
                        معيار التقدير : ممتاز — جيد جداً — جيد — وسط — دون الوسط
                      </p>
                    </div>

                    {/* Signatures */}
                    <div className="flex items-center justify-between px-8 text-sm font-black text-slate-900 pt-4">
                      <div>
                        <span>مدير المدرسة: ..............................</span>
                      </div>
                      <div>
                        <span>الإدارة: ..............................</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page { size: A4 portrait; margin: 0 !important; }
          body * { visibility: hidden; }
          .a4-container, .a4-container * { visibility: visible; }
          .cert-page-wrapper { 
            page-break-after: always !important; 
            break-after: page !important;
          }
          .a4-container { 
            position: relative; 
            left: 0; 
            top: 0; 
            margin: 0 auto !important; 
            padding: 24px !important; 
            width: 210mm !important;
            height: 297mm !important;
            -webkit-print-color-adjust: exact; 
            print-color-adjust: exact; 
          }
          .no-print { display: none !important; }
        }
      `}} />
    </div>
  );
}
