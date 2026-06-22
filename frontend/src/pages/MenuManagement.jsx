import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Plus, Pencil, Trash2, X } from 'lucide-react';

// ── Helper: focus the next [data-field] inside .modal ──────
const focusNextInModal = (currentField, saveCallback) => {
    const fields = Array.from(document.querySelectorAll('.modal [data-field]'));
    const idx = fields.findIndex(el => el.dataset.field === currentField);
    if (idx === -1) return;
    const next = fields[idx + 1];
    if (next) {
        next.focus();
        if (typeof next.select === 'function') next.select();
    } else {
        saveCallback?.();
    }
};

// ── Returns onKeyDown handler: Enter → next field (or save) ─
const onEnter = (field, save) => (e) => {
    if (e.key === 'Enter') { e.preventDefault(); focusNextInModal(field, save); }
};

// ── Reusable Modal ──────────────────────────────────────────
const Modal = ({ title, onClose, children }) => (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
        <div className="modal">
            <div className="modal-header">
                <h2>{title}</h2>
                <button className="btn-close" onClick={onClose}><X size={18}/></button>
            </div>
            {children}
        </div>
    </div>
);

// ── Category Form ───────────────────────────────────────────
// Field chain: cat-name → cat-save
const CategoryForm = ({ initial, onSave, onClose, error }) => {
    const [name, setName] = useState(initial?.name || '');
    const doSave = () => { if (name) onSave(name); };

    return (
        <>
            <div className="modal-body">
                {error && <div className="alert alert-error">{error}</div>}
                <div className="form-group">
                    <label>Category Name</label>
                    <input
                        data-field="cat-name"
                        className="form-control"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="e.g. Main Course"
                        autoFocus
                        onKeyDown={onEnter('cat-name', doSave)}
                    />
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-3)' }}>⏎ Enter to save</div>
            </div>
            <div className="modal-footer">
                <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
                <button
                    data-field="cat-save"
                    className="btn btn-primary"
                    onClick={doSave}
                    disabled={!name}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } }}
                >
                    Save
                </button>
            </div>
        </>
    );
};

// ── Item Form ───────────────────────────────────────────────
// Field chain: item-name → item-category → item-price → item-tax → item-desc → item-avail → item-save
const ItemForm = ({ initial, categories, onSave, onClose, error }) => {
    const [form, setForm] = useState(
        initial
            ? { ...initial }
            : { name: '', category_id: '', price: '', tax_rate: 5, description: '', is_available: 1 }
    );
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
    const doSave = () => { if (form.name && form.price) onSave(form); };

    return (
        <>
            <div className="modal-body">
                {error && <div className="alert alert-error">{error}</div>}

                {/* Row 1: Name + Category */}
                <div className="form-row">
                    <div className="form-group">
                        <label>Item Name <span style={{ color: 'var(--danger)' }}>*</span></label>
                        <input
                            data-field="item-name"
                            className="form-control"
                            value={form.name}
                            onChange={e => set('name', e.target.value)}
                            placeholder="e.g. Butter Chicken"
                            autoFocus
                            onKeyDown={onEnter('item-name', doSave)}
                        />
                    </div>
                    <div className="form-group">
                        <label>Category</label>
                        <select
                            data-field="item-category"
                            className="form-control"
                            value={form.category_id}
                            onChange={e => set('category_id', e.target.value)}
                            onKeyDown={onEnter('item-category', doSave)}
                        >
                            <option value="">— Select —</option>
                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                </div>

                {/* Row 2: Price + GST */}
                <div className="form-row">
                    <div className="form-group">
                        <label>Price (₹) <span style={{ color: 'var(--danger)' }}>*</span></label>
                        <input
                            data-field="item-price"
                            className="form-control"
                            type="number"
                            min="0"
                            step="0.01"
                            value={form.price}
                            onChange={e => set('price', e.target.value)}
                            placeholder="0.00"
                            onKeyDown={onEnter('item-price', doSave)}
                        />
                    </div>
                    <div className="form-group">
                        <label>GST Rate (%)</label>
                        <select
                            data-field="item-tax"
                            className="form-control"
                            value={form.tax_rate}
                            onChange={e => set('tax_rate', e.target.value)}
                            onKeyDown={onEnter('item-tax', doSave)}
                        >
                            {[0, 5, 12, 18, 28].map(r => <option key={r} value={r}>{r}%</option>)}
                        </select>
                    </div>
                </div>

                {/* Description */}
                <div className="form-group">
                    <label>Description</label>
                    <input
                        data-field="item-desc"
                        className="form-control"
                        value={form.description}
                        onChange={e => set('description', e.target.value)}
                        placeholder="Optional description"
                        onKeyDown={onEnter('item-desc', doSave)}
                    />
                </div>

                {/* Availability */}
                <div className="form-group">
                    <label>Availability</label>
                    <select
                        data-field="item-avail"
                        className="form-control"
                        value={form.is_available}
                        onChange={e => set('is_available', Number(e.target.value))}
                        onKeyDown={onEnter('item-avail', doSave)}
                    >
                        <option value={1}>Available</option>
                        <option value={0}>Unavailable</option>
                    </select>
                </div>

                <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>
                    ⏎ Enter moves to next field · Enter on last field saves
                </div>
            </div>

            <div className="modal-footer">
                <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
                <button
                    data-field="item-save"
                    className="btn btn-primary"
                    onClick={doSave}
                    disabled={!form.name || !form.price}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } }}
                >
                    Save Item
                </button>
            </div>
        </>
    );
};

