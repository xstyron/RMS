import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Plus, Pencil, Trash2, X } from 'lucide-react';

const focusNextInModal = (currentField, saveCallback) => {
    const fields = Array.from(document.querySelectorAll('.modal [data-field]'));
    const idx = fields.findIndex(el => el.dataset.field === currentField);
    if (idx === -1) return;
    const next = fields[idx + 1];
    if (next) { next.focus(); if (typeof next.select === 'function') next.select(); }
    else saveCallback?.();
};
const onEnter = (field, save) => (e) => {
    if (e.key === 'Enter') { e.preventDefault(); focusNextInModal(field, save); }
};

const Modal = ({ title, onClose, children }) => (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
        <div className="modal"><div className="modal-header"><h2>{title}</h2><button className="btn-close" onClick={onClose}><X size={18}/></button></div>{children}</div>
    </div>
);

const StaffPage = () => {
    const [waiters, setWaiters] = useState([]);
    const [modal, setModal] = useState(false);
    const [edit, setEdit] = useState(null);
    const [form, setForm] = useState({ name: '', phone: '', status: 'active' });
    const [err, setErr] = useState('');

    const load = async () => { const { data } = await api.get('/waiters'); setWaiters(data); };
    useEffect(() => { load(); }, []);

    const openModal = (row = null) => { setErr(''); setEdit(row); setForm(row ? { ...row } : { name: '', phone: '', status: 'active' }); setModal(true); };
    const closeModal = () => { setModal(false); setEdit(null); };

    const doSave = async () => {
        setErr('');
        try {
            if (edit) await api.put(`/waiters/${edit.id}`, form);
            else await api.post('/waiters', form);
            load(); closeModal();
        } catch (e) { setErr(e.response?.data?.error || 'Error'); }
    };

    const remove = async (id) => {
        if (!confirm('Delete this staff member?')) return;
        try { await api.delete(`/waiters/${id}`); load(); } catch { alert('Failed'); }
    };

    return (
        <>
            <div className="page-header"><h1>Staff Management</h1><button className="btn btn-primary" onClick={() => openModal()}><Plus size={15}/> Add Staff</button></div>
            <div className="page-body">
                <div className="card card-table">
                    <table className="data-table">
                        <thead><tr><th>Name</th><th>Phone</th><th>Status</th><th>Actions</th></tr></thead>
                        <tbody>
                            {waiters.map(w => (
                                <tr key={w.id}>
                                    <td><strong>{w.name}</strong></td>
                                    <td>{w.phone || '—'}</td>
                                    <td>{w.status === 'active' ? <span className="badge badge-green">Active</span> : <span className="badge badge-gray">Inactive</span>}</td>
                                    <td><div className="table-actions">
                                        <button className="btn btn-sm btn-ghost" onClick={() => openModal(w)}><Pencil size={13}/></button>
                                        <button className="btn btn-sm btn-danger" onClick={() => remove(w.id)}><Trash2 size={13}/></button>
                                    </div></td>
                                </tr>
                            ))}
                            {waiters.length === 0 && <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32 }} className="text-muted">No staff yet</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>

            {modal && (
                <Modal title={edit ? 'Edit Staff' : 'Add Staff'} onClose={closeModal}>
                    <div className="modal-body">
                        {err && <div className="alert alert-error">{err}</div>}
                        <div className="form-group">
                            <label>Full Name <span style={{ color: 'var(--danger)' }}>*</span></label>
                            <input
                                data-field="stf-name"
                                className="form-control"
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                                placeholder="e.g. Ravi Kumar"
                                autoFocus
                                onKeyDown={onEnter('stf-name', doSave)}
                            />
                        </div>
                        <div className="form-group">
                            <label>Phone</label>
                            <input
                                data-field="stf-phone"
                                className="form-control"
                                value={form.phone}
                                onChange={e => setForm({ ...form, phone: e.target.value })}
                                placeholder="10-digit mobile"
                                onKeyDown={onEnter('stf-phone', doSave)}
                            />
                        </div>
                        <div className="form-group">
                            <label>Status</label>
                            <select
                                data-field="stf-status"
                                className="form-control"
                                value={form.status}
                                onChange={e => setForm({ ...form, status: e.target.value })}
                                onKeyDown={onEnter('stf-status', doSave)}
                            >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>⏎ Enter moves to next field · Enter on last field saves</div>
                    </div>
                    <div className="modal-footer">
                        <button className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                        <button
                            data-field="stf-save"
                            className="btn btn-primary"
                            onClick={doSave}
                            disabled={!form.name}
                            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } }}
                        >
                            Save
                        </button>
                    </div>
                </Modal>
            )}
        </>
    );
};

export default StaffPage;
