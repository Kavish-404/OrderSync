import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { dashboardForRole, getToken, getUser } from './api';
import AdminDashboard from './pages/AdminDashboard';
import CustomerDashboard from './pages/CustomerDashboard';
import LoginPage from './pages/LoginPage';
import VendorDashboard from './pages/VendorDashboard';

function ProtectedRoute({ role, children }) {
    const token = getToken();
    const user = getUser();

    if (!token || !user) {
        return <Navigate to="/login" replace />;
    }

    if (user.role !== role) {
        return <Navigate to={dashboardForRole(user.role)} replace />;
    }

    return children;
}

export default function App({ showDemoAccounts }) {
    return (
        <Routes>
            <Route path="/" element={<LoginPage showDemoAccounts={showDemoAccounts} />} />
            <Route path="/login" element={<LoginPage showDemoAccounts={showDemoAccounts} />} />
            <Route
                path="/dashboard/customer"
                element={
                    <ProtectedRoute role="customer">
                        <CustomerDashboard />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/dashboard/vendor"
                element={
                    <ProtectedRoute role="vendor">
                        <VendorDashboard />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/dashboard/admin"
                element={
                    <ProtectedRoute role="admin">
                        <AdminDashboard />
                    </ProtectedRoute>
                }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
