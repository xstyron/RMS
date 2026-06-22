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

const TablePage = () => {
    const [tables, setTables] = useState([]);
    const [modal, setModal] = useState(false);
    const [edit, setEdit] = useState(null);
    const [form, setForm] = useState({ table_number: '', capacity: 4, status: 'empty' });
    const [err, setErr] = useState('');

    const load = async () => { const { data } = await api.get('/tables'); setTables(data); };
    useEffect(() => { load(); }, []);

    const openModal = (row = null) => { setErr(''); setEdit(row); setForm(row ? { ...row } : { table_number: '', capacity: 4, status: 'empty' }); setModal(true); };
    const closeModal = () => { setModal(false); setEdit(null); };

    const doSave = async () => {
        setErr('');
        try {
            if (edit) await api.put(`/tables/${edit.id}`, form);
            else await api.post('/tables', form);
            load(); closeModal();
        } catch (e) { setErr(e.response?.data?.error || 'Error'); }
    };

    const remove = async (id) => {
        if (!confirm('Delete this table?')) return;
        try { await api.delete(`/tables/${id}`); load(); } catch { alert('Failed'); }
    };

    const statusBadge = (s) => s === 'empty'
        ? <span className="badge badge-green">Empty</span>
        : <span className="badge badge-orange">Occupied</span>;

    return (
        <>
            <div className="page-header"><h1>Table Management</h1><button className="btn btn-primary" onClick={() => openModal()}><Plus size={15}/> Add Table</button></div>
            <div className="page-body">
                <div className="card card-table">
                    <table className="data-table">
                        <thead><tr><th>Table No.</th><th>Capacity</th><th>Status</th><th>Actions</th></tr></thead>
                        <tbody>
                            {tables.map(t => (
                                <tr key={t.id}>
                                    <td><strong>{t.table_number}</strong></td>
                                    <td>{t.capacity} seats</td>
                                    <td>{statusBadge(t.status)}</td>
                                    <td><div className="table-actions">
                                        <button className="btn btn-sm btn-ghost" onClick={() => openModal(t)}><Pencil size={13}/></button>
                                        <button className="btn btn-sm btn-danger" onClick={() => remove(t.id)}><Trash2 size={13}/></button>
                                    </div></td>
                                </tr>
                            ))}
                            {tables.length === 0 && <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32 }} className="text-muted">No tables yet</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>

            {modal && (
                <Modal title={edit ? 'Edit Table' : 'Add Table'} onClose={closeModal}>
                    <div className="modal-body">
                        {err && <div className="alert alert-error">{err}</div>}
                        <div className="form-row">
                            <div className="form-group">
                                <label>Table Number <span style={{ color: 'var(--danger)' }}>*</span></label>
                                <input
                                    data-field="tbl-num"
                                    className="form-control"
                                    value={form.table_number}
                                    onChange={e => setForm({ ...form, table_number: e.target.value })}
                                    placeholder="e.g. T1, A3"
                                    autoFocus
                                    onKeyDown={onEnter('tbl-num', doSave)}
                                />
                            </div>
                            <div className="form-group">
                                <label>Capacity</label>
                                <input
                                    data-field="tbl-cap"
                                    className="form-control"
                                    type="number"
                                    min={1}
                                    value={form.capacity}
                                    onChange={e => setForm({ ...form, capacity: e.target.value })}
                                    onKeyDown={onEnter('tbl-cap', doSave)}
                                />
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Status</label>
                            <select
                                data-field="tbl-status"
                                className="form-control"
                                value={form.status}
                                onChange={e => setForm({ ...form, status: e.target.value })}
                                onKeyDown={onEnter('tbl-status', doSave)}
                            >
                                <option value="empty">Empty</option>
                                <option value="occupied">Occupied</option>
                            </select>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>⏎ Enter moves to next field · Enter on last field saves</div>
                    </div>
                    <div className="modal-footer">
                        <button className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                        <button
                            data-field="tbl-save"
                            className="btn btn-primary"
                            onClick={doSave}
                            disabled={!form.table_number}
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

export default TablePage;
