const db = require('../config/db');

const getWaiters = async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM waiters WHERE tenant_id=? ORDER BY name', [req.user.tenant_id]);
        res.json(rows);
    } catch { res.status(500).json({ error: 'Failed to fetch waiters' }); }
};

const createWaiter = async (req, res) => {
    const { name, phone } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    try {
        const [r] = await db.execute('INSERT INTO waiters (tenant_id, name, phone) VALUES (?, ?, ?)', [req.user.tenant_id, name, phone || '']);
        res.status(201).json({ id: r.insertId, name, phone, status: 'active' });
    } catch { res.status(500).json({ error: 'Failed to create waiter' }); }
};

const updateWaiter = async (req, res) => {
    const { id } = req.params;
    const { name, phone, status } = req.body;
    try {
        await db.execute('UPDATE waiters SET name=?, phone=?, status=? WHERE id=? AND tenant_id=?', [name, phone || '', status || 'active', id, req.user.tenant_id]);
        res.json({ message: 'Updated' });
    } catch { res.status(500).json({ error: 'Failed to update waiter' }); }
};

const deleteWaiter = async (req, res) => {
    const { id } = req.params;
    try {
        await db.execute('DELETE FROM waiters WHERE id=? AND tenant_id=?', [id, req.user.tenant_id]);
        res.json({ message: 'Deleted' });
    } catch { res.status(500).json({ error: 'Failed to delete waiter' }); }
};

module.exports = { getWaiters, createWaiter, updateWaiter, deleteWaiter };
