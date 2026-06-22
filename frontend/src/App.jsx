import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import useStore from './store/useStore';
import api from './services/api';

import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Kitchen from './pages/Kitchen';
import MenuManagement from './pages/MenuManagement';
import TableManagement from './pages/TableManagement';
import StaffManagement from './pages/StaffManagement';
import Settings from './pages/Settings';
import SuperAdmin from './pages/SuperAdmin';
import CollectionReport from './pages/CollectionReport';

const PrivateRoute = ({ children, roles }) => {
    const { isAuthenticated, user } = useStore();
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    if (roles && !roles.includes(user?.role)) return <Navigate to="/" replace />;
    return children;
};

const RootRedirect = () => {
    const user = useStore(s => s.user);
    if (user?.role === 'superadmin') return <Navigate to="/superadmin" replace />;
    return <Dashboard />;
};

const App = () => {
    const { isAuthenticated, setUser, logout } = useStore();

    useEffect(() => {
        if (isAuthenticated) {
            api.get('/auth/me').then(res => setUser(res.data.user)).catch(() => logout());
        }
    }, [isAuthenticated]);

    return (
        <Routes>
            <Route path="/login" element={<Login />} />

            <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
                <Route index element={<RootRedirect />} />
                <Route path="pos"     element={<POS />} />
                <Route path="kitchen" element={<Kitchen />} />
                <Route path="menu"    element={<PrivateRoute roles={['admin']}><MenuManagement /></PrivateRoute>} />
                <Route path="tables"  element={<PrivateRoute roles={['admin']}><TableManagement /></PrivateRoute>} />
                <Route path="staff"   element={<PrivateRoute roles={['admin']}><StaffManagement /></PrivateRoute>} />
                <Route path="settings"  element={<PrivateRoute roles={['admin']}><Settings /></PrivateRoute>} />
                <Route path="reports"   element={<PrivateRoute roles={['admin','superadmin']}><CollectionReport /></PrivateRoute>} />
                <Route path="superadmin" element={<PrivateRoute roles={['superadmin']}><SuperAdmin /></PrivateRoute>} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
};

export default App;
