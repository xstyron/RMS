const db = require('../config/db');

// ── Categories ──────────────────────────────────────────
const getCategories = async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM menu_categories WHERE tenant_id = ? ORDER BY name', [req.user.tenant_id]);
        res.json(rows);
    } catch { res.status(500).json({ error: 'Failed to fetch categories' }); }
};

const createCategory = async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    try {
        const [r] = await db.execute('INSERT INTO menu_categories (tenant_id, name) VALUES (?, ?)', [req.user.tenant_id, name]);
        res.status(201).json({ id: r.insertId, tenant_id: req.user.tenant_id, name });
    } catch (e) {
        if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Category already exists' });
        res.status(500).json({ error: 'Failed to create category' });
    }
};

const updateCategory = async (req, res) => {
    const { id } = req.params;
    const { name } = req.body;
    try {
        await db.execute('UPDATE menu_categories SET name = ? WHERE id = ? AND tenant_id = ?', [name, id, req.user.tenant_id]);
        res.json({ message: 'Updated' });
    } catch { res.status(500).json({ error: 'Failed to update category' }); }
};

const deleteCategory = async (req, res) => {
    const { id } = req.params;
    try {
        await db.execute('DELETE FROM menu_categories WHERE id = ? AND tenant_id = ?', [id, req.user.tenant_id]);
        res.json({ message: 'Deleted' });
    } catch { res.status(500).json({ error: 'Failed to delete category' }); }
};

// ── Menu Items ──────────────────────────────────────────
const getMenuItems = async (req, res) => {
    try {
        const [items] = await db.execute(
            `SELECT mi.*, mc.name AS category_name 
             FROM menu_items mi LEFT JOIN menu_categories mc ON mi.category_id = mc.id 
             WHERE mi.tenant_id = ? ORDER BY mc.name, mi.name`,
            [req.user.tenant_id]
        );
        res.json(items);
    } catch { res.status(500).json({ error: 'Failed to fetch menu items' }); }
};

const createMenuItem = async (req, res) => {
    const { category_id, name, description, price, tax_rate } = req.body;
    if (!name || !price) return res.status(400).json({ error: 'Name and price are required' });
    try {
        const [r] = await db.execute(
            'INSERT INTO menu_items (tenant_id, category_id, name, description, price, tax_rate) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.tenant_id, category_id || null, name, description || '', price, tax_rate || 0]
        );
        res.status(201).json({ id: r.insertId, category_id, name, description, price, tax_rate });
    } catch { res.status(500).json({ error: 'Failed to create menu item' }); }
};

const updateMenuItem = async (req, res) => {
    const { id } = req.params;
    const { category_id, name, description, price, tax_rate, is_available } = req.body;
    try {
        await db.execute(
            'UPDATE menu_items SET category_id=?, name=?, description=?, price=?, tax_rate=?, is_available=? WHERE id=? AND tenant_id=?',
            [category_id || null, name, description || '', price, tax_rate || 0, is_available !== undefined ? is_available : 1, id, req.user.tenant_id]
        );
        res.json({ message: 'Updated' });
    } catch { res.status(500).json({ error: 'Failed to update item' }); }
};

const deleteMenuItem = async (req, res) => {
    const { id } = req.params;
    try {
        await db.execute('DELETE FROM menu_items WHERE id = ? AND tenant_id = ?', [id, req.user.tenant_id]);
        res.json({ message: 'Deleted' });
    } catch { res.status(500).json({ error: 'Failed to delete item' }); }
};

module.exports = { getCategories, createCategory, updateCategory, deleteCategory, getMenuItems, createMenuItem, updateMenuItem, deleteMenuItem };
