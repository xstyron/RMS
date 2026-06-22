import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Settings, LogOut, UtensilsCrossed, Users, Table2, ChefHat, Building2, BarChart3 } from 'lucide-react';
import useStore from '../store/useStore';

const Layout = () => {
    const { user, logout } = useStore();
    const navigate = useNavigate();

    const handleLogout = () => { logout(); navigate('/login'); };
    const initial = user?.username?.charAt(0).toUpperCase() || '?';

    const isSuperAdmin = user?.role === 'superadmin';

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="sidebar-logo">
                    <div className="sidebar-logo-icon">🍽</div>
                    <div>
                        <div className="sidebar-logo-text">Restro POS</div>
                        <div className="sidebar-logo-sub">{user?.tenant_name || 'System'}</div>
                    </div>
                </div>

                <ul className="sidebar-nav">
                    {isSuperAdmin ? (
                        <>
                            <li className="section-label">Admin</li>
                            <li><NavLink to="/superadmin" end><Building2 size={17}/> Tenants</NavLink></li>
                            <li><NavLink to="/reports"><BarChart3 size={17}/> Collection Report</NavLink></li>
                        </>
                    ) : (
                        <>
                            <li className="section-label">Operations</li>
                            <li><NavLink to="/" end><LayoutDashboard size={17}/> Dashboard</NavLink></li>
                            <li><NavLink to="/pos"><ShoppingCart size={17}/> New Order</NavLink></li>
                            <li><NavLink to="/kitchen"><ChefHat size={17}/> Kitchen (KOT)</NavLink></li>
                            {user?.role === 'admin' && (
                                <>
                                    <li className="section-label">Management</li>
                                    <li><NavLink to="/menu"><UtensilsCrossed size={17}/> Menu</NavLink></li>
                                    <li><NavLink to="/tables"><Table2 size={17}/> Tables</NavLink></li>
                                    <li><NavLink to="/staff"><Users size={17}/> Staff</NavLink></li>
                                    <li><NavLink to="/settings"><Settings size={17}/> Settings</NavLink></li>
                                    <li className="section-label">Reports</li>
                                    <li><NavLink to="/reports"><BarChart3 size={17}/> Collection Report</NavLink></li>
                                </>
                            )}
                        </>
                    )}
                </ul>

                <div className="sidebar-footer">
                    <div className="sidebar-user">
                        <div className="sidebar-avatar">{initial}</div>
                        <div className="sidebar-user-info">
                            <div className="sidebar-user-name">{user?.username}</div>
                            <div className="sidebar-user-role">{user?.role}</div>
                        </div>
                    </div>
                    <button className="btn btn-ghost w-full" onClick={handleLogout} style={{ justifyContent: 'center' }}>
                        <LogOut size={15}/> Logout
                    </button>
                </div>
            </aside>

            <main className="main-content">
                <Outlet />
            </main>
        </div>
    );
};

export default Layout;
