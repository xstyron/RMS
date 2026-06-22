const db = require('../config/db');

const getTables = async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT t.*, w.name AS assigned_waiter 
             FROM tables t LEFT JOIN waiters w ON t.id = w.id 
             WHERE t.tenant_id = ? ORDER BY t.table_number`,
            [req.user.tenant_id]
        );
        res.json(rows);
    } catch { res.status(500).json({ error: 'Failed to fetch tables' }); }
};

const createTable = async (req, res) => {
    const { table_number, capacity } = req.body;
    if (!table_number) return res.status(400).json({ error: 'Table number required' });
    try {
        const [r] = await db.execute('INSERT INTO tables (tenant_id, table_number, capacity) VALUES (?, ?, ?)', [req.user.tenant_id, table_number, capacity || 4]);
        res.status(201).json({ id: r.insertId, table_number, capacity: capacity || 4, status: 'empty' });
    } catch (e) {
        if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Table number already exists' });
        res.status(500).json({ error: 'Failed to create table' });
    }
};

const updateTable = async (req, res) => {
    const { id } = req.params;
    const { table_number, capacity, status } = req.body;
    try {
        await db.execute('UPDATE tables SET table_number=?, capacity=?, status=? WHERE id=? AND tenant_id=?', [table_number, capacity, status, id, req.user.tenant_id]);
        res.json({ message: 'Updated' });
    } catch { res.status(500).json({ error: 'Failed to update table' }); }
};

const deleteTable = async (req, res) => {
    const { id } = req.params;
    try {
        await db.execute('DELETE FROM tables WHERE id=? AND tenant_id=?', [id, req.user.tenant_id]);
        res.json({ message: 'Deleted' });
    } catch { res.status(500).json({ error: 'Failed to delete table' }); }
};

module.exports = { getTables, createTable, updateTable, deleteTable };
