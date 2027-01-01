import React from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';

interface PaginationLink {
  url: string | null;
  label: string;
  active: boolean;
}

interface Props {
  links: PaginationLink[];
  from?: number | null;
  to?: number | null;
  total?: number;
  onPageChange?: (page: number) => void;
}

export default function Pagination({ links, from, to, total, onPageChange }: Props) {
  if (!links || links.length <= 3) return null;

  const getPageFromUrl = (url: string | null): number | null => {
    if (!url) return null;
    const query = url.split('?')[1] || '';
    const params = new URLSearchParams(query);
    const page = params.get('page');
    return page ? parseInt(page) : 1;
  };

  const visitPage = (url: string | null) => {
    const page = getPageFromUrl(url);
    if (page !== null && onPageChange) {
      onPageChange(page);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {total !== undefined && (
        <span className="text-xs font-bold text-slate-400">
          عرض {from ?? 0} - {to ?? 0} من {total}
        </span>
      )}
      <div className="flex items-center gap-2">
        <button
          onClick={() => visitPage(links[0]?.url)}
          disabled={!links[0]?.url}
          className="p-3 rounded-xl bg-white border border-slate-100 text-slate-400 hover:text-primary-navy hover:border-primary-navy/20 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight size={16} />
        </button>
        {links.slice(1, -1).map((link, i) => (
          <button
            key={i}
            onClick={() => visitPage(link.url)}
            className={`min-w-[40px] h-10 rounded-xl font-bold text-sm transition-all ${
              link.active
                ? 'bg-accent-blue text-white shadow-lg shadow-accent-blue/20'
                : link.url
                ? 'bg-white border border-slate-100 text-slate-400 hover:text-primary-navy hover:border-primary-navy/20'
                : 'bg-white border border-slate-100 text-slate-300 cursor-not-allowed'
            }`}
          >
            {link.label}
          </button>
        ))}
        <button
          onClick={() => visitPage(links[links.length - 1]?.url)}
          disabled={!links[links.length - 1]?.url}
          className="p-3 rounded-xl bg-white border border-slate-100 text-slate-400 hover:text-primary-navy hover:border-primary-navy/20 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={16} />
        </button>
      </div>
    </div>
  );
}
