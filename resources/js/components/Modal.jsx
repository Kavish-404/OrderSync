import React, { useEffect } from 'react';
import { IconX } from './Icons';

export function Modal({ open, onClose, title, subtitle, children, footer, maxWidth = 'max-w-md' }) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/40 backdrop-blur-[2px] animate-fade-in"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose?.();
            }}
        >
            <div className={`w-full ${maxWidth} bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden animate-modal-in`}>
                <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-neutral-100">
                    <div>
                        <h3 className="text-base font-semibold text-neutral-950">{title}</h3>
                        {subtitle && <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition"
                        aria-label="Close"
                    >
                        <IconX className="w-4 h-4" />
                    </button>
                </div>
                <div className="px-6 py-5">{children}</div>
                {footer && (
                    <div className="px-6 py-3.5 bg-neutral-50 border-t border-neutral-100 flex items-center justify-end gap-2">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

export function ConfirmModal({
    open,
    onClose,
    onConfirm,
    title,
    description,
    confirmLabel = 'Confirm',
    danger = false,
    loading = false,
}) {
    return (
        <Modal
            open={open}
            onClose={onClose}
            title={title}
            maxWidth="max-w-sm"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 transition"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg text-white transition disabled:opacity-60 ${
                            danger
                                ? 'bg-rose-600 hover:bg-rose-700'
                                : 'bg-neutral-950 hover:bg-neutral-800'
                        }`}
                    >
                        {loading ? 'Processing...' : confirmLabel}
                    </button>
                </>
            }
        >
            <p className="text-sm text-neutral-600 leading-relaxed">{description}</p>
        </Modal>
    );
}
