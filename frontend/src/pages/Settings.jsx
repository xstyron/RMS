import React from 'react';
import { NavLink } from 'react-router-dom';
import { UtensilsCrossed, Table2, Users, Shield } from 'lucide-react';

const Settings = () => (
    <>
        <div className="page-header"><h1>Settings</h1></div>
        <div className="page-body">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
                {[
                    { to: '/menu', icon: <UtensilsCrossed size={28}/>, label: 'Menu Management', desc: 'Add/Edit/Delete menu items, categories, and tax rates.' },
                    { to: '/tables', icon: <Table2 size={28}/>, label: 'Table Management', desc: 'Configure restaurant tables, seating capacity and status.' },
                    { to: '/staff', icon: <Users size={28}/>, label: 'Staff Management', desc: 'Manage waiters and counter staff accounts.' },
                ].map(item => (
                    <NavLink key={item.to} to={item.to} style={{ textDecoration: 'none' }}>
                        <div className="card card-body" style={{ cursor: 'pointer', transition: 'all .15s' }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.boxShadow = '0 0 0 3px var(--primary-light)'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'var(--shadow)'; }}>
                            <div style={{ color: 'var(--primary)', marginBottom: 10 }}>{item.icon}</div>
                            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{item.label}</div>
                            <div style={{ color: 'var(--text-3)', fontSize: 13 }}>{item.desc}</div>
                        </div>
                    </NavLink>
                ))}
            </div>
        </div>
    </>
);

export default Settings;
