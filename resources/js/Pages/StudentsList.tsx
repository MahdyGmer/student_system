import React, { useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  FileSpreadsheet,
  X,
  Download,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiCall, getToken } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import StudentAvatar from '@/Components/StudentAvatar';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { useSettings } from '../contexts/SettingsContext';
import { stripOklchFromDocument } from '../utils/pdfHelper';



interface Student {
    id: number;
    full_name: string;
    admission_number: string;
    classroom_name?: string;
    date_of_birth: string;
    gender: string;
    image?: string;
    is_active?: boolean;
    discount_name?: string;
    discount_percentage?: number;
}

interface Classroom {
    id: number;
    name: string;
}

const StudentsList = () => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const token = getToken();
  const [search, setSearch] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [gender, setGender] = useState('');
  const [isActive, setIsActive] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const pdfReportRef = React.useRef<HTMLDivElement>(null);

  const toggleSelectAll = () => {
    if (selectedStudentIds.length === studentsList.length && studentsList.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(studentsList.map(s => s.id));
    }
  };

  const toggleSelectStudent = (id: number) => {
    setSelectedStudentIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkDeactivate = async () => {
    if (selectedStudentIds.length === 0) return;
    if (confirm(`هل أنت متأكد من تحويل (${selectedStudentIds.length}) طالب إلى بروفايل الطلاب السابقين؟`)) {
      try {
        for (const studentId of selectedStudentIds) {
          await apiCall('cmd_toggle_student_status', { token, student_id: studentId, is_active: false });
        }
        setSelectedStudentIds([]);
        refetch();
      } catch (err) {
        alert('حدث خطأ أثناء تحويل الطلاب للطلاب السابقين');
      }
    }
  };

  const toOpt = (v: string) => v === '' ? undefined : v;
  const toOptNum = (v: string) => v === '' ? undefined : Number(v);
  const toOptBool = (v: string) => v === '' ? undefined : v === '1';

  const { data: students, refetch } = useQuery<Student[]>({
    queryKey: ['students', search, classroomId, gender, isActive],
    queryFn: () => apiCall<Student[]>('cmd_get_students', {
      token, search: toOpt(search), classroom_id: toOptNum(classroomId),
      gender: toOpt(gender), is_active: toOptBool(isActive),
    }),
  });

  const { data: classrooms } = useQuery<Classroom[]>({
    queryKey: ['classrooms'],
    queryFn: () => apiCall<Classroom[]>('cmd_get_classrooms', { token }),
  });

  const studentsList = students || [];
  const classroomsList = classrooms || [];

  const handleSearch = (value: string) => {
    setSearch(value);
  };

  const handleDownloadPdf = async () => {
    if (!pdfReportRef.current || pdfDownloading || studentsList.length === 0) return;
    setPdfDownloading(true);

    try {
      const element = pdfReportRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc) => {
          stripOklchFromDocument(clonedDoc);
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = 210;
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      // Handle multi-page if content is taller than A4
      const a4Height = 297;
      if (pdfHeight <= a4Height) {
        pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      } else {
        // Scale to fit width, may need multiple pages
        let remainingHeight = canvas.height;
        let position = 0;
        const pageCanvasHeight = (canvas.width * a4Height) / pdfWidth;

        while (remainingHeight > 0) {
          // Create a page-sized canvas slice
          const pageCanvas = document.createElement('canvas');
          pageCanvas.width = canvas.width;
          pageCanvas.height = Math.min(pageCanvasHeight, remainingHeight);
          const ctx = pageCanvas.getContext('2d')!;
          ctx.drawImage(canvas, 0, position, canvas.width, pageCanvas.height, 0, 0, canvas.width, pageCanvas.height);

          const pageImg = pageCanvas.toDataURL('image/jpeg', 0.98);
          const pageH = (pageCanvas.height * pdfWidth) / canvas.width;
          
          if (position > 0) pdf.addPage();
          pdf.addImage(pageImg, 'JPEG', 0, 0, pdfWidth, pageH, undefined, 'FAST');
          
          position += pageCanvasHeight;
          remainingHeight -= pageCanvasHeight;
        }
      }
      
      const classroomName = classroomsList.find(c => c.id.toString() === classroomId)?.name || 'كل_المستويات';
      const pdfBuffer = pdf.output('arraybuffer');
      await apiCall('cmd_save_file', {
          token,
          default_name: `تقرير_الطلاب_${classroomName}.pdf`,
          extension: 'pdf',
          filter_name: 'PDF Files',
          contents: Array.from(new Uint8Array(pdfBuffer))
      });
    } catch (error: any) {
      console.error('Failed to generate PDF:', error);
      alert('حدث خطأ أثناء تحميل ملف الـ PDF: ' + (error?.message || String(error)));
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('هل أنت متأكد من حذف هذا الطالب؟ يمكن استعادته لاحقاً.')) {
      try {
        await apiCall('cmd_delete_student', { token, student_id: id });
        refetch();
      } catch (err) {
        alert('حدث خطأ أثناء حذف الطالب');
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-display font-black text-primary-navy">إدارة الطلاب</h2>
          <p className="text-slate-500 font-medium mt-1">
            إجمالي: <span className="text-primary-navy font-black arabic-number">{studentsList.length}</span> طالب
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowPreview(true)}
            disabled={pdfDownloading || studentsList.length === 0}
            className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3.5 rounded-2xl font-bold transition-all shadow-lg shadow-emerald-600/20 text-xs disabled:opacity-50"
          >
            <FileSpreadsheet size={16} />
            <span>تقرير الطلاب</span>
          </button>
          <Link
            to="/students/create"
            className="flex items-center justify-center gap-2 bg-accent-blue hover:bg-accent-blue/90 text-white px-6 py-3.5 rounded-2xl font-bold transition-all shadow-lg shadow-accent-blue/20 text-xs"
          >
            <Plus size={16} />
            <span>إضافة طالب جديد</span>
          </Link>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            value={search}
            onChange={e => handleSearch(e.target.value)}
            placeholder="البحث بالاسم أو رقم القيد..."
            className="w-full bg-slate-50 border-none rounded-xl pr-12 pl-4 py-3 outline-none focus:ring-2 focus:ring-accent-blue/20 transition-all text-sm font-medium"
          />
        </div>
        <select
          value={classroomId}
          onChange={e => { setClassroomId(e.target.value); }}
          className="bg-slate-50 border-none rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-accent-blue/20 transition-all text-sm font-bold text-slate-600 cursor-pointer"
        >
          <option value="">كل المستويات</option>
          {classroomsList.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select
          value={gender}
          onChange={e => { setGender(e.target.value); }}
          className="bg-slate-50 border-none rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-accent-blue/20 transition-all text-sm font-bold text-slate-600 cursor-pointer"
        >
          <option value="">كل الجنسين</option>
          <option value="male">ذكر</option>
          <option value="female">أنثى</option>
        </select>
        <select
          value={isActive}
          onChange={e => { setIsActive(e.target.value); }}
          className="bg-slate-50 border-none rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-accent-blue/20 transition-all text-sm font-bold text-slate-600 cursor-pointer"
        >
          <option value="">الكل</option>
          <option value="1">نشط</option>
          <option value="0">غير نشط</option>
        </select>
      </div>

      {/* Bulk Action Banner */}
      {selectedStudentIds.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-200 p-4 rounded-2xl flex items-center justify-between animate-in fade-in duration-300">
          <div className="flex items-center gap-3">
            <span className="bg-amber-500 text-white text-xs font-black px-3.5 py-1 rounded-full arabic-number">
              تم تحديد {selectedStudentIds.length} طالب
            </span>
            <span className="text-xs font-bold text-amber-900">يمكنك تحويل جميع الطلاب المحددين لقائمة الطلاب السابقين بضغطة زر.</span>
          </div>
          <button
            onClick={handleBulkDeactivate}
            className="bg-rose-600 hover:bg-rose-700 text-white font-black px-5 py-2.5 rounded-xl text-xs transition-all shadow-md flex items-center gap-1.5"
          >
            <span>تحويل المحددين للطلاب السابقين</span>
          </button>
        </div>
      )}

      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-slate-50/50 text-slate-400 text-[11px] uppercase tracking-widest font-black">
                <th className="px-4 py-5 w-10 text-center">
                  <input 
                    type="checkbox" 
                    checked={studentsList.length > 0 && selectedStudentIds.length === studentsList.length}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 text-accent-blue rounded cursor-pointer accent-accent-blue"
                  />
                </th>
                <th className="px-8 py-5">الطالب</th>
                <th className="px-8 py-5">رقم القيد</th>
                <th className="px-8 py-5">المستوى</th>
                <th className="px-8 py-5">تاريخ الميلاد</th>
                <th className="px-8 py-5 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {studentsList.length === 0 ? (
                  <tr>
                      <td colSpan={6} className="px-8 py-10 text-center text-slate-400 font-medium">
                        لا يوجد طلاب {search ? `يطابقون "${search}"` : 'مسجلين حالياً'}
                      </td>
                  </tr>
              ) : (
                  studentsList.map((student) => (
                  <tr key={student.id} className="hover:bg-accent-blue/5 transition-all group">
                      <td className="px-4 py-4 text-center">
                        <input 
                          type="checkbox" 
                          checked={selectedStudentIds.includes(student.id)}
                          onChange={() => toggleSelectStudent(student.id)}
                          className="w-4 h-4 text-accent-blue rounded cursor-pointer accent-accent-blue"
                        />
                      </td>
                      <td className="px-8 py-4">
                      <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-white border-2 border-slate-100 p-0.5 overflow-hidden shadow-sm group-hover:border-accent-blue/30 transition-colors">
                          <StudentAvatar name={student.full_name} image={student.image} size={44} className="rounded-xl" />
                          </div>
                          <div>
                          <p className="text-sm font-bold text-primary-navy">{student.full_name}</p>
                          <p className="text-xs text-slate-400 font-medium">#{String(student.id).padStart(4, '0')}</p>
                          </div>
                      </div>
                      </td>
                      <td className="px-8 py-4 font-bold text-slate-600 arabic-number">{student.admission_number}</td>
                      <td className="px-8 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-4 py-1.5 rounded-lg text-[10px] font-black tracking-wider uppercase bg-blue-100 text-blue-600">
                            {student.classroom_name || 'غير محدد'}
                        </span>
                        {student.discount_name && (
                            <span className="px-2 py-1.5 rounded-lg bg-emerald-50 text-emerald-600 text-[10px] font-black" title={student.discount_name}>
                                خصم {student.discount_percentage}%
                            </span>
                        )}
                      </div>
                      </td>
                      <td className="px-8 py-4 font-medium text-slate-400 arabic-number">{student.date_of_birth}</td>
                      <td className="px-8 py-4">
                      <div className="flex items-center justify-center gap-2">
                          <Link to={'/students/' + student.id} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-100" title="عرض">
                              <Eye size={14} />
                          </Link>
                          <Link to={'/students/' + student.id + '/edit'} className="p-2 text-amber-500 hover:bg-amber-50 rounded-lg transition-colors border border-transparent hover:border-amber-100" title="تعديل">
                              <Edit2 size={14} />
                          </Link>
                          {user?.role === 'admin' && (
                            <button onClick={() => handleDelete(student.id)} className="p-2 text-danger-red hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-100" title="حذف">
                                <Trash2 size={14} />
                            </button>
                          )}
                      </div>
                      </td>
                  </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PDF Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowPreview(false)}>
          <div className="bg-white rounded-3xl shadow-2xl w-[95vw] max-w-[900px] h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-black text-primary-navy flex items-center gap-2">
                <FileSpreadsheet size={20} />
                معاينة التقرير
              </h3>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleDownloadPdf}
                  disabled={pdfDownloading}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all disabled:opacity-50"
                >
                  <Download size={16} />
                  <span>{pdfDownloading ? 'جاري التحميل...' : 'تحميل PDF'}</span>
                </button>
                <button onClick={() => setShowPreview(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>
            </div>
            {/* Modal Body - Scrollable Preview */}
            <div className="flex-1 overflow-auto p-6 bg-slate-50" dir="rtl">
              <div ref={pdfReportRef} style={{ width: '800px', maxWidth: '100%', margin: '0 auto', backgroundColor: '#ffffff', padding: '48px', fontFamily: 'Tajawal, Arial, sans-serif', color: '#1e293b', direction: 'rtl', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                {/* Header */}
                <div style={{ borderBottom: '4px solid #1e3a8a', paddingBottom: '24px', marginBottom: '32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                  {settings.school_logo && (
                    <img src={settings.school_logo} alt="Logo" style={{ width: '80px', height: '80px', objectFit: 'contain' }} />
                  )}
                  <div style={{ flex: 1, textAlign: 'center' }}>
                    <h1 style={{ fontSize: '28px', fontWeight: 900, color: '#1e3a8a', fontFamily: 'Tajawal, Arial, sans-serif', margin: 0 }}>
                      {settings.school_name || 'مؤسسة بشائر الخير التعليمية الخاصة'}
                    </h1>
                    <p style={{ color: '#64748b', fontWeight: 800, fontSize: '18px', marginTop: '8px' }}>تقرير الطلاب المسجلين</p>
                  </div>
                  {settings.school_logo && (
                    <div style={{ width: '80px', height: '80px' }} />
                  )}
                </div>
                  
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px', marginTop: '32px', padding: '16px', backgroundColor: '#f8fafc', borderRadius: '16px', border: '1px solid #e2e8f0', fontSize: '14px', fontWeight: 700, color: '#475569' }}>
                  <div>
                    <span style={{ color: '#94a3b8' }}>المستوى: </span>
                    <span>{classroomsList.find(c => c.id.toString() === classroomId)?.name || 'كل المستويات'}</span>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>الجنس: </span>
                    <span>{gender === 'male' ? 'ذكور' : gender === 'female' ? 'إناث' : 'الكل'}</span>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>عدد الطلاب: </span>
                    <span>{studentsList.length} طالب</span>
                  </div>
                </div>

                {/* Table */}
                <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #cbd5e1', marginTop: '24px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', fontSize: '14px', fontWeight: 900 }}>
                      <th style={{ border: '1px solid #cbd5e1', padding: '12px 16px', textAlign: 'right' }}>م</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '12px 16px', textAlign: 'right' }}>رقم القيد</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '12px 16px', textAlign: 'right' }}>اسم الطالب الكامل</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '12px 16px', textAlign: 'right' }}>المستوى</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '12px 16px', textAlign: 'center' }}>الجنس</th>
                      <th style={{ border: '1px solid #cbd5e1', padding: '12px 16px', textAlign: 'center' }}>تاريخ الميلاد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentsList.map((student, idx) => (
                      <tr key={student.id} style={{ fontSize: '13px' }}>
                        <td style={{ border: '1px solid #cbd5e1', padding: '10px 16px', color: '#64748b', fontWeight: 700 }}>{idx + 1}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '10px 16px', color: '#475569', fontWeight: 600 }}>{student.admission_number}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '10px 16px', fontWeight: 700, color: '#1e293b' }}>{student.full_name}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '10px 16px', fontWeight: 600, color: '#475569' }}>{student.classroom_name || 'غير محدد'}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '10px 16px', textAlign: 'center', color: '#475569', fontWeight: 600 }}>{student.gender === 'female' ? 'أنثى' : 'ذكر'}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '10px 16px', textAlign: 'center', color: '#475569' }}>{student.date_of_birth}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Footer */}
                <div style={{ marginTop: '64px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px', fontWeight: 700, color: '#94a3b8', borderTop: '1px solid #f1f5f9', paddingTop: '24px' }}>
                  <div>تاريخ استخراج التقرير: {new Date().toLocaleDateString('ar-SD')}</div>
                  <div>توقيع وختم الإدارة: _______________________</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


    </div>
  );
};

export default StudentsList;
