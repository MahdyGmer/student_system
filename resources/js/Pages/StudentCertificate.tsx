import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '../services/api';
import { useSettings } from '../contexts/SettingsContext';
import { 
  Printer, 
  ArrowRight,
  RotateCcw,
  Edit3,
  CheckCircle,
  Sliders
} from 'lucide-react';
import type { StudentData, TermData } from '../types';

interface ReportItem {
  subject_name: string;
  passing_grade: number;
  max_grade: number;
  score: string | number | null;
  appreciation: string;
  is_pass: boolean;
}

interface CertResponse {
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

export default function StudentCertificate() {
  const { id, termId } = useParams<{ id: string; termId: string }>();
  const token = getToken();
  const { settings } = useSettings();
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Custom Live Editable States
  const [customTitle, setCustomTitle] = useState('');
  const [customStudentName, setCustomStudentName] = useState('');
  const [customClassroom, setCustomClassroom] = useState('');
  const [customRank, setCustomRank] = useState('');
  const [customOverallAppr, setCustomOverallAppr] = useState('');

  // Mowazaba & Participation State
  const [mowazaba, setMowazaba] = useState('ممتاز');
  const [musharaka, setMusharaka] = useState('متميز');
  const [mulahedhat, setMulahedhat] = useState('طالب مجتهد ومواظب');

  // Activities State
  const [activityName, setActivityName] = useState('النشاط الثقافي والرياضي');
  const [activityAppr, setActivityAppr] = useState('ممتاز');

  // Control Bar Edit Panel Toggle
  const [showEditPanel, setShowEditPanel] = useState(false);

  const { data: certResponse, error: queryError, isLoading } = useQuery<CertResponse, Error>({
    queryKey: ['studentCertificate', id, termId],
    queryFn: () => apiCall<CertResponse>('cmd_get_student_certificate', { 
      token, 
      student_id: Number(id), 
      term_id: Number(termId) 
    }),
    retry: false,
  });

  // Sync default database values into editable states when certResponse loads
  useEffect(() => {
    if (certResponse) {
      setCustomTitle(`نتيجة ${certResponse.term.name} – ${certResponse.term.year}م`);
      setCustomStudentName(certResponse.student.full_name);
      setCustomClassroom(certResponse.student.classroom);
      setCustomRank(certResponse.rank ? `المركز ${certResponse.rank}` : 'الأول');
      setCustomOverallAppr(calculateOverallAppreciation(certResponse.average));
    }
  }, [certResponse]);

  const handlePrint = () => {
    window.print();
  };

  const calculateOverallAppreciation = (avg: number) => {
    if (avg >= 90) return 'ممتاز';
    if (avg >= 80) return 'جيد جداً';
    if (avg >= 70) return 'جيد';
    if (avg >= 50) return 'وسط';
    return 'دون الوسط';
  };

  if (queryError) {
    return (
      <div className="min-h-screen bg-slate-100 py-8 px-4 font-sans rtl flex flex-col items-center justify-center">
        <div className="bg-white p-10 rounded-[32px] border border-slate-200 text-center max-w-md w-full space-y-6 shadow-sm">
          <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto">
            <RotateCcw size={32} />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-black text-slate-800">تعذر استخراج الشهادة</h3>
            <p className="text-slate-500 font-medium text-sm leading-relaxed">
              {queryError.message.includes("درجات") 
                ? queryError.message 
                : "لا يمكن استخراج شهادة لهذا الطالب لعدم وجود درجات مرصودة له في هذه الفترة."}
            </p>
          </div>
          <Link 
            to="/reports" 
            className="inline-block bg-primary-navy hover:bg-slate-800 text-white font-bold px-8 py-3.5 rounded-2xl transition-all shadow-md text-sm"
          >
            العودة للتقارير
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading || !certResponse) {
    return <div className="flex items-center justify-center min-h-screen"><div className="loader-circle" /></div>;
  }

  const { reportData, totalScore, average } = certResponse;
  const totalMaxScore = reportData.reduce((s, r) => s + r.max_grade, 0);
  const overallAppr = calculateOverallAppreciation(average);

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 font-sans rtl flex flex-col items-center">
      {/* Control Bar */}
      <div className="w-full max-w-[210mm] mb-6 flex flex-wrap items-center justify-between gap-3 no-print bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <Link 
          to="/reports"
          className="flex items-center gap-2 text-slate-500 font-bold hover:text-primary-navy transition-colors bg-slate-50 px-4 py-2 rounded-xl text-sm"
        >
          <ArrowRight size={16} />
          <span>العودة للتقارير</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowEditPanel(!showEditPanel)}
            className={`px-4 py-2 rounded-xl font-black text-xs flex items-center gap-2 transition-all ${showEditPanel ? 'bg-amber-500 text-white shadow-md' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            <Sliders size={15} />
            <span>{showEditPanel ? 'إغلاق لوحة التعديل' : 'تعديل بيانات الشهادة والتقييمات'}</span>
          </button>

          <button 
            onClick={handlePrint}
            className="bg-primary-navy text-white px-6 py-2 rounded-xl font-black flex items-center gap-2 hover:bg-slate-800 transition-all shadow-lg text-sm"
          >
            <Printer size={16} />
            <span>طباعة الشهادة</span>
          </button>
        </div>
      </div>

      {/* Live Customization Drawer Panel */}
      {showEditPanel && (
        <div className="w-full max-w-[210mm] mb-6 no-print bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h4 className="font-black text-sm text-primary-navy flex items-center gap-2">
              <Edit3 size={16} />
              <span>تعديل نصوص ورأسية وتقييمات الشهادة (تغيير فوري حي)</span>
            </h4>
            <span className="text-xs font-bold text-slate-400">التعديلات تنعكس فورياً على المعايرة والطباعة</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-bold">
            {/* Title Subtitle */}
            <div className="space-y-1">
              <label className="text-slate-500">عنوان الشهادة (مثل نتيجة الامتحان الشهري الأول - يونيو 2026م):</label>
              <input 
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Student Name Override */}
            <div className="space-y-1">
              <label className="text-slate-500">اسم الطالب في الشهادة:</label>
              <input 
                type="text"
                value={customStudentName}
                onChange={(e) => setCustomStudentName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Classroom Name Override */}
            <div className="space-y-1">
              <label className="text-slate-500">الصف الدراسي:</label>
              <input 
                type="text"
                value={customClassroom}
                onChange={(e) => setCustomClassroom(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Rank Override */}
            <div className="space-y-1">
              <label className="text-slate-500">الترتيب الأكاديمي (المركز):</label>
              <input 
                type="text"
                value={customRank}
                onChange={(e) => setCustomRank(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Overall Appreciation Override */}
            <div className="space-y-1">
              <label className="text-slate-500">التقدير العام (مثل: ممتاز، جيد جداً، وسط...):</label>
              <input 
                type="text"
                value={customOverallAppr}
                onChange={(e) => setCustomOverallAppr(e.target.value)}
                placeholder="ممتاز، جيد جداً، وسط..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Mowazaba */}
            <div className="space-y-1">
              <label className="text-slate-500">تقييم المواظبة:</label>
              <input 
                type="text"
                value={mowazaba}
                onChange={(e) => setMowazaba(e.target.value)}
                placeholder="ممتاز، مواظب، جيد..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Musharaka */}
            <div className="space-y-1">
              <label className="text-slate-500">تقييم المشاركة:</label>
              <input 
                type="text"
                value={musharaka}
                onChange={(e) => setMusharaka(e.target.value)}
                placeholder="متميز، مشارك..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Mulahedhat */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-slate-500">الملاحظات السلوكية:</label>
              <input 
                type="text"
                value={mulahedhat}
                onChange={(e) => setMulahedhat(e.target.value)}
                placeholder="طالب متميز ومجتهد..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Activity Name */}
            <div className="space-y-1">
              <label className="text-slate-500">اسم النشاط والجمعيات:</label>
              <input 
                type="text"
                value={activityName}
                onChange={(e) => setActivityName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>

            {/* Activity Appreciation */}
            <div className="space-y-1">
              <label className="text-slate-500">تقدير النشاط:</label>
              <input 
                type="text"
                value={activityAppr}
                onChange={(e) => setActivityAppr(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-bold outline-none focus:border-accent-blue"
              />
            </div>
          </div>
        </div>
      )}

      {/* Printable Certificate Page Container (A4 Portrait) */}
      <div 
        ref={containerRef} 
        className="a4-container relative bg-white shadow-2xl print:shadow-none font-sans text-slate-900 p-8 flex flex-col justify-between select-none"
        style={{
          width: '210mm',
          minHeight: '297mm',
          boxSizing: 'border-box',
          border: '12px double #1e293b',
          margin: '0 auto'
        }}
      >
        {/* HEADER SECTION WITH TOP-RIGHT AND TOP-LEFT LOGOS */}
        <div className="relative text-center space-y-1 pt-2 border-b-2 border-slate-900 pb-4">
          {/* Top Right Logo */}
          <div className="absolute top-0 right-0 w-24 h-24 flex items-center justify-center">
            <img 
              src="/images/school_logo.png" 
              alt="شعار المدرسة" 
              className="max-w-full max-h-full object-contain"
            />
          </div>

          {/* Top Left Logo */}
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
            {customTitle}
          </h3>
          <div className="pt-2 text-right">
            <span className="text-sm font-black text-slate-800 border-b border-slate-400 pb-0.5">
              الصف: {customClassroom}
            </span>
          </div>
        </div>

        {/* STUDENT INFO LINE */}
        <div className="flex items-center justify-between my-4 text-sm font-black text-slate-900">
          <div className="flex-1 flex items-center gap-2">
            <span>الاسم:</span>
            <span className="border-b-2 border-dotted border-slate-800 flex-1 px-2 text-base font-black text-primary-navy">
              {customStudentName}
            </span>
          </div>
          <div className="w-56 flex items-center gap-2 justify-end">
            <span>الترتيب:</span>
            <span className="border-b-2 border-dotted border-slate-800 px-3 text-base font-black text-amber-700">
              {customRank}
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
                {reportData.map((r, i) => (
                  <td key={i} className="p-2 border-l border-slate-400">{r.subject_name}</td>
                ))}
                <td className="p-2 bg-slate-200 font-black text-sm text-primary-navy">المجموع</td>
              </tr>

              {/* Row 2: Max / Full Scores */}
              <tr className="border-b border-slate-400 text-slate-700">
                <td className="p-2 border-l-2 border-slate-900 bg-slate-100 font-black">الدرجة الكاملة</td>
                {reportData.map((r, i) => (
                  <td key={i} className="p-2 border-l border-slate-300 arabic-number">{r.max_grade}</td>
                ))}
                <td className="p-2 bg-slate-100 font-black arabic-number text-slate-900">{totalMaxScore}</td>
              </tr>

              {/* Row 3: Student Scores */}
              <tr className="bg-white font-black text-sm">
                <td className="p-2.5 border-l-2 border-slate-900 bg-slate-100 font-black text-slate-900">درجة التلميذ</td>
                {reportData.map((r, i) => (
                  <td key={i} className={`p-2.5 border-l border-slate-300 arabic-number ${r.score !== null && Number(r.score) < r.passing_grade ? 'text-rose-600 font-black' : 'text-slate-900'}`}>
                    {r.score !== null ? r.score : '---'}
                  </td>
                ))}
                <td className="p-2.5 bg-accent-blue/10 font-black text-base text-accent-blue arabic-number">{totalScore}</td>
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
                  <td className="border-l border-slate-300 p-1 font-bold text-slate-800">{mowazaba}</td>
                  <td className="border-l border-slate-300 p-1 font-bold text-slate-800">{musharaka}</td>
                  <td className="p-1 font-bold text-slate-800">{mulahedhat}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Box 2: Center Golden Crest Badge - Overall Appreciation */}
          <div className="flex flex-col items-center justify-center space-y-1">
            <div className="relative w-28 h-28 flex items-center justify-center">
              {/* Elegant Gold Rosette Crest Badge SVG */}
              <svg className="absolute inset-0 w-full h-full text-amber-500 drop-shadow-sm" viewBox="0 0 100 100" fill="none">
                <defs>
                  <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                  <linearGradient id="innerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#fffbeb" />
                  </linearGradient>
                </defs>
                {/* 12-point Golden Rosette Starburst */}
                <path 
                  d="M50,5 L58,18 L73,12 L75,27 L90,28 L85,43 L97,50 L85,57 L90,72 L75,73 L73,88 L58,82 L50,95 L42,82 L27,88 L25,73 L10,72 L15,57 L3,50 L15,43 L10,28 L25,27 L27,12 L42,18 Z" 
                  fill="url(#goldGrad)" 
                  stroke="#b45309" 
                  strokeWidth="1.5" 
                />
                {/* Double Golden Inner Rings */}
                <circle cx="50" cy="50" r="32" fill="url(#innerGrad)" stroke="#d97706" strokeWidth="2" />
                <circle cx="50" cy="50" r="28" fill="none" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2,2" />
              </svg>
              <div className="relative z-10 text-center px-2">
                <span className="block text-[9px] font-black text-amber-900 tracking-tight border-b border-amber-300 pb-0.5 mb-0.5">
                  التقدير العام
                </span>
                <span className="block text-xs font-black text-primary-navy leading-tight">
                  {customOverallAppr || overallAppr}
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
                  <td className="border-l border-slate-300 p-1 font-bold text-slate-800">{activityName}</td>
                  <td className="p-1 font-bold text-slate-800">{activityAppr}</td>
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

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page { size: A4 portrait; margin: 0 !important; }
          body * { visibility: hidden; }
          .a4-container, .a4-container * { visibility: visible; }
          .a4-container { 
            position: absolute; 
            left: 0; 
            top: 0; 
            margin: 0 !important; 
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
