const TOKEN_KEY = 'ordersync_token';
const USER_KEY = 'ordersync_user';

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function getUser() {
    try {
        return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
        return null;
    }
}

export function setAuth(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}

export function dashboardForRole(role) {
    if (role === 'admin') return '/dashboard/admin';
    if (role === 'vendor') return '/dashboard/vendor';
    return '/dashboard/customer';
}

export function formatMoney(amount) {
    return `$${Number(amount || 0).toFixed(2)}`;
}

export function createUuid() {
    if (window.crypto && window.crypto.randomUUID) {
        return window.crypto.randomUUID();
    }
    return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function apiRequest(path, options = {}) {
    const token = getToken();
    const headers = {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };

    const response = await fetch(`/api${path}`, {
        ...options,
        headers,
    });

    if (response.status === 401 && path !== '/login') {
        clearAuth();
        window.location.href = '/login';
        throw new Error('Session expired. Please sign in again.');
    }

    let data = null;
    try {
        data = await response.json();
    } catch {
        data = null;
    }

    if (!response.ok) {
        const firstFieldError = data?.errors ? Object.values(data.errors).flat()[0] : null;
        const message = firstFieldError || data?.message || `Request failed (${response.status})`;
        const err = new Error(message);
        err.status = response.status;
        err.data = data;
        throw err;
    }

    return { data, status: response.status, headers: response.headers };
}
