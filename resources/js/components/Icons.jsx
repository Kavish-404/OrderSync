import React from 'react';

const base = { fill: 'none', viewBox: '0 0 24 24', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const IconBox = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
    </svg>
);

export const IconBag = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18M16 10a4 4 0 0 1-8 0" />
    </svg>
);

export const IconGrid = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <rect width="7" height="7" x="3" y="3" rx="1.5" />
        <rect width="7" height="7" x="14" y="3" rx="1.5" />
        <rect width="7" height="7" x="14" y="14" rx="1.5" />
        <rect width="7" height="7" x="3" y="14" rx="1.5" />
    </svg>
);

export const IconReceipt = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
        <path d="M8 7h8M8 11h8M8 15h5" />
    </svg>
);

export const IconStore = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
        <path d="M2 7h20" />
    </svg>
);

export const IconSettings = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
);

export const IconSearch = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
    </svg>
);

export const IconPlus = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M5 12h14M12 5v14" />
    </svg>
);

export const IconMinus = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M5 12h14" />
    </svg>
);

export const IconX = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M18 6 6 18M6 6l12 12" />
    </svg>
);

export const IconLogout = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
);

export const IconRefresh = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
        <path d="M8 16H3v5" />
    </svg>
);

export const IconCheck = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M20 6 9 17l-5-5" />
    </svg>
);

export const IconAlert = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
        <path d="M12 9v4M12 17h.01" />
    </svg>
);

export const IconEdit = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
    </svg>
);

export const IconTruck = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
        <path d="M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
        <circle cx="17" cy="18" r="2" />
        <circle cx="7" cy="18" r="2" />
    </svg>
);

export const IconArrowRight = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
);

export const IconShield = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
        <path d="m9 12 2 2 4-4" />
    </svg>
);

export const IconDollar = ({ className = 'w-4 h-4' }) => (
    <svg {...base} className={className}>
        <line x1="12" x2="12" y1="2" y2="22" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
);

export const IconMenu = ({ className = 'w-5 h-5' }) => (
    <svg {...base} className={className}>
        <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
);

export const BrandLogo = ({ dark = false }) => (
    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${dark ? 'bg-white text-neutral-950' : 'bg-neutral-950 text-white'}`}>
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2 3 7l9 5 9-5-9-5Z" />
            <path d="m3 12 9 5 9-5" />
            <path d="m3 17 9 5 9-5" />
        </svg>
    </div>
);
