import React, { createContext, useCallback, useContext, useState } from 'react';
import { IconAlert, IconCheck, IconX } from './Icons';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const dismiss = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const showToast = useCallback((message, type = 'success') => {
        const id = `${Date.now()}-${Math.random()}`;
        setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 3600);
    }, []);

    return (
        <ToastContext.Provider value={showToast}>
            {children}
            <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
                {toasts.map((t) => {
                    const isError = t.type === 'error';
                    const isInfo = t.type === 'info';
                    return (
                        <div
                            key={t.id}
                            className={`animate-toast-in pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
                                isError
                                    ? 'bg-rose-950 text-rose-50 border-rose-800'
                                    : isInfo
                                        ? 'bg-neutral-900 text-white border-neutral-700'
                                        : 'bg-neutral-950 text-white border-neutral-800'
                            }`}
                        >
                            <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                    isError
                                        ? 'bg-rose-500/20 text-rose-300'
                                        : isInfo
                                            ? 'bg-sky-500/20 text-sky-300'
                                            : 'bg-emerald-500/20 text-emerald-400'
                                }`}
                            >
                                {isError ? <IconAlert className="w-3.5 h-3.5" /> : <IconCheck className="w-3.5 h-3.5" />}
                            </span>
                            <span className="flex-1 text-[13px] leading-snug">{t.message}</span>
                            <button
                                type="button"
                                onClick={() => dismiss(t.id)}
                                className="text-neutral-400 hover:text-white transition"
                                aria-label="Dismiss"
                            >
                                <IconX className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    return useContext(ToastContext);
}
