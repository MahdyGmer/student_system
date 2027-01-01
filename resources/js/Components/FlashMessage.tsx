import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useFlash } from '@/contexts/FlashContext';

const FlashMessage = () => {
    const { flash, clearFlash } = useFlash();

    useEffect(() => {
        if (flash) {
            const timer = setTimeout(() => clearFlash(), 6000);
            return () => clearTimeout(timer);
        }
    }, [flash, clearFlash]);

    if (!flash) return null;

    return (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[9999] animate-in fade-in slide-in-from-top-2 duration-300 ${flash.type === 'success' ? 'bg-success-emerald' : 'bg-danger-red'} text-white px-8 py-4 rounded-[20px] shadow-2xl flex items-center gap-4 max-w-2xl`}>
            {flash.type === 'success' ? <CheckCircle2 size={18} className="shrink-0" /> : <AlertCircle size={18} className="shrink-0" />}
            <span className="font-bold text-sm flex-1">{flash.message}</span>
            <button onClick={clearFlash} className="opacity-70 hover:opacity-100 transition-opacity">
                <X size={16} />
            </button>
        </div>
    );
};

export default FlashMessage;