// ── Main Menu Page ───────────────────────────────────────────
const MenuManagement = () => {
    const [categories, setCategories] = useState([]);
    const [items, setItems] = useState([]);
    const [activeTab, setActiveTab] = useState('items');
    const [modal, setModal] = useState(null);
    const [editTarget, setEditTarget] = useState(null);
    const [formError, setFormError] = useState('');
    const [search, setSearch] = useState('');
    const [filterCat, setFilterCat] = useState('');

    const load = async () => {
        const [c, i] = await Promise.all([api.get('/menu/categories'), api.get('/menu/items')]);
        setCategories(c.data); setItems(i.data);
    };
    useEffect(() => { load(); }, []);

    const openModal = (type, target = null) => { setEditTarget(target); setFormError(''); setModal(type); };
    const closeModal = () => { setModal(null); setEditTarget(null); };

    // Category CRUD
    const saveCat = async (name) => {
        setFormError('');
        try {
            if (editTarget) { await api.put(`/menu/categories/${editTarget.id}`, { name }); }
            else { await api.post('/menu/categories', { name }); }
            await load(); closeModal();
        } catch (e) { setFormError(e.response?.data?.error || 'Error'); }
    };
    const deleteCat = async (id) => {
        if (!confirm('Delete this category? Items under it will become uncategorized.')) return;
        try { await api.delete(`/menu/categories/${id}`); load(); } catch { alert('Failed to delete'); }
    };

    // Item CRUD
    const saveItem = async (form) => {
        setFormError('');
        try {
            if (editTarget) { await api.put(`/menu/items/${editTarget.id}`, form); }
            else { await api.post('/menu/items', form); }
            await load(); closeModal();
        } catch (e) { setFormError(e.response?.data?.error || 'Error'); }
    };
    const deleteItem = async (id) => {
        if (!confirm('Delete this item?')) return;
        try { await api.delete(`/menu/items/${id}`); load(); } catch { alert('Failed to delete'); }
    };

    const filteredItems = items.filter(i =>
        (filterCat ? i.category_id == filterCat : true) &&
        (search ? i.name.toLowerCase().includes(search.toLowerCase()) : true)
    );

    return (
        <>
            <div className="page-header">
                <h1>Menu Management</h1>
                <button className="btn btn-primary" onClick={() => openModal(activeTab === 'items' ? 'item' : 'category')}>
                    <Plus size={15}/> Add {activeTab === 'items' ? 'Item' : 'Category'}
                </button>
            </div>
            <div className="page-body">
                <div className="tab-bar" style={{ marginBottom: 16, display: 'inline-flex' }}>
                    <button className={`tab-btn ${activeTab === 'items' ? 'active' : ''}`} onClick={() => setActiveTab('items')}>Menu Items ({items.length})</button>
                    <button className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`} onClick={() => setActiveTab('categories')}>Categories ({categories.length})</button>
                </div>

                {activeTab === 'items' && (
                    <>
                        <div className="flex-between mb-16" style={{ gap: 8 }}>
                            <input className="form-control" placeholder="Search items…" value={search} onChange={e => setSearch(e.target.value)} style={{ maxWidth: 280 }} />
                            <select className="form-control" value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ maxWidth: 200 }}>
                                <option value="">All Categories</option>
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                        <div className="card card-table">
                            <table className="data-table">
                                <thead><tr><th>Item</th><th>Category</th><th>Price</th><th>GST</th><th>Status</th><th>Actions</th></tr></thead>
                                <tbody>
                                    {filteredItems.map(item => (
                                        <tr key={item.id}>
                                            <td><strong>{item.name}</strong><div style={{ fontSize: 12, color: 'var(--text-3)' }}>{item.description}</div></td>
                                            <td><span className="badge badge-gray">{item.category_name || 'Uncategorized'}</span></td>
                                            <td><strong>₹{parseFloat(item.price).toFixed(2)}</strong></td>
                                            <td>{item.tax_rate}%</td>
                                            <td>{item.is_available ? <span className="badge badge-green">Available</span> : <span className="badge badge-red">Unavailable</span>}</td>
                                            <td><div className="table-actions">
                                                <button className="btn btn-sm btn-ghost" onClick={() => openModal('item', item)}><Pencil size={13}/></button>
                                                <button className="btn btn-sm btn-danger" onClick={() => deleteItem(item.id)}><Trash2 size={13}/></button>
                                            </div></td>
                                        </tr>
                                    ))}
                                    {filteredItems.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32 }} className="text-muted">No items found</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}

                {activeTab === 'categories' && (
                    <div className="card card-table">
                        <table className="data-table">
                            <thead><tr><th>Category</th><th>Items</th><th>Actions</th></tr></thead>
                            <tbody>
                                {categories.map(cat => (
                                    <tr key={cat.id}>
                                        <td><strong>{cat.name}</strong></td>
                                        <td>{items.filter(i => i.category_id === cat.id).length}</td>
                                        <td><div className="table-actions">
                                            <button className="btn btn-sm btn-ghost" onClick={() => openModal('category', cat)}><Pencil size={13}/></button>
                                            <button className="btn btn-sm btn-danger" onClick={() => deleteCat(cat.id)}><Trash2 size={13}/></button>
                                        </div></td>
                                    </tr>
                                ))}
                                {categories.length === 0 && <tr><td colSpan={3} style={{ textAlign: 'center', padding: 32 }} className="text-muted">No categories yet</td></tr>}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {modal === 'category' && (
                <Modal title={editTarget ? 'Edit Category' : 'Add Category'} onClose={closeModal}>
                    <CategoryForm initial={editTarget} onSave={saveCat} onClose={closeModal} error={formError} />
                </Modal>
            )}
            {modal === 'item' && (
                <Modal title={editTarget ? 'Edit Item' : 'Add Menu Item'} onClose={closeModal}>
                    <ItemForm initial={editTarget} categories={categories} onSave={saveItem} onClose={closeModal} error={formError} />
                </Modal>
            )}
        </>
    );
};

export default MenuManagement;
