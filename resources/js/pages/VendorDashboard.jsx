import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, formatMoney } from '../api';
import {
    IconAlert,
    IconBox,
    IconDollar,
    IconEdit,
    IconGrid,
    IconMinus,
    IconPlus,
    IconRefresh,
    IconSearch,
    IconSettings,
    IconTruck,
} from '../components/Icons';
import Layout from '../components/Layout';
import { ConfirmModal, Modal } from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

const NEXT_ACTIONS = {
    pending: [
        { status: 'confirmed', label: 'Confirm', primary: true },
        { status: 'cancelled', label: 'Cancel', danger: true },
    ],
    confirmed: [
        { status: 'shipped', label: 'Ship order', primary: true },
        { status: 'cancelled', label: 'Cancel', danger: true },
    ],
    shipped: [{ status: 'delivered', label: 'Mark delivered', primary: true }],
    delivered: [],
    cancelled: [],
};

export default function VendorDashboard() {
    const toast = useToast();
    const [activeTab, setActiveTab] = useState('overview');

    const [profile, setProfile] = useState(null);
    const [profileName, setProfileName] = useState('');
    const [products, setProducts] = useState([]);
    const [orders, setOrders] = useState([]);

    const [productSearch, setProductSearch] = useState('');
    const [orderFilter, setOrderFilter] = useState('all');

    // Modals
    const [productModalOpen, setProductModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [prodName, setProdName] = useState('');
    const [prodPrice, setProdPrice] = useState('');
    const [prodStock, setProdStock] = useState('10');

    const [stockTarget, setStockTarget] = useState(null);
    const [stockInput, setStockInput] = useState('0');

    const [cancelOrderTarget, setCancelOrderTarget] = useState(null);
    const [busy, setBusy] = useState(false);

    const loadAll = useCallback(async () => {
        try {
            const [profRes, prodRes, ordRes] = await Promise.all([
                apiRequest('/vendor/profile'),
                apiRequest('/vendor/products'),
                apiRequest('/vendor/orders'),
            ]);
            setProfile(profRes.data.vendor);
            setProfileName(profRes.data.vendor.business_name);
            setProducts(prodRes.data.data || []);
            setOrders(ordRes.data.data || []);
        } catch (err) {
            toast(err.message, 'error');
        }
    }, [toast]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const stats = useMemo(() => {
        const activeProducts = products.filter((p) => p.is_active);
        const lowStock = activeProducts.filter((p) => p.stock <= 5);
        const pendingOrders = orders.filter((o) => o.status === 'pending');
        const revenue = orders
            .filter((o) => o.status !== 'cancelled')
            .reduce((sum, o) => sum + Number(o.subtotal || 0), 0);
        return { activeProducts, lowStock, pendingOrders, revenue };
    }, [products, orders]);

    const filteredProducts = useMemo(() => {
        const q = productSearch.trim().toLowerCase();
        if (!q) return products;
        return products.filter((p) => p.name.toLowerCase().includes(q));
    }, [products, productSearch]);

    const filteredOrders = useMemo(() => {
        if (orderFilter === 'all') return orders;
        return orders.filter((o) => o.status === orderFilter);
    }, [orders, orderFilter]);

    function openCreateProduct() {
        setEditingProduct(null);
        setProdName('');
        setProdPrice('');
        setProdStock('10');
        setProductModalOpen(true);
    }

    function openEditProduct(p) {
        setEditingProduct(p);
        setProdName(p.name);
        setProdPrice(String(p.price));
        setProdStock(String(p.stock));
        setProductModalOpen(true);
    }

    async function handleSaveProduct(e) {
        e.preventDefault();
        setBusy(true);
        try {
            if (editingProduct) {
                await apiRequest(`/vendor/products/${editingProduct.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({
                        name: prodName.trim(),
                        price: parseFloat(prodPrice),
                    }),
                });
                toast('Product updated.');
            } else {
                await apiRequest('/vendor/products', {
                    method: 'POST',
                    body: JSON.stringify({
                        name: prodName.trim(),
                        price: parseFloat(prodPrice),
                        stock: parseInt(prodStock, 10),
                    }),
                });
                toast('Product created.');
            }
            setProductModalOpen(false);
            await loadAll();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setBusy(false);
        }
    }

    async function adjustStock(productId, operation, quantity) {
        try {
            await apiRequest(`/vendor/products/${productId}/stock`, {
                method: 'PATCH',
                body: JSON.stringify({ operation, quantity }),
            });
            toast('Stock updated.');
            await loadAll();
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function handleSetStock(e) {
        e.preventDefault();
        if (!stockTarget) return;
        const qty = parseInt(stockInput, 10);
        if (Number.isNaN(qty) || qty < 0) {
            toast('Enter a non-negative integer.', 'error');
            return;
        }
        setBusy(true);
        await adjustStock(stockTarget.id, 'set', qty);
        setStockTarget(null);
        setBusy(false);
    }

    async function toggleProductActive(product) {
        try {
            if (product.is_active) {
                await apiRequest(`/vendor/products/${product.id}`, { method: 'DELETE' });
                toast('Product deactivated.');
            } else {
                await apiRequest(`/vendor/products/${product.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ is_active: true }),
                });
                toast('Product activated.');
            }
            await loadAll();
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function updateStatus(vendorOrderId, status) {
        setBusy(true);
        try {
            await apiRequest(`/vendor/orders/${vendorOrderId}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ status }),
            });
            toast(`Vendor Order #${vendorOrderId} marked ${status}.`);
            setCancelOrderTarget(null);
            await loadAll();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setBusy(false);
        }
    }

    async function handleSaveProfile(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await apiRequest('/vendor/profile', {
                method: 'PATCH',
                body: JSON.stringify({ business_name: profileName.trim() }),
            });
            toast('Shop profile updated.');
            await loadAll();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setBusy(false);
        }
    }

    const navItems = [
        { id: 'overview', label: 'Overview', icon: IconGrid },
        { id: 'inventory', label: 'Inventory', icon: IconBox, badge: stats.lowStock.length },
        { id: 'fulfillment', label: 'Fulfillment', icon: IconTruck, badge: stats.pendingOrders.length },
        { id: 'settings', label: 'Shop Settings', icon: IconSettings },
    ];

    return (
        <Layout
            navItems={navItems}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            title={profile?.business_name || 'Vendor Workspace'}
            subtitle={profile ? `Commission rate ${profile.commission_rate}% · ${profile.is_active ? 'Active store' : 'Suspended'}` : 'Loading store...'}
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
                        onClick={openCreateProduct}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold transition"
                    >
                        <IconPlus className="w-3.5 h-3.5" />
                        New product
                    </button>
                </>
            }
        >
            {activeTab === 'overview' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between text-neutral-500 mb-3">
                                <span className="text-xs font-medium">Gross Sales</span>
                                <IconDollar className="w-4 h-4" />
                            </div>
                            <div className="text-2xl font-semibold text-neutral-950 tabular-nums">{formatMoney(stats.revenue)}</div>
                            <div className="text-xs text-neutral-400 mt-1">Excluding cancelled</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between text-neutral-500 mb-3">
                                <span className="text-xs font-medium">Active Products</span>
                                <IconBox className="w-4 h-4" />
                            </div>
                            <div className="text-2xl font-semibold text-neutral-950 tabular-nums">{stats.activeProducts.length}</div>
                            <div className="text-xs text-neutral-400 mt-1">{products.length} total SKUs</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between text-neutral-500 mb-3">
                                <span className="text-xs font-medium">Low Stock Alerts</span>
                                <IconAlert className="w-4 h-4 text-amber-500" />
                            </div>
                            <div className="text-2xl font-semibold text-neutral-950 tabular-nums">{stats.lowStock.length}</div>
                            <div className="text-xs text-neutral-400 mt-1">5 units or fewer</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between text-neutral-500 mb-3">
                                <span className="text-xs font-medium">Pending Orders</span>
                                <IconTruck className="w-4 h-4" />
                            </div>
                            <div className="text-2xl font-semibold text-neutral-950 tabular-nums">{stats.pendingOrders.length}</div>
                            <div className="text-xs text-neutral-400 mt-1">Awaiting confirmation</div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <section className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-sm font-semibold text-neutral-950">Recent Vendor Orders</h2>
                                <button type="button" onClick={() => setActiveTab('fulfillment')} className="text-xs font-medium text-neutral-500 hover:text-neutral-950">
                                    View all →
                                </button>
                            </div>
                            {orders.length === 0 ? (
                                <p className="text-xs text-neutral-500 py-8 text-center">No orders yet.</p>
                            ) : (
                                <div className="divide-y divide-neutral-100">
                                    {orders.slice(0, 5).map((vo) => (
                                        <div key={vo.id} className="py-3 flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="text-sm font-medium text-neutral-900 tabular-nums">VO #{vo.id}</div>
                                                <div className="text-xs text-neutral-500 truncate">
                                                    {(vo.items || []).map((i) => `${i.quantity}× ${i.product?.name || 'Item'}`).join(', ')}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 shrink-0">
                                                <span className="text-xs font-semibold tabular-nums">{formatMoney(vo.subtotal)}</span>
                                                <StatusBadge status={vo.status} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        <section className="bg-white rounded-2xl border border-neutral-200 p-5">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-sm font-semibold text-neutral-950">Low Stock Watchlist</h2>
                                <button type="button" onClick={() => setActiveTab('inventory')} className="text-xs font-medium text-neutral-500 hover:text-neutral-950">
                                    Manage stock →
                                </button>
                            </div>
                            {stats.lowStock.length === 0 ? (
                                <p className="text-xs text-neutral-500 py-8 text-center">All active products are well stocked.</p>
                            ) : (
                                <div className="divide-y divide-neutral-100">
                                    {stats.lowStock.map((p) => (
                                        <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                                            <div>
                                                <div className="text-sm font-medium text-neutral-900">{p.name}</div>
                                                <div className="text-xs text-amber-700 tabular-nums">{p.stock} left in stock</div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => adjustStock(p.id, 'increment', 10)}
                                                className="px-2.5 py-1 rounded-lg border border-neutral-200 text-xs font-semibold hover:bg-neutral-100 transition"
                                            >
                                                +10 stock
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            )}

            {activeTab === 'inventory' && (
                <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
                    <div className="px-5 py-4 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-xs">
                            <IconSearch className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={productSearch}
                                onChange={(e) => setProductSearch(e.target.value)}
                                placeholder="Filter products..."
                                className="w-full rounded-lg border border-neutral-200 pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-neutral-900"
                            />
                        </div>
                        <span className="text-xs text-neutral-500 tabular-nums">{filteredProducts.length} product(s)</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-neutral-50 text-[11px] uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                                <tr>
                                    <th className="py-3 px-5">Product</th>
                                    <th className="py-3 px-4">Price</th>
                                    <th className="py-3 px-4">Stock</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100">
                                {filteredProducts.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-10 text-center text-xs text-neutral-500">
                                            No matching products.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredProducts.map((p) => (
                                        <tr key={p.id} className="hover:bg-neutral-50/70 transition">
                                            <td className="py-3.5 px-5 font-medium text-neutral-950">{p.name}</td>
                                            <td className="py-3.5 px-4 tabular-nums text-neutral-700">{formatMoney(p.price)}</td>
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => adjustStock(p.id, 'decrement', 1)}
                                                        className="w-6 h-6 rounded border border-neutral-200 bg-white flex items-center justify-center hover:bg-neutral-100"
                                                    >
                                                        <IconMinus className="w-3 h-3" />
                                                    </button>
                                                    <span className={`w-8 text-center text-xs font-semibold tabular-nums ${p.stock <= 5 ? 'text-amber-700' : 'text-neutral-900'}`}>
                                                        {p.stock}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => adjustStock(p.id, 'increment', 1)}
                                                        className="w-6 h-6 rounded border border-neutral-200 bg-white flex items-center justify-center hover:bg-neutral-100"
                                                    >
                                                        <IconPlus className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setStockTarget(p);
                                                            setStockInput(String(p.stock));
                                                        }}
                                                        className="ml-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-950 underline underline-offset-2"
                                                    >
                                                        Set
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <StatusBadge status={p.is_active ? 'active' : 'inactive'} />
                                            </td>
                                            <td className="py-3.5 px-5">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditProduct(p)}
                                                        className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 transition"
                                                        title="Edit product"
                                                    >
                                                        <IconEdit className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleProductActive(p)}
                                                        className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition ${
                                                            p.is_active
                                                                ? 'border-neutral-200 text-neutral-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
                                                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                                        }`}
                                                    >
                                                        {p.is_active ? 'Deactivate' : 'Activate'}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'fulfillment' && (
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
                            No vendor orders match this status.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredOrders.map((vo) => {
                                const actions = NEXT_ACTIONS[vo.status] || [];
                                return (
                                    <div key={vo.id} className="bg-white rounded-2xl border border-neutral-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center gap-2.5 flex-wrap">
                                                <span className="text-sm font-semibold text-neutral-950 tabular-nums">Vendor Order #{vo.id}</span>
                                                <span className="text-xs text-neutral-400 tabular-nums">Parent #{vo.order_id}</span>
                                                <StatusBadge status={vo.status} />
                                            </div>
                                            <p className="text-sm text-neutral-700">
                                                {(vo.items || []).map((i) => `${i.quantity}× ${i.product?.name || `Product #${i.product_id}`}`).join(', ')}
                                            </p>
                                            <div className="text-xs text-neutral-500 tabular-nums">
                                                Subtotal <strong className="text-neutral-900">{formatMoney(vo.subtotal)}</strong>
                                                {' · '}Platform fee <strong className="text-neutral-900">{formatMoney(vo.commission_amount)}</strong>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            {actions.length === 0 ? (
                                                <span className="text-xs font-medium text-neutral-400">No further actions</span>
                                            ) : (
                                                actions.map((act) => (
                                                    <button
                                                        key={act.status}
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() =>
                                                            act.status === 'cancelled'
                                                                ? setCancelOrderTarget(vo)
                                                                : updateStatus(vo.id, act.status)
                                                        }
                                                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition disabled:opacity-60 ${
                                                            act.danger
                                                                ? 'border border-rose-200 text-rose-700 hover:bg-rose-50'
                                                                : 'bg-neutral-950 text-white hover:bg-neutral-800'
                                                        }`}
                                                    >
                                                        {act.label}
                                                    </button>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'settings' && (
                <div className="max-w-lg bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
                    <div>
                        <h2 className="text-base font-semibold text-neutral-950">Shop Profile</h2>
                        <p className="text-xs text-neutral-500 mt-0.5">Commission rate and active status are managed by platform admins.</p>
                    </div>
                    <form onSubmit={handleSaveProfile} className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1.5">Business name</label>
                            <input
                                type="text"
                                required
                                value={profileName}
                                onChange={(e) => setProfileName(e.target.value)}
                                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:border-neutral-950"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80">
                            <div>
                                <div className="text-[11px] text-neutral-500">Commission rate</div>
                                <div className="text-sm font-semibold text-neutral-900 tabular-nums">{profile?.commission_rate ?? '—'}%</div>
                            </div>
                            <div>
                                <div className="text-[11px] text-neutral-500">Account status</div>
                                <div className="mt-0.5">
                                    <StatusBadge status={profile?.is_active ? 'active' : 'suspended'} />
                                </div>
                            </div>
                        </div>
                        <button
                            type="submit"
                            disabled={busy}
                            className="px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold transition disabled:opacity-60"
                        >
                            {busy ? 'Saving...' : 'Save changes'}
                        </button>
                    </form>
                </div>
            )}

            {/* Add / Edit Product Modal */}
            <Modal
                open={productModalOpen}
                onClose={() => setProductModalOpen(false)}
                title={editingProduct ? 'Edit product' : 'New product'}
                subtitle={editingProduct ? 'Stock is adjusted separately from inventory controls.' : 'Add a product to your vendor catalog.'}
            >
                <form onSubmit={handleSaveProduct} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Product name</label>
                        <input
                            type="text"
                            required
                            value={prodName}
                            onChange={(e) => setProdName(e.target.value)}
                            placeholder="Mechanical Keyboard"
                            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:border-neutral-950"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-neutral-700 mb-1">Price ($)</label>
                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                required
                                value={prodPrice}
                                onChange={(e) => setProdPrice(e.target.value)}
                                placeholder="49.99"
                                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-neutral-950"
                            />
                        </div>
                        {!editingProduct && (
                            <div>
                                <label className="block text-xs font-medium text-neutral-700 mb-1">Initial stock</label>
                                <input
                                    type="number"
                                    min="0"
                                    required
                                    value={prodStock}
                                    onChange={(e) => setProdStock(e.target.value)}
                                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-neutral-950"
                                />
                            </div>
                        )}
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setProductModalOpen(false)}
                            className="px-3.5 py-2 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={busy}
                            className="px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold disabled:opacity-60"
                        >
                            {busy ? 'Saving...' : editingProduct ? 'Save changes' : 'Create product'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Set Stock Modal */}
            <Modal
                open={Boolean(stockTarget)}
                onClose={() => setStockTarget(null)}
                title="Set exact stock"
                subtitle={stockTarget?.name}
                maxWidth="max-w-xs"
            >
                <form onSubmit={handleSetStock} className="space-y-4">
                    <input
                        type="number"
                        min="0"
                        required
                        value={stockInput}
                        onChange={(e) => setStockInput(e.target.value)}
                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-neutral-950"
                    />
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setStockTarget(null)}
                            className="px-3 py-2 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={busy}
                            className="px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold"
                        >
                            Update stock
                        </button>
                    </div>
                </form>
            </Modal>

            <ConfirmModal
                open={Boolean(cancelOrderTarget)}
                onClose={() => setCancelOrderTarget(null)}
                onConfirm={() => updateStatus(cancelOrderTarget.id, 'cancelled')}
                loading={busy}
                danger
                title={`Cancel Vendor Order #${cancelOrderTarget?.id}?`}
                description="This marks your portion of the order as cancelled and immediately restores its item stock."
                confirmLabel="Cancel order"
            />
        </Layout>
    );
}
