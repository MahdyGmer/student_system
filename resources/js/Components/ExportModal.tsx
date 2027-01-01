import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  FileText, 
  Users, 
  Table, 
  BarChart, 
  ChevronLeft,
  User
} from 'lucide-react';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const exportOptions = [
  { id: 1, title: 'كشف نتيجة طالب', sub: 'PDF', icon: User, color: 'bg-blue-100 text-blue-600', iconColor: 'bg-blue-600' },
  { id: 2, title: 'كشف نتيجة الصف كاملاً', sub: 'PDF', icon: Users, color: 'bg-indigo-100 text-indigo-600', iconColor: 'bg-indigo-600' },
  { id: 3, title: 'قائمة الطلاب', sub: 'EXCEL', icon: Table, color: 'bg-success-emerald/10 text-success-emerald', iconColor: 'bg-success-emerald' },
  { id: 4, title: 'تقرير إحصائي', sub: 'PDF + EXCEL', icon: BarChart, color: 'bg-warning-amber/10 text-warning-amber', iconColor: 'bg-warning-amber' },
];

const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-primary-navy/60 backdrop-blur-sm z-[100]"
          />
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 start-0 w-full max-w-md bg-slate-50 shadow-2xl z-[110] flex flex-col"
          >
            <div className="p-8 bg-white border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-4 text-start">
                <div className="w-12 h-12 bg-accent-blue rounded-2xl flex items-center justify-center text-white">
                  <FileText size={18} />
                </div>
                <div>
                  <h3 className="font-display font-black text-xl text-primary-navy">تصدير وطباعة</h3>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">اختر نوع الملف للتصدير</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-3 bg-slate-100 text-slate-400 hover:text-danger-red hover:bg-red-50 rounded-2xl transition-all"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 p-8 space-y-6 overflow-y-auto">
              <p className="text-sm font-bold text-slate-500 mb-2">قائمة الخيارات المتاحة:</p>
              {exportOptions.map((opt) => (
                <button 
                  key={opt.id}
                  className="w-full bg-white p-6 rounded-3xl border-2 border-transparent hover:border-accent-blue/30 shadow-sm hover:shadow-xl transition-all group relative overflow-hidden text-right flex items-center gap-6"
                >
                  <div className={`w-14 h-14 ${opt.color} rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    <opt.icon size={28} />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-primary-navy group-hover:text-accent-blue transition-colors text-lg">{opt.title}</h4>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{opt.sub}</span>
                  </div>
                  <ChevronLeft size={16} className="text-slate-300 group-hover:text-accent-blue group-hover:-translate-x-1 transition-all" />
                  
                  {/* Subtle color splash on group hover */}
                  <div className={`absolute -bottom-4 w-12 h-12 ${opt.iconColor} opacity-0 group-hover:opacity-10 rounded-full blur-xl transition-opacity animate-pulse`} />
                </button>
              ))}
            </div>

            <div className="p-8 bg-white border-t border-slate-100 mt-auto">
               <button 
                onClick={onClose}
                className="w-full py-4 text-slate-400 font-bold hover:text-slate-600 transition-colors"
               >
                 إلغاء
               </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ExportModal;
