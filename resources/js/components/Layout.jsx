import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, clearAuth, getUser } from '../api';
import { BrandLogo, IconLogout, IconMenu, IconX } from './Icons';

function getInitials(name = '') {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('') || 'OS';
}

export default function Layout({
    navItems = [],
    activeTab,
    onTabChange,
    title,
    subtitle,
    headerActions,
    children,
}) {
    const navigate = useNavigate();
    const user = getUser();
    const [mobileOpen, setMobileOpen] = useState(false);

    async function handleLogout() {
        try {
            await apiRequest('/logout', { method: 'POST' });
        } catch {
            // Clear session anyway.
        }
        clearAuth();
        navigate('/login', { replace: true });
    }

    const sidebarContent = (
        <div className="flex flex-col h-full">
            <div className="h-16 px-5 flex items-center justify-between border-b border-neutral-200/80">
                <div className="flex items-center gap-2.5">
                    <BrandLogo />
                    <div className="leading-tight">
                        <div className="text-sm font-semibold tracking-tight text-neutral-950">OrderSync</div>
                        <div className="text-[11px] font-medium capitalize text-neutral-500">{user?.role} workspace</div>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="lg:hidden p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
                >
                    <IconX className="w-4 h-4" />
                </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                <div className="px-2.5 pt-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    Workspace
                </div>
                {navItems.map((item) => {
                    const active = item.id === activeTab;
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                                onTabChange?.(item.id);
                                setMobileOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition ${
                                active
                                    ? 'bg-neutral-950 text-white shadow-sm'
                                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
                            }`}
                        >
                            <span className="flex items-center gap-2.5 min-w-0">
                                {Icon && <Icon className="w-4 h-4 shrink-0" />}
                                <span className="truncate">{item.label}</span>
                            </span>
                            {typeof item.badge === 'number' && item.badge > 0 && (
                                <span
                                    className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums ${
                                        active
                                            ? 'bg-white/20 text-white'
                                            : 'bg-neutral-200/80 text-neutral-700'
                                    }`}
                                >
                                    {item.badge}
                                </span>
                            )}
                        </button>
                    );
                })}
            </nav>

            <div className="p-3 border-t border-neutral-200/80">
                <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-neutral-50 border border-neutral-200/70 mb-2">
                    <div className="w-8 h-8 rounded-full bg-neutral-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {getInitials(user?.name)}
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                        <div className="text-xs font-semibold text-neutral-900 truncate">{user?.name}</div>
                        <div className="text-[11px] text-neutral-500 truncate">{user?.email}</div>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition"
                >
                    <IconLogout className="w-3.5 h-3.5" />
                    Sign out
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen flex bg-[#f8f8f7]">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-neutral-200/80 z-30">
                {sidebarContent}
            </aside>

            {/* Mobile Drawer */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-50 lg:hidden bg-neutral-950/40 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setMobileOpen(false);
                    }}
                >
                    <aside className="w-64 h-full bg-white shadow-2xl">{sidebarContent}</aside>
                </div>
            )}

            {/* Main Content */}
            <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
                <header className="h-16 sticky top-0 z-20 bg-[#f8f8f7]/85 backdrop-blur-md border-b border-neutral-200/70 px-4 sm:px-8 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="lg:hidden p-2 -ml-2 rounded-lg text-neutral-600 hover:bg-neutral-200/60"
                            aria-label="Open menu"
                        >
                            <IconMenu className="w-5 h-5" />
                        </button>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-neutral-950 truncate">
                                {title}
                            </h1>
                            {subtitle && (
                                <p className="text-xs text-neutral-500 hidden sm:block truncate">{subtitle}</p>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">{headerActions}</div>
                </header>

                <main className="flex-1 px-4 sm:px-8 py-6 max-w-6xl w-full mx-auto">{children}</main>
            </div>
        </div>
    );
}
