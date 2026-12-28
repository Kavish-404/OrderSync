import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, formatMoney } from '../api';
import {
    IconDollar,
    IconEdit,
    IconGrid,
    IconPlus,
    IconReceipt,
    IconRefresh,
    IconSearch,
    IconStore,
} from '../components/Icons';
import Layout from '../components/Layout';
import { ConfirmModal, Modal } from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

export default function AdminDashboard() {
    const toast = useToast();
    const [activeTab, setActiveTab] = useState('overview');

    const [vendors, setVendors] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [orders, setOrders] = useState([]);

    const [vendorSearch, setVendorSearch] = useState('');
    const [orderFilter, setOrderFilter] = useState('all');

    // Modals
    const [onboardOpen, setOnboardOpen] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState('');
    const [businessName, setBusinessName] = useState('');
    const [commissionRate, setCommissionRate] = useState('10');

    const [commissionTarget, setCommissionTarget] = useState(null);
    const [commissionInput, setCommissionInput] = useState('10');

    const [toggleTarget, setToggleTarget] = useState(null);
    const [busy, setBusy] = useState(false);

    const loadAll = useCallback(async () => {
        try {
            const [vRes, cRes, oRes] = await Promise.all([
                apiRequest('/admin/vendors'),
                apiRequest('/admin/users?role=customer'),
                apiRequest('/admin/orders'),
            ]);
            setVendors(vRes.data.data || []);
            const customerList = cRes.data.users || [];
            setCustomers(customerList);
            setSelectedUserId((prev) => prev || (customerList[0] ? String(customerList[0].id) : ''));
            setOrders(oRes.data.data || []);
        } catch (err) {
            toast(err.message, 'error');
        }
    }, [toast]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const metrics = useMemo(() => {
        const gmv = orders
            .filter((o) => o.status !== 'cancelled')
            .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

        const fees = orders.reduce((sum, o) => {
            const voFees = (o.vendor_orders || [])
                .filter((vo) => vo.status !== 'cancelled')
                .reduce((s, vo) => s + Number(vo.commission_amount || 0), 0);
            return sum + voFees;
        }, 0);

        const byStatus = { pending: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 };
        orders.forEach((o) => {
            if (byStatus[o.status] !== undefined) byStatus[o.status] += 1;
        });

        const activeVendors = vendors.filter((v) => v.is_active).length;
        return { gmv, fees, byStatus, activeVendors };
    }, [orders, vendors]);

    const filteredVendors = useMemo(() => {
        const q = vendorSearch.trim().toLowerCase();
        if (!q) return vendors;
        return vendors.filter(
            (v) =>
                v.business_name.toLowerCase().includes(q) ||
                (v.user?.email || '').toLowerCase().includes(q)
        );
    }, [vendors, vendorSearch]);

    const filteredOrders = useMemo(() => {
        if (orderFilter === 'all') return orders;
        return orders.filter((o) => o.status === orderFilter);
    }, [orders, orderFilter]);

    async function handleOnboard(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await apiRequest('/admin/vendors', {
                method: 'POST',
                body: JSON.stringify({
                    user_id: parseInt(selectedUserId, 10),
                    business_name: businessName.trim(),
                    commission_rate: parseFloat(commissionRate),
                }),
            });
            setBusinessName('');
            setCommissionRate('10');
            setOnboardOpen(false);
            toast('Vendor onboarded successfully.');
            await loadAll();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setBusy(false);
        }
    }

    async function handleUpdateCommission(e) {
        e.preventDefault();
        if (!commissionTarget) return;
        const rate = parseFloat(commissionInput);
        if (Number.isNaN(rate) || rate < 0 || rate > 100) {
            toast('Commission must be between 0 and 100.', 'error');
            return;
        }
        setBusy(true);
        try {
            await apiRequest(`/admin/vendors/${commissionTarget.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ commission_rate: rate }),
            });
            setCommissionTarget(null);
            toast('Commission rate updated.');
            await loadAll();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setBusy(false);
        }
    }

    async function confirmToggleVendor() {
        if (!toggleTarget) return;
        setBusy(true);
        const nextActive = !toggleTarget.is_active;
        try {
            await apiRequest(`/admin/vendors/${toggleTarget.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ is_active: nextActive }),
            });
            toast(nextActive ? 'Vendor activated.' : 'Vendor suspended.');
            setToggleTarget(null);
            await loadAll();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setBusy(false);
        }
    }

    const navItems = [
        { id: 'overview', label: 'Overview', icon: IconGrid },
        { id: 'vendors', label: 'Vendors', icon: IconStore, badge: vendors.length },
        { id: 'orders', label: 'All Orders', icon: IconReceipt, badge: orders.length },
    ];

    const statusBarColors = {
        pending: 'bg-amber-400',
        confirmed: 'bg-sky-500',
        shipped: 'bg-violet-500',
        delivered: 'bg-emerald-500',
        cancelled: 'bg-rose-500',
    };

    return (
        <Layout
            navItems={navItems}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            title="Admin Console"
            subtitle="Platform metrics, vendor onboarding, and marketplace orders"
            headerActions={
                <>
                    <button
                        type="button"
                        onClick={loadAll}
                        className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-950 hover:bg-neutral-50 transition"
                        title="Refresh"
                    >
                        <IconRefresh className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setOnboardOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold transition"
                    >
                        <IconPlus className="w-3.5 h-3.5" />
                        Onboard vendor
                    </button>
                </>
            }
        >
            {activeTab === 'overview' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between text-neutral-500 mb-3">
                                <span className="text-xs font-medium">Gross Merchandise Value</span>
                                <IconDollar className="w-4 h-4" />
                            </div>
                            <div className="text-2xl font-semibold text-neutral-950 tabular-nums">{formatMoney(metrics.gmv)}</div>
                            <div className="text-xs text-neutral-400 mt-1">Non-cancelled orders</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between text-neutral-500 mb-3">
                                <span className="text-xs font-medium">Platform Fees</span>
                                <IconDollar className="w-4 h-4 text-emerald-600" />
                            </div>
                            <div className="text-2xl font-semibold text-neutral-950 tabular-nums">{formatMoney(metrics.fees)}</div>
                            <div className="text-xs text-neutral-400 mt-1">Commission earned</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between text-neutral-500 mb-3">
                                <span className="text-xs font-medium">Active Vendors</span>
                                <IconStore className="w-4 h-4" />
                            </div>
                            <div className="text-2xl font-semibold text-neutral-950 tabular-nums">{metrics.activeVendors}</div>
                            <div className="text-xs text-neutral-400 mt-1">of {vendors.length} registered</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between text-neutral-500 mb-3">
                                <span className="text-xs font-medium">Total Orders</span>
                                <IconReceipt className="w-4 h-4" />
                            </div>
                            <div className="text-2xl font-semibold text-neutral-950 tabular-nums">{orders.length}</div>
                            <div className="text-xs text-neutral-400 mt-1">{metrics.byStatus.pending} pending</div>
                        </div>
                    </div>

                    {/* Order Status Distribution */}
                    <section className="bg-white rounded-2xl border border-neutral-200 p-6">
                        <h2 className="text-sm font-semibold text-neutral-950 mb-4">Order Status Breakdown</h2>
                        {orders.length === 0 ? (
                            <p className="text-xs text-neutral-500">No orders placed yet.</p>
                        ) : (
                            <div className="space-y-4">
                                <div className="h-3 w-full rounded-full bg-neutral-100 overflow-hidden flex">
                                    {Object.entries(metrics.byStatus).map(([status, count]) => {
                                        if (count === 0) return null;
                                        const pct = (count / orders.length) * 100;
                                        return (
                                            <div
                                                key={status}
                                                className={`${statusBarColors[status]} h-full transition-all`}
                                                style={{ width: `${pct}%` }}
                                                title={`${status}: ${count}`}
                                            />
                                        );
                                    })}
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                                    {Object.entries(metrics.byStatus).map(([status, count]) => (
                                        <div key={status} className="rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2.5">
                                            <div className="flex items-center gap-1.5 text-xs text-neutral-500 capitalize">
                                                <span className={`w-2 h-2 rounded-full ${statusBarColors[status]}`} />
                                                {status}
                                            </div>
                                            <div className="text-lg font-semibold text-neutral-950 tabular-nums mt-0.5">{count}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <section className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-sm font-semibold text-neutral-950">Vendors</h2>
                                <button type="button" onClick={() => setActiveTab('vendors')} className="text-xs font-medium text-neutral-500 hover:text-neutral-950">
                                    Manage →
                                </button>
                            </div>
                            <div className="divide-y divide-neutral-100">
                                {vendors.slice(0, 5).map((v) => (
                                    <div key={v.id} className="py-3 flex items-center justify-between gap-3">
                                        <div>
                                            <div className="text-sm font-medium text-neutral-900">{v.business_name}</div>
                                            <div className="text-xs text-neutral-500 tabular-nums">{v.products_count ?? 0} products · {v.commission_rate}% fee</div>
                                        </div>
                                        <StatusBadge status={v.is_active ? 'active' : 'suspended'} />
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-sm font-semibold text-neutral-950">Latest Orders</h2>
                                <button type="button" onClick={() => setActiveTab('orders')} className="text-xs font-medium text-neutral-500 hover:text-neutral-950">
                                    View all →
                                </button>
                            </div>
                            {orders.length === 0 ? (
                                <p className="text-xs text-neutral-500 py-8 text-center">No orders yet.</p>
                            ) : (
                                <div className="divide-y divide-neutral-100">
                                    {orders.slice(0, 5).map((o) => (
                                        <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                                            <div>
                                                <div className="text-sm font-medium text-neutral-900 tabular-nums">Order #{o.id}</div>
                                                <div className="text-xs text-neutral-500">{o.user?.name}</div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className="text-xs font-semibold tabular-nums">{formatMoney(o.total_amount)}</span>
                                                <StatusBadge status={o.status} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            )}

            {activeTab === 'vendors' && (
                <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
                    <div className="px-5 py-4 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-xs">
                            <IconSearch className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={vendorSearch}
                                onChange={(e) => setVendorSearch(e.target.value)}
                                placeholder="Search vendors or emails..."
                                className="w-full rounded-lg border border-neutral-200 pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-neutral-900"
                            />
                        </div>
                        <span className="text-xs text-neutral-500 tabular-nums">{filteredVendors.length} vendor(s)</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-neutral-50 text-[11px] uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                                <tr>
                                    <th className="py-3 px-5">Business</th>
                                    <th className="py-3 px-4">Owner</th>
                                    <th className="py-3 px-4">Products</th>
                                    <th className="py-3 px-4">Commission</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100">
                                {filteredVendors.map((v) => (
                                    <tr key={v.id} className="hover:bg-neutral-50/70 transition">
                                        <td className="py-3.5 px-5 font-semibold text-neutral-950">{v.business_name}</td>
                                        <td className="py-3.5 px-4 text-xs">
                                            <div className="font-medium text-neutral-800">{v.user?.name}</div>
                                            <div className="text-neutral-400">{v.user?.email}</div>
                                        </td>
                                        <td className="py-3.5 px-4 tabular-nums text-neutral-700">{v.products_count ?? 0}</td>
                                        <td className="py-3.5 px-4">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCommissionTarget(v);
                                                    setCommissionInput(String(v.commission_rate));
                                                }}
                                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 tabular-nums hover:underline"
                                            >
                                                {v.commission_rate}%
                                                <IconEdit className="w-3 h-3 text-neutral-400" />
                                            </button>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <StatusBadge status={v.is_active ? 'active' : 'suspended'} />
                                        </td>
                                        <td className="py-3.5 px-5 text-right">
                                            <button
                                                type="button"
                                                onClick={() => setToggleTarget(v)}
                                                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                                                    v.is_active
                                                        ? 'border-neutral-200 text-neutral-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
                                                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                                }`}
                                            >
                                                {v.is_active ? 'Suspend' : 'Activate'}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'orders' && (
                <div className="space-y-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        {['all', 'pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].map((status) => (
                            <button
                                key={status}
                                type="button"
                                onClick={() => setOrderFilter(status)}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition border ${
                                    orderFilter === status
                                        ? 'bg-neutral-950 text-white border-neutral-950'
                                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
                                }`}
                            >
                                {status}
                            </button>
                        ))}
                    </div>

                    {filteredOrders.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-neutral-200 p-12 text-center text-sm text-neutral-500">
                            No orders match this status.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filteredOrders.map((order) => (
                                <div key={order.id} className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
                                    <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100">
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <span className="text-sm font-semibold text-neutral-950 tabular-nums">Order #{order.id}</span>
                                            <StatusBadge status={order.status} />
                                            <span className="text-xs text-neutral-500">
                                                {order.user?.name} · {order.user?.email}
                                            </span>
                                        </div>
                                        <span className="text-base font-semibold text-neutral-950 tabular-nums">
                                            {formatMoney(order.total_amount)}
                                        </span>
                                    </div>
                                    <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 bg-neutral-50/60">
                                        {(order.vendor_orders || []).map((vo) => (
                                            <div key={vo.id} className="bg-white rounded-xl border border-neutral-200/80 p-3.5 text-xs space-y-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-semibold text-neutral-900">
                                                        {vo.vendor?.business_name || `Vendor #${vo.vendor_id}`}
                                                    </span>
                                                    <StatusBadge status={vo.status} />
                                                </div>
                                                <div className="text-neutral-600">
                                                    {(vo.items || []).map((i) => `${i.quantity}× ${i.product?.name || 'Item'}`).join(', ')}
                                                </div>
                                                <div className="pt-2 border-t border-neutral-100 flex justify-between tabular-nums">
                                                    <span className="text-neutral-500">Subtotal <strong className="text-neutral-900">{formatMoney(vo.subtotal)}</strong></span>
                                                    <span className="text-neutral-500">Fee <strong className="text-emerald-700">{formatMoney(vo.commission_amount)}</strong></span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Onboard Vendor Modal */}
            <Modal
                open={onboardOpen}
                onClose={() => setOnboardOpen(false)}
                title="Onboard new vendor"
                subtitle="Promotes an existing customer account atomically inside a DB transaction."
            >
                <form onSubmit={handleOnboard} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Customer account</label>
                        <select
                            required
                            value={selectedUserId}
                            onChange={(e) => setSelectedUserId(e.target.value)}
                            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:border-neutral-950"
                        >
                            {customers.length === 0 ? (
                                <option value="">No eligible customers</option>
                            ) : (
                                customers.map((u) => (
                                    <option key={u.id} value={u.id}>
                                        {u.name} ({u.email})
                                    </option>
                                ))
                            )}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Business name</label>
                        <input
                            type="text"
                            required
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            placeholder="PixelCraft Store"
                            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:border-neutral-950"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Commission rate (%)</label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            required
                            value={commissionRate}
                            onChange={(e) => setCommissionRate(e.target.value)}
                            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-neutral-950"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setOnboardOpen(false)}
                            className="px-3.5 py-2 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!selectedUserId || busy}
                            className="px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold disabled:opacity-60"
                        >
                            {busy ? 'Creating...' : 'Create vendor'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Edit Commission Modal */}
            <Modal
                open={Boolean(commissionTarget)}
                onClose={() => setCommissionTarget(null)}
                title="Update commission rate"
                subtitle={commissionTarget?.business_name}
                maxWidth="max-w-xs"
            >
                <form onSubmit={handleUpdateCommission} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Rate (0–100%)</label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            required
                            value={commissionInput}
                            onChange={(e) => setCommissionInput(e.target.value)}
                            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-neutral-950"
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setCommissionTarget(null)}
                            className="px-3 py-2 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={busy}
                            className="px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold"
                        >
                            Save rate
                        </button>
                    </div>
                </form>
            </Modal>

            <ConfirmModal
                open={Boolean(toggleTarget)}
                onClose={() => setToggleTarget(null)}
                onConfirm={confirmToggleVendor}
                loading={busy}
                danger={Boolean(toggleTarget?.is_active)}
                title={toggleTarget?.is_active ? `Suspend ${toggleTarget?.business_name}?` : `Activate ${toggleTarget?.business_name}?`}
                description={
                    toggleTarget?.is_active
                        ? 'Suspended vendors are hidden from the public catalog and cannot create products or modify stock.'
                        : 'This vendor and its active products will become visible in the marketplace again.'
                }
                confirmLabel={toggleTarget?.is_active ? 'Suspend vendor' : 'Activate vendor'}
            />
        </Layout>
    );
}
