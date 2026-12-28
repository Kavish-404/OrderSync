import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { ToastProvider } from './components/Toast';

const rootEl = document.getElementById('root');
const showDemoAccounts = rootEl.dataset.demo === '1';

createRoot(rootEl).render(
    <React.StrictMode>
        <BrowserRouter>
            <ToastProvider>
                <App showDemoAccounts={showDemoAccounts} />
            </ToastProvider>
        </BrowserRouter>
    </React.StrictMode>
);
