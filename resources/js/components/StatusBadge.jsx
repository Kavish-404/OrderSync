import React from 'react';

const STYLES = {
    pending: { wrap: 'bg-amber-50 text-amber-800 border-amber-200/70', dot: 'bg-amber-500' },
    confirmed: { wrap: 'bg-sky-50 text-sky-800 border-sky-200/70', dot: 'bg-sky-500' },
    shipped: { wrap: 'bg-violet-50 text-violet-800 border-violet-200/70', dot: 'bg-violet-500' },
    delivered: { wrap: 'bg-emerald-50 text-emerald-800 border-emerald-200/70', dot: 'bg-emerald-500' },
    cancelled: { wrap: 'bg-rose-50 text-rose-800 border-rose-200/70', dot: 'bg-rose-500' },
    active: { wrap: 'bg-emerald-50 text-emerald-800 border-emerald-200/70', dot: 'bg-emerald-500' },
    inactive: { wrap: 'bg-neutral-100 text-neutral-600 border-neutral-200', dot: 'bg-neutral-400' },
    suspended: { wrap: 'bg-rose-50 text-rose-800 border-rose-200/70', dot: 'bg-rose-500' },
};

export default function StatusBadge({ status, label }) {
    const key = String(status || '').toLowerCase();
    const s = STYLES[key] || STYLES.inactive;
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize border whitespace-nowrap ${s.wrap}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
            {label || status}
        </span>
    );
}
