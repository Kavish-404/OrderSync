import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, dashboardForRole, getToken, getUser, setAuth } from '../api';
import { BrandLogo, IconArrowRight, IconShield } from '../components/Icons';
import { useToast } from '../components/Toast';

const DEMO_ACCOUNTS = [
    { group: 'Administration', label: 'Admin', desc: 'Platform Admin', email: 'admin@ordersync.test' },
    { group: 'Vendors', label: '10% fee', desc: 'TechHub Electronics', email: 'vendor1@ordersync.test' },
    { group: 'Vendors', label: '12.5% fee', desc: 'UrbanGear Apparel', email: 'vendor2@ordersync.test' },
    { group: 'Vendors', label: '8% fee', desc: 'HomeNest Living', email: 'vendor3@ordersync.test' },
    { group: 'Customers', label: 'Buyer', desc: 'Demo Customer', email: 'customer@ordersync.test' },
    { group: 'Customers', label: 'Buyer', desc: 'Alice Patel', email: 'alice@ordersync.test' },
];

export default function LoginPage({ showDemoAccounts }) {
    const navigate = useNavigate();
    const toast = useToast();
    const [tab, setTab] = useState('login');
    const [submitting, setSubmitting] = useState(false);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const [regName, setRegName] = useState('');
    const [regEmail, setRegEmail] = useState('');
    const [regPassword, setRegPassword] = useState('');
    const [regPasswordConfirm, setRegPasswordConfirm] = useState('');

    useEffect(() => {
        const user = getUser();
        if (getToken() && user) {
            navigate(dashboardForRole(user.role), { replace: true });
        }
    }, [navigate]);

    async function doLogin(loginEmail, loginPassword) {
        setSubmitting(true);
        try {
            const { data } = await apiRequest('/login', {
                method: 'POST',
                body: JSON.stringify({ email: loginEmail, password: loginPassword }),
            });
            setAuth(data.token, data.user);
            navigate(dashboardForRole(data.user.role), { replace: true });
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setSubmitting(false);
        }
    }

    async function handleRegister(e) {
        e.preventDefault();
        setSubmitting(true);
        try {
            const { data } = await apiRequest('/register', {
                method: 'POST',
                body: JSON.stringify({
                    name: regName.trim(),
                    email: regEmail.trim(),
                    password: regPassword,
                    password_confirmation: regPasswordConfirm,
                }),
            });
            setAuth(data.token, data.user);
            navigate(dashboardForRole(data.user.role), { replace: true });
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
            {/* Left: Clean Auth Form */}
            <div className="lg:col-span-6 flex flex-col justify-between px-6 sm:px-14 py-10">
                <div className="flex items-center gap-2.5">
                    <BrandLogo />
                    <span className="text-base font-semibold tracking-tight text-neutral-950">OrderSync</span>
                </div>

                <div className="w-full max-w-sm mx-auto my-12">
                    <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
                        {tab === 'login' ? 'Sign in to your account' : 'Create a customer account'}
                    </h1>
                    <p className="text-sm text-neutral-500 mt-1.5 mb-7">
                        {tab === 'login'
                            ? 'Access your marketplace, inventory, or admin console.'
                            : 'Browse products across all vendors and track orders in real time.'}
                    </p>

                    <div className="inline-flex w-full rounded-lg bg-neutral-100 p-1 mb-6">
                        <button
                            type="button"
                            onClick={() => setTab('login')}
                            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition ${
                                tab === 'login' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-500 hover:text-neutral-900'
                            }`}
                        >
                            Sign in
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('register')}
                            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition ${
                                tab === 'register' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-500 hover:text-neutral-900'
                            }`}
                        >
                            Register
                        </button>
                    </div>

                    {tab === 'login' ? (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                doLogin(email.trim(), password);
                            }}
                            className="space-y-4"
                        >
                            <div>
                                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Email</label>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="name@company.com"
                                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950/10 focus:border-neutral-950 transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Password</label>
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950/10 focus:border-neutral-950 transition"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full inline-flex items-center justify-center gap-2 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-60 text-white text-sm font-medium py-2.5 rounded-lg transition"
                            >
                                {submitting ? 'Signing in...' : 'Continue'}
                                {!submitting && <IconArrowRight className="w-4 h-4" />}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleRegister} className="space-y-3.5">
                            <div>
                                <label className="block text-xs font-medium text-neutral-700 mb-1">Full name</label>
                                <input
                                    type="text"
                                    required
                                    value={regName}
                                    onChange={(e) => setRegName(e.target.value)}
                                    placeholder="Jane Doe"
                                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-950/10 focus:border-neutral-950 transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-neutral-700 mb-1">Email</label>
                                <input
                                    type="email"
                                    required
                                    value={regEmail}
                                    onChange={(e) => setRegEmail(e.target.value)}
                                    placeholder="jane@example.com"
                                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-950/10 focus:border-neutral-950 transition"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 mb-1">Password</label>
                                    <input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={regPassword}
                                        onChange={(e) => setRegPassword(e.target.value)}
                                        placeholder="8+ characters"
                                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-950/10 focus:border-neutral-950 transition"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-neutral-700 mb-1">Confirm</label>
                                    <input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={regPasswordConfirm}
                                        onChange={(e) => setRegPasswordConfirm(e.target.value)}
                                        placeholder="Repeat"
                                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-950/10 focus:border-neutral-950 transition"
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full mt-1 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-60 text-white text-sm font-medium py-2.5 rounded-lg transition"
                            >
                                {submitting ? 'Creating account...' : 'Create account'}
                            </button>
                        </form>
                    )}
                </div>

                <div className="flex items-center gap-2 text-xs text-neutral-400">
                    <IconShield className="w-3.5 h-3.5" />
                    <span>Secured with Laravel Sanctum · Atomic transactions · Idempotent checkout</span>
                </div>
            </div>

            {/* Right: Obsidian Workspace Switcher */}
            <div className="lg:col-span-6 bg-neutral-950 text-white px-6 sm:px-14 py-10 flex flex-col justify-between">
                <div className="max-w-md w-full mx-auto my-auto">
                    <div className="text-[11px] font-medium uppercase tracking-widest text-neutral-400 mb-3">
                        Order Orchestration Platform
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight mb-3">
                        Multi-vendor orders, handled atomically.
                    </h2>
                    <p className="text-sm text-neutral-400 leading-relaxed mb-8">
                        One checkout splits into independent vendor orders with row-locked inventory, safe retries, and live status rollup.
                    </p>

                    {showDemoAccounts && (
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-medium text-neutral-300">Quick demo access</span>
                                <span className="text-[11px] font-mono text-neutral-500">password123</span>
                            </div>
                            <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden">
                                {DEMO_ACCOUNTS.map((acc) => (
                                    <button
                                        key={acc.email}
                                        type="button"
                                        disabled={submitting}
                                        onClick={() => doLogin(acc.email, 'password123')}
                                        className="group w-full flex items-center justify-between px-4 py-3 text-left hover:bg-white/[0.07] transition disabled:opacity-50"
                                    >
                                        <div className="min-w-0">
                                            <div className="text-sm font-medium text-white truncate">{acc.desc}</div>
                                            <div className="text-xs text-neutral-500 truncate">{acc.email}</div>
                                        </div>
                                        <div className="flex items-center gap-3 shrink-0">
                                            <span className="text-[11px] font-medium text-neutral-400 px-2 py-0.5 rounded bg-white/[0.06] border border-white/10">
                                                {acc.label}
                                            </span>
                                            <IconArrowRight className="w-3.5 h-3.5 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition" />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className="max-w-md w-full mx-auto pt-8 flex items-center justify-between text-[11px] text-neutral-500 border-t border-white/10 mt-8">
                    <span>OrderSync v1.0</span>
                    <span className="font-mono">php artisan db:seed --class=OrderSyncSeeder</span>
                </div>
            </div>
        </div>
    );
}
