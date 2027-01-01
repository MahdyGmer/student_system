import React from 'react';
import { AlertCircle } from 'lucide-react';

interface Props {
    errors?: Record<string, string>;
    className?: string;
}

const ValidationErrors = ({ errors = {}, className = '' }: Props) => {
    const errorValues = Object.values(errors);

    if (errorValues.length === 0) return null;

    return (
        <div className={`bg-danger-red/5 border-2 border-danger-red/20 rounded-[24px] p-6 space-y-3 animate-in fade-in zoom-in-95 duration-300 ${className}`}>
            <div className="flex items-center gap-3 text-danger-red">
                <AlertCircle size={16} className="shrink-0" />
                <span className="font-black text-sm uppercase tracking-widest">
                    {errorValues.length === 1 ? 'خطأ في الإدخال' : `أخطاء في الإدخال (${errorValues.length})`}
                </span>
            </div>
            <ul className="mr-8 space-y-1">
                {errorValues.map((msg, i) => (
                    <li key={i} className="text-sm font-bold text-danger-red/80 list-disc">{msg}</li>
                ))}
            </ul>
        </div>
    );
};

export default ValidationErrors;
