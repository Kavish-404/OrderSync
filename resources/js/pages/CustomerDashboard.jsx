import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, createUuid, formatMoney } from '../api';
import {
    IconBag,
    IconBox,
    IconMinus,
    IconPlus,
    IconReceipt,
    IconRefresh,
    IconSearch,
    IconX,
} from '../components/Icons';
import Layout from '../components/Layout';
import { ConfirmModal } from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

const ORDER_STEPS = ['pending', 'confirmed', 'shipped', 'delivered'];

function OrderTimeline({ status }) {
    if (status === 'cancelled') {
        return <span className="text-xs font-medium text-rose-600">Cancelled · Stock restored</span>;
    }
    const idx = Math.max(0, ORDER_STEPS.indexOf(status));
    return (
        <div className="flex items-center gap-1.5">
            {ORDER_STEPS.map((step, i) => (
                <React.Fragment key={step}>
                    <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${i <= idx ? 'bg-neutral-950' : 'bg-neutral-200'}`} />
                        <span className={`text-[11px] capitalize ${i <= idx ? 'text-neutral-900 font-medium' : 'text-neutral-400'}`}>
                            {step}
                        </span>
                    </div>
                    {i < ORDER_STEPS.length - 1 && (
                        <span className={`w-5 h-px ${i < idx ? 'bg-neutral-950' : 'bg-neutral-200'}`} />
                    )}
                </React.Fragment>
            ))}
        </div>
    );
}

export default function CustomerDashboard() {
    const toast = useToast();
    const [activeTab, setActiveTab] = useState('catalog');

    const [products, setProducts] = useState([]);
    const [vendors, setVendors] = useState([]);
    const [search, setSearch] = useState('');
    const [vendorFilter, setVendorFilter] = useState('');
    const [sortBy, setSortBy] = useState('newest');
    const [loadingCatalog, setLoadingCatalog] = useState(true);

    const [cart, setCart] = useState({});
    const [cartOpen, setCartOpen] = useState(false);
    const [checkingOut, setCheckingOut] = useState(false);

    const [orders, setOrders] = useState([]);
    const [orderStatusFilter, setOrderStatusFilter] = useState('all');
    const [loadingOrders, setLoadingOrders] = useState(true);
    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelling, setCancelling] = useState(false);

    const loadCatalog = useCallback(async (searchTerm = '', vendorId = '') => {
        setLoadingCatalog(true);
        const params = new URLSearchParams();
        if (searchTerm.trim()) params.set('search', searchTerm.trim());
        if (vendorId) params.set('vendor_id', vendorId);
        const query = params.toString() ? `?${params.toString()}` : '';

        try {
            const { data } = await apiRequest(`/products${query}`);
            const list = data.data || [];
            setProducts(list);

            if (!searchTerm.trim() && !vendorId) {
                const map = new Map();
                list.forEach((p) => {
                    if (p.vendor) map.set(p.vendor.id, p.vendor.business_name);
                });
                setVendors(Array.from(map, ([id, name]) => ({ id: String(id), name })));
            }
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setLoadingCatalog(false);
        }
    }, [toast]);

    const loadOrders = useCallback(async () => {
        setLoadingOrders(true);
        try {
            const { data } = await apiRequest('/orders');
            setOrders(data.data || []);
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setLoadingOrders(false);
        }
    }, [toast]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadCatalog(search, vendorFilter);
        }, 180);
        return () => clearTimeout(timer);
    }, [search, vendorFilter, loadCatalog]);

    const sortedProducts = useMemo(() => {
        const list = [...products];
        if (sortBy === 'price_asc') return list.sort((a, b) => Number(a.price) - Number(b.price));
        if (sortBy === 'price_desc') return list.sort((a, b) => Number(b.price) - Number(a.price));
        if (sortBy === 'name') return list.sort((a, b) => a.name.localeCompare(b.name));
        return list;
    }, [products, sortBy]);

    const filteredOrders = useMemo(() => {
        if (orderStatusFilter === 'all') return orders;
        return orders.filter((o) => o.status === orderStatusFilter);
    }, [orders, orderStatusFilter]);

    function addToCart(product) {
        setCart((prev) => {
            const existing = prev[product.id];
            const nextQty = existing ? existing.quantity + 1 : 1;
            if (nextQty > product.stock) {
                toast(`Only ${product.stock} available for ${product.name}.`, 'error');
                return prev;
            }
            if (!existing) {
                toast(`Added ${product.name} to cart`, 'info');
            }
            return { ...prev, [product.id]: { product, quantity: nextQty } };
        });
    }

    function updateQty(productId, delta) {
        setCart((prev) => {
            const entry = prev[productId];
            if (!entry) return prev;
            const nextQty = entry.quantity + delta;
            if (nextQty <= 0) {
                const copy = { ...prev };
                delete copy[productId];
                return copy;
            }
            if (nextQty > entry.product.stock) {
                toast(`Max stock reached (${entry.product.stock}).`, 'info');
                return prev;
            }
            return { ...prev, [productId]: { ...entry, quantity: nextQty } };
        });
    }

    const cartEntries = Object.values(cart);
    const cartItemCount = cartEntries.reduce((sum, e) => sum + e.quantity, 0);
    const cartTotal = cartEntries.reduce((sum, e) => sum + Number(e.product.price) * e.quantity, 0);

    const cartByVendor = useMemo(() => {
        const groups = {};
        cartEntries.forEach((entry) => {
            const key = entry.product.vendor_id;
            if (!groups[key]) {
                groups[key] = {
                    vendorName: entry.product.vendor?.business_name || `Vendor #${key}`,
                    entries: [],
                    subtotal: 0,
                };
            }
            groups[key].entries.push(entry);
            groups[key].subtotal += Number(entry.product.price) * entry.quantity;
        });
        return Object.values(groups);
    }, [cartEntries]);

    async function handleCheckout() {
        if (cartEntries.length === 0) return;
        setCheckingOut(true);
        try {
            const { data } = await apiRequest('/orders', {
                method: 'POST',
                headers: { 'Idempotency-Key': createUuid() },
                body: JSON.stringify({
                    items: cartEntries.map(({ product, quantity }) => ({
                        product_id: product.id,
                        quantity,
                    })),
                }),
            });
            setCart({});
            setCartOpen(false);
            setActiveTab('orders');
            toast(`Order #${data.order.id} placed · split into ${data.order.vendor_orders.length} vendor order(s).`);
            await Promise.all([loadCatalog(search, vendorFilter), loadOrders()]);
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setCheckingOut(false);
        }
    }

    async function confirmCancelOrder() {
        if (!cancelTarget) return;
        setCancelling(true);
        try {
            await apiRequest(`/orders/${cancelTarget.id}/cancel`, { method: 'POST' });
            toast(`Order #${cancelTarget.id} cancelled and stock restored.`);
            setCancelTarget(null);
            await Promise.all([loadCatalog(search, vendorFilter), loadOrders()]);
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setCancelling(false);
        }
    }

    const navItems = [
        { id: 'catalog', label: 'Catalog', icon: IconBox, badge: products.length },
        { id: 'orders', label: 'My Orders', icon: IconReceipt, badge: orders.filter((o) => o.status === 'pending').length },
    ];

    return (
        <Layout
            navItems={navItems}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            title={activeTab === 'catalog' ? 'Catalog' : 'My Orders'}
            subtitle={activeTab === 'catalog' ? 'Active products from independent vendors' : 'Track status across every vendor split'}
            headerActions={
                <>
                    <button
                        type="button"
                        onClick={() => (activeTab === 'catalog' ? loadCatalog(search, vendorFilter) : loadOrders())}
                        className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-950 hover:bg-neutral-50 transition"
                        title="Refresh"
                    >
                        <IconRefresh className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setCartOpen(true)}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold transition"
                    >
                        <IconBag className="w-4 h-4" />
                        <span>Cart</span>
                        <span className="px-1.5 py-0.5 rounded bg-white/15 tabular-nums">{cartItemCount}</span>
                    </button>
                </>
            }
        >
            {activeTab === 'catalog' ? (
                <div className="space-y-5">
                    {/* Search & Filter Toolbar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-sm">
                            <IconSearch className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search products..."
                                className="w-full rounded-lg border border-neutral-200 bg-white pl-9 pr-3 py-2 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950/10 focus:border-neutral-900 transition"
                            />
                        </div>

                        <div className="flex items-center gap-2 overflow-x-auto">
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 focus:outline-none focus:border-neutral-900"
                            >
                                <option value="newest">Sort: Default</option>
                                <option value="price_asc">Price: Low to High</option>
                                <option value="price_desc">Price: High to Low</option>
                                <option value="name">Name: A–Z</option>
                            </select>
                        </div>
                    </div>

                    {/* Vendor Filter Pills */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                            type="button"
                            onClick={() => setVendorFilter('')}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${
                                vendorFilter === ''
                                    ? 'bg-neutral-950 text-white border-neutral-950'
                                    : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
                            }`}
                        >
                            All vendors
                        </button>
                        {vendors.map((v) => (
                            <button
                                key={v.id}
                                type="button"
                                onClick={() => setVendorFilter(v.id)}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${
                                    vendorFilter === v.id
                                        ? 'bg-neutral-950 text-white border-neutral-950'
                                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
                                }`}
                            >
                                {v.name}
                            </button>
                        ))}
                    </div>

                    {/* Product Grid */}
                    {loadingCatalog ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {[1, 2, 3, 4, 5, 6].map((n) => (
                                <div key={n} className="bg-white rounded-2xl border border-neutral-200 p-5 h-48 animate-pulse" />
                            ))}
                        </div>
                    ) : sortedProducts.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-neutral-200 p-12 text-center">
                            <p className="text-sm font-medium text-neutral-900">No products found</p>
                            <p className="text-xs text-neutral-500 mt-1">Try clearing your search or choosing another vendor.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {sortedProducts.map((p) => {
                                const outOfStock = p.stock < 1;
                                const lowStock = !outOfStock && p.stock <= 5;
                                const inCart = cart[p.id]?.quantity || 0;

                                return (
                                    <article
                                        key={p.id}
                                        className="group bg-white rounded-2xl border border-neutral-200/90 hover:border-neutral-400 transition overflow-hidden flex flex-col"
                                    >
                                        <div className="h-28 bg-neutral-100 border-b border-neutral-100 flex items-center justify-center relative">
                                            <IconBox className="w-8 h-8 text-neutral-300 group-hover:text-neutral-500 transition" />
                                            <span className="absolute top-3 left-3 text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/90 border border-neutral-200/80 text-neutral-600">
                                                {p.vendor?.business_name || 'Vendor'}
                                            </span>
                                            {lowStock && (
                                                <span className="absolute top-3 right-3 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800">
                                                    Low stock
                                                </span>
                                            )}
                                        </div>
                                        <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <h3 className="text-sm font-semibold text-neutral-950 leading-snug">
                                                        {p.name}
                                                    </h3>
                                                    <span className="text-sm font-semibold text-neutral-950 tabular-nums shrink-0">
                                                        {formatMoney(p.price)}
                                                    </span>
                                                </div>
                                                <p className={`text-xs mt-1 tabular-nums ${outOfStock ? 'text-rose-600 font-medium' : 'text-neutral-500'}`}>
                                                    {outOfStock ? 'Out of stock' : `${p.stock} available`}
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                {inCart > 0 ? (
                                                    <div className="flex items-center justify-between w-full rounded-lg border border-neutral-200 bg-neutral-50 p-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQty(p.id, -1)}
                                                            className="w-7 h-7 rounded-md bg-white border border-neutral-200 flex items-center justify-center hover:bg-neutral-100"
                                                        >
                                                            <IconMinus className="w-3.5 h-3.5" />
                                                        </button>
                                                        <span className="text-xs font-semibold tabular-nums">{inCart} in cart</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQty(p.id, 1)}
                                                            className="w-7 h-7 rounded-md bg-white border border-neutral-200 flex items-center justify-center hover:bg-neutral-100"
                                                        >
                                                            <IconPlus className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        disabled={outOfStock}
                                                        onClick={() => addToCart(p)}
                                                        className="w-full py-2 rounded-lg text-xs font-semibold bg-neutral-950 hover:bg-neutral-800 disabled:bg-neutral-200 disabled:text-neutral-400 text-white transition"
                                                    >
                                                        {outOfStock ? 'Unavailable' : 'Add to cart'}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </div>
            ) : (
                <div className="space-y-5">
                    {/* Status filter tabs */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                        {['all', 'pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].map((status) => (
                            <button
                                key={status}
                                type="button"
                                onClick={() => setOrderStatusFilter(status)}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition border ${
                                    orderStatusFilter === status
                                        ? 'bg-neutral-950 text-white border-neutral-950'
                                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
                                }`}
                            >
                                {status}
                            </button>
                        ))}
                    </div>

                    {loadingOrders ? (
                        <div className="space-y-3">
                            {[1, 2].map((n) => (
                                <div key={n} className="bg-white rounded-2xl border border-neutral-200 h-32 animate-pulse" />
                            ))}
                        </div>
                    ) : filteredOrders.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-neutral-200 p-12 text-center">
                            <p className="text-sm font-medium text-neutral-900">No orders here yet</p>
                            <p className="text-xs text-neutral-500 mt-1">
                                {orderStatusFilter === 'all' ? 'Add items from the catalog to place your first order.' : 'Try selecting another status filter.'}
                            </p>
                            {orderStatusFilter === 'all' && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('catalog')}
                                    className="mt-4 px-4 py-2 rounded-lg bg-neutral-950 text-white text-xs font-semibold hover:bg-neutral-800 transition"
                                >
                                    Browse catalog
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filteredOrders.map((order) => (
                                <div key={order.id} className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
                                    <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100">
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2.5">
                                                <span className="text-sm font-semibold text-neutral-950 tabular-nums">Order #{order.id}</span>
                                                <StatusBadge status={order.status} />
                                                <span className="text-xs text-neutral-400">
                                                    {(order.vendor_orders || []).length} vendor split(s)
                                                </span>
                                            </div>
                                            <OrderTimeline status={order.status} />
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-base font-semibold text-neutral-950 tabular-nums">
                                                {formatMoney(order.total_amount)}
                                            </span>
                                            {order.status === 'pending' && (
                                                <button
                                                    type="button"
                                                    onClick={() => setCancelTarget(order)}
                                                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition"
                                                >
                                                    Cancel
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3 bg-neutral-50/60">
                                        {(order.vendor_orders || []).map((vo) => (
                                            <div key={vo.id} className="bg-white rounded-xl border border-neutral-200/80 p-3.5">
                                                <div className="flex items-center justify-between gap-2 mb-2.5">
                                                    <span className="text-xs font-semibold text-neutral-900">
                                                        {vo.vendor?.business_name || `Vendor #${vo.vendor_id}`}
                                                    </span>
                                                    <StatusBadge status={vo.status} />
                                                </div>
                                                <ul className="space-y-1 text-xs text-neutral-600 mb-2.5">
                                                    {(vo.items || []).map((item) => (
                                                        <li key={item.id} className="flex justify-between gap-2">
                                                            <span className="truncate">
                                                                <span className="tabular-nums font-medium text-neutral-800">{item.quantity}×</span>{' '}
                                                                {item.product?.name || `Product #${item.product_id}`}
                                                            </span>
                                                            <span className="tabular-nums shrink-0">{formatMoney(item.total_price)}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                                <div className="pt-2 border-t border-neutral-100 flex justify-between text-xs font-semibold text-neutral-900 tabular-nums">
                                                    <span>Subtotal</span>
                                                    <span>{formatMoney(vo.subtotal)}</span>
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

            {/* Slide-over Cart Drawer */}
            {cartOpen && (
                <div
                    className="fixed inset-0 z-50 flex justify-end bg-neutral-950/40 backdrop-blur-[2px] animate-fade-in"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setCartOpen(false);
                    }}
                >
                    <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-drawer-in">
                        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-semibold text-neutral-950">Shopping Cart</h2>
                                <p className="text-xs text-neutral-500 tabular-nums">
                                    {cartItemCount} item(s) · {cartByVendor.length} vendor order(s)
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCartOpen(false)}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100"
                            >
                                <IconX className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-5">
                            {cartEntries.length === 0 ? (
                                <div className="py-16 text-center">
                                    <IconBag className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
                                    <p className="text-sm font-medium text-neutral-800">Your cart is empty</p>
                                    <p className="text-xs text-neutral-500 mt-1">
                                        Add products from multiple vendors to see automatic order splitting.
                                    </p>
                                </div>
                            ) : (
                                cartByVendor.map((group) => (
                                    <div key={group.vendorName} className="space-y-2.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-semibold text-neutral-900">{group.vendorName}</span>
                                            <span className="text-neutral-500 tabular-nums">{formatMoney(group.subtotal)}</span>
                                        </div>
                                        <div className="space-y-2">
                                            {group.entries.map(({ product, quantity }) => (
                                                <div
                                                    key={product.id}
                                                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-neutral-200 bg-neutral-50/70"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="text-sm font-medium text-neutral-900 truncate">{product.name}</div>
                                                        <div className="text-xs text-neutral-500 tabular-nums">{formatMoney(product.price)} each</div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQty(product.id, -1)}
                                                            className="w-7 h-7 rounded-md border border-neutral-200 bg-white flex items-center justify-center hover:bg-neutral-100"
                                                        >
                                                            <IconMinus className="w-3 h-3" />
                                                        </button>
                                                        <span className="w-6 text-center text-xs font-semibold tabular-nums">{quantity}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQty(product.id, 1)}
                                                            className="w-7 h-7 rounded-md border border-neutral-200 bg-white flex items-center justify-center hover:bg-neutral-100"
                                                        >
                                                            <IconPlus className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="p-6 border-t border-neutral-200 bg-neutral-50/70 space-y-3">
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-neutral-600">Total</span>
                                <span className="text-lg font-semibold text-neutral-950 tabular-nums">{formatMoney(cartTotal)}</span>
                            </div>
                            <button
                                type="button"
                                disabled={cartEntries.length === 0 || checkingOut}
                                onClick={handleCheckout}
                                className="w-full py-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 disabled:bg-neutral-300 text-white text-sm font-semibold transition"
                            >
                                {checkingOut ? 'Processing checkout...' : `Place order · ${formatMoney(cartTotal)}`}
                            </button>
                            <p className="text-[11px] text-center text-neutral-500">
                                Sends a unique <span className="font-mono">Idempotency-Key</span> header &amp; locks stock atomically.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmModal
                open={Boolean(cancelTarget)}
                onClose={() => setCancelTarget(null)}
                onConfirm={confirmCancelOrder}
                loading={cancelling}
                danger
                title={`Cancel Order #${cancelTarget?.id}?`}
                description="All vendor splits for this pending order will be cancelled and reserved stock will be returned immediately."
                confirmLabel="Cancel order"
            />
        </Layout>
    );
}
