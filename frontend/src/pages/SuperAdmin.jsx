import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Plus, X, Building2, RefreshCw, KeyRound, Eye, EyeOff, ShieldAlert, CheckCircle2 } from 'lucide-react';

/* ─── Password strength helper ─── */
const getStrength = (pw) => {
    if (!pw) return { level: 0, label: '', color: '' };
    let score = 0;
    if (pw.length >= 6)  score++;
    if (pw.length >= 10) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 1) return { level: score, label: 'Weak',   color: 'var(--danger)' };
    if (score <= 3) return { level: score, label: 'Medium', color: 'var(--warning)' };
    return              { level: score, label: 'Strong', color: 'var(--success)' };
};

const SuperAdmin = () => {
    const [tenants, setTenants]         = useState([]);
    const [isModalOpen, setModalOpen]   = useState(false);

    /* Reset-password modal state */
    const [resetTarget, setResetTarget] = useState(null);   // { id, name }
    const [resetStep,   setResetStep]   = useState(1);      // 1 = confirm, 2 = enter password
    const [newPassword, setNewPassword] = useState('');
    const [showPw,      setShowPw]      = useState(false);
    const [resetLoading, setResetLoading] = useState(false);
    const [resetError,   setResetError]   = useState('');
    const [resetSuccess, setResetSuccess] = useState(false);

    /* Create-tenant form state */
    const [formData, setFormData] = useState({ name: '', address: '', contact_phone: '', admin_email: '', admin_password: '' });
    const [error,    setError]    = useState('');
    const [loading,  setLoading]  = useState(false);

    const set = (k, v) => setFormData(f => ({ ...f, [k]: v }));

    const fetchTenants = async () => {
        try {
            const { data } = await api.get('/tenants');
            setTenants(data);
        } catch (err) {
            console.error('Failed to fetch tenants', err);
        }
    };

    useEffect(() => { fetchTenants(); }, []);

    /* ── Create tenant ── */
    const openModal = () => {
        setFormData({ name: '', address: '', contact_phone: '', admin_email: '', admin_password: '' });
        setError('');
        setModalOpen(true);
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await api.post('/tenants', formData);
            setModalOpen(false);
            fetchTenants();
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to create restaurant');
        } finally {
            setLoading(false);
        }
    };

    /* ── Reset password ── */
    const openResetModal = (tenant) => {
        setResetTarget(tenant);
        setResetStep(1);
        setNewPassword('');
        setShowPw(false);
        setResetError('');
        setResetSuccess(false);
    };

    const closeResetModal = () => setResetTarget(null);

    const handleResetConfirm = async (e) => {
        e.preventDefault();
        if (newPassword.length < 6) {
            setResetError('Password must be at least 6 characters');
            return;
        }
        setResetError('');
        setResetLoading(true);
        try {
            await api.patch(`/tenants/${resetTarget.id}/reset-password`, { new_password: newPassword });
            setResetSuccess(true);
        } catch (err) {
            setResetError(err.response?.data?.error || 'Failed to reset password');
        } finally {
            setResetLoading(false);
        }
    };

    const strength = getStrength(newPassword);

    return (
        <>
            {/* Page Header */}
            <div className="page-header">
                <div className="flex-center gap-8">
                    <Building2 size={20} color="var(--primary)" />
                    <h1>Tenant Management</h1>
                </div>
                <div className="flex-center gap-8">
                    <button className="btn btn-ghost btn-sm" onClick={fetchTenants}>
                        <RefreshCw size={14} /> Refresh
                    </button>
                    <button className="btn btn-primary" onClick={openModal}>
                        <Plus size={15} /> Add Restaurant
                    </button>
                </div>
            </div>

            {/* Page Body */}
            <div className="page-body">
                {/* Stats Row */}
                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
                    <div className="stat-card stat-blue">
                        <div className="stat-card-value">{tenants.length}</div>
                        <div className="stat-card-label">Total Restaurants</div>
                    </div>
                    <div className="stat-card stat-green">
                        <div className="stat-card-value">{tenants.length}</div>
                        <div className="stat-card-label">Active Tenants</div>
                    </div>
                </div>

                {/* Tenants Table */}
                <div className="card card-table">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Restaurant Name</th>
                                <th>Address</th>
                                <th>Contact Phone</th>
                                <th>Joined On</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tenants.map(t => (
                                <tr key={t.id}>
                                    <td className="text-muted">{t.id}</td>
                                    <td>
                                        <div className="flex-center gap-8">
                                            <div style={{ width: 32, height: 32, background: 'var(--primary-light)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', fontWeight: 700, fontSize: 14, flexShrink: 0 }}>
                                                {t.name.charAt(0).toUpperCase()}
                                            </div>
                                            <strong>{t.name}</strong>
                                        </div>
                                    </td>
                                    <td className="text-muted">{t.address || '—'}</td>
                                    <td>{t.contact_phone || '—'}</td>
                                    <td className="text-muted">{new Date(t.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                                    <td>
                                        <button
                                            className="btn btn-warning btn-sm"
                                            onClick={() => openResetModal(t)}
                                            title="Reset admin password"
                                            id={`reset-pw-btn-${t.id}`}
                                        >
                                            <KeyRound size={13} /> Reset Password
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {tenants.length === 0 && (
                                <tr>
                                    <td colSpan={6}>
                                        <div className="empty-state">
                                            <Building2 size={40} />
                                            <p>No restaurants yet. Add one to get started.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Create Tenant Modal ── */}
            {isModalOpen && (
                <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModalOpen(false)}>
                    <div className="modal modal-lg">
                        <div className="modal-header">
                            <div className="flex-center gap-8">
                                <div style={{ width: 34, height: 34, background: 'var(--primary-light)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Building2 size={18} color="var(--primary)" />
                                </div>
                                <h2>Register New Restaurant</h2>
                            </div>
                            <button className="btn-close" onClick={() => setModalOpen(false)}>
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleCreate}>
                            <div className="modal-body">
                                {error && <div className="alert alert-error">{error}</div>}

                                {/* Section: Restaurant */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                                    <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.6px', color: 'var(--primary)' }}>🏢 Restaurant Details</span>
                                </div>

                                <div className="form-group">
                                    <label>Restaurant Name <span style={{ color: 'var(--danger)' }}>*</span></label>
                                    <input className="form-control" type="text" value={formData.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Spice Garden, Tandoor House" autoFocus required />
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>Address</label>
                                        <input className="form-control" type="text" value={formData.address} onChange={e => set('address', e.target.value)} placeholder="Full address" />
                                    </div>
                                    <div className="form-group">
                                        <label>Contact Phone</label>
                                        <input className="form-control" type="tel" value={formData.contact_phone} onChange={e => set('contact_phone', e.target.value)} placeholder="10-digit number" />
                                    </div>
                                </div>

                                {/* Section: Admin Account */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '18px 0 14px', paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                                    <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.6px', color: 'var(--primary)' }}>👤 Admin Account</span>
                                </div>

                                <div className="form-group">
                                    <label>Admin Email <span style={{ color: 'var(--danger)' }}>*</span></label>
                                    <input className="form-control" type="email" value={formData.admin_email} onChange={e => set('admin_email', e.target.value)} placeholder="admin@restaurant.com" required />
                                </div>
                                <div className="form-group">
                                    <label>Default Password <span style={{ color: 'var(--danger)' }}>*</span></label>
                                    <input className="form-control" type="password" value={formData.admin_password} onChange={e => set('admin_password', e.target.value)} placeholder="Minimum 6 characters" minLength={6} required />
                                </div>

                                <div style={{ background: 'var(--warning-light)', border: '1px solid #ffe066', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: 'var(--warning)' }}>
                                    ⚠️ The admin user will immediately be able to log in with these credentials after creation.
                                </div>
                            </div>

                            <div className="modal-footer">
                                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={loading || !formData.name || !formData.admin_email || !formData.admin_password}>
                                    {loading ? 'Creating…' : <><Plus size={14}/> Create Restaurant</>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── Reset Password Modal ── */}
            {resetTarget && (
                <div className="modal-overlay" onClick={e => e.target === e.currentTarget && !resetLoading && closeResetModal()}>
                    <div className="modal">
                        <div className="modal-header">
                            <div className="flex-center gap-8">
                                <div style={{ width: 34, height: 34, background: 'var(--warning-light)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <KeyRound size={18} color="var(--warning)" />
                                </div>
                                <div>
                                    <h2 style={{ fontSize: 15 }}>Reset Admin Password</h2>
                                    <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>{resetTarget.name}</div>
                                </div>
                            </div>
                            {!resetLoading && (
                                <button className="btn-close" onClick={closeResetModal}>
                                    <X size={18} />
                                </button>
                            )}
                        </div>

                        <div className="modal-body">
                            {/* Step 1 — Confirmation */}
                            {resetStep === 1 && !resetSuccess && (
                                <>
                                    {/* Security banner */}
                                    <div style={{ display: 'flex', gap: 12, background: 'var(--warning-light)', border: '1px solid #ffe066', borderRadius: 10, padding: '14px 16px', marginBottom: 18 }}>
                                        <ShieldAlert size={22} color="var(--warning)" style={{ flexShrink: 0, marginTop: 1 }} />
                                        <div>
                                            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--warning)', marginBottom: 4 }}>Security Action</div>
                                            <div style={{ fontSize: 12.5, color: 'var(--text-2)', lineHeight: 1.55 }}>
                                                You are about to reset the admin password for <strong>{resetTarget.name}</strong>.
                                                The restaurant admin will need to use the new password to log in.
                                                This action is logged and irreversible.
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ background: 'var(--surface2)', borderRadius: 8, border: '1px solid var(--border)', padding: '12px 16px', fontSize: 13, color: 'var(--text-2)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <Building2 size={16} color="var(--primary)" style={{ flexShrink: 0 }} />
                                            <span>Restaurant: <strong style={{ color: 'var(--text)' }}>{resetTarget.name}</strong></span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border-light)' }}>
                                            <KeyRound size={16} color="var(--text-3)" style={{ flexShrink: 0 }} />
                                            <span style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                                                <span>User ID: <strong style={{ color: 'var(--text)', fontFamily: 'monospace', fontSize: 13 }}>#{resetTarget.admin_user_id ?? '—'}</strong></span>
                                                <span style={{ color: 'var(--border)' }}>|</span>
                                                <span>Username: <strong style={{ color: 'var(--text)' }}>{resetTarget.admin_username ?? '—'}</strong></span>
                                            </span>
                                        </div>
                                    </div>

                                    <p style={{ fontSize: 13, color: 'var(--text-3)', marginTop: 14, textAlign: 'center' }}>
                                        Do you want to proceed to set a new password?
                                    </p>
                                </>
                            )}

                            {/* Step 2 — Enter new password */}
                            {resetStep === 2 && !resetSuccess && (
                                <form id="reset-pw-form" onSubmit={handleResetConfirm}>
                                    {resetError && <div className="alert alert-error">{resetError}</div>}

                                    <div className="form-group" style={{ marginBottom: 8 }}>
                                        <label>New Password <span style={{ color: 'var(--danger)' }}>*</span></label>
                                        <div style={{ position: 'relative' }}>
                                            <input
                                                id="reset-password-input"
                                                className="form-control"
                                                type={showPw ? 'text' : 'password'}
                                                value={newPassword}
                                                onChange={e => { setNewPassword(e.target.value); setResetError(''); }}
                                                placeholder="Minimum 6 characters"
                                                autoFocus
                                                style={{ paddingRight: 40 }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPw(s => !s)}
                                                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', alignItems: 'center' }}
                                                tabIndex={-1}
                                            >
                                                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Strength meter */}
                                    {newPassword.length > 0 && (
                                        <div style={{ marginBottom: 16 }}>
                                            <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
                                                {[1,2,3,4,5].map(i => (
                                                    <div key={i} style={{ flex: 1, height: 4, borderRadius: 4, background: i <= strength.level ? strength.color : 'var(--border)', transition: 'background .2s' }} />
                                                ))}
                                            </div>
                                            <div style={{ fontSize: 11, fontWeight: 600, color: strength.color }}>
                                                {strength.label}
                                            </div>
                                        </div>
                                    )}

                                    <div style={{ background: 'var(--danger-light)', border: '1px solid #ffc9c9', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: 'var(--danger)', lineHeight: 1.5 }}>
                                        🔒 Make sure to communicate this new password securely to the restaurant admin.
                                    </div>
                                </form>
                            )}

                            {/* Success state */}
                            {resetSuccess && (
                                <div style={{ textAlign: 'center', padding: '10px 0 4px' }}>
                                    <div style={{ width: 60, height: 60, background: 'var(--success-light)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                                        <CheckCircle2 size={30} color="var(--success)" />
                                    </div>
                                    <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>Password Reset Successfully</div>
                                    <div style={{ fontSize: 13, color: 'var(--text-3)', lineHeight: 1.6 }}>
                                        The admin password for <strong style={{ color: 'var(--text)' }}>{resetTarget.name}</strong> has been updated.
                                        <br />Please share the new password securely with the restaurant admin.
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="modal-footer">
                            {!resetSuccess && resetStep === 1 && (
                                <>
                                    <button type="button" className="btn btn-ghost" onClick={closeResetModal}>Cancel</button>
                                    <button
                                        type="button"
                                        className="btn btn-warning"
                                        onClick={() => setResetStep(2)}
                                        id="reset-pw-proceed-btn"
                                    >
                                        <KeyRound size={14} /> Yes, Proceed
                                    </button>
                                </>
                            )}

                            {!resetSuccess && resetStep === 2 && (
                                <>
                                    <button type="button" className="btn btn-ghost" onClick={() => { setResetStep(1); setResetError(''); setNewPassword(''); }} disabled={resetLoading}>
                                        ← Back
                                    </button>
                                    <button
                                        type="submit"
                                        form="reset-pw-form"
                                        className="btn btn-danger"
                                        disabled={resetLoading || newPassword.length < 6}
                                        id="reset-pw-confirm-btn"
                                    >
                                        {resetLoading ? 'Resetting…' : <><KeyRound size={14} /> Reset Password</>}
                                    </button>
                                </>
                            )}

                            {resetSuccess && (
                                <button type="button" className="btn btn-success" onClick={closeResetModal}>
                                    <CheckCircle2 size={14} /> Done
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default SuperAdmin;
