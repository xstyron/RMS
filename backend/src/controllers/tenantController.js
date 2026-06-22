const db = require('../config/db');
const bcrypt = require('bcryptjs');

const getTenants = async (req, res) => {
    try {
        const [tenants] = await db.execute(`
            SELECT
                t.id, t.name, t.address, t.contact_phone, t.created_at,
                u.id        AS admin_user_id,
                u.username  AS admin_username
            FROM tenants t
            LEFT JOIN users u ON u.tenant_id = t.id AND u.role = 'admin'
        `);
        res.json(tenants);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch tenants' });
    }
};

const createTenant = async (req, res) => {
    const { name, address, contact_phone, admin_email, admin_password } = req.body;
    
    if (!name || !admin_email || !admin_password) {
        return res.status(400).json({ error: 'Name, admin email, and password are required' });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Create Tenant
        const [tenantResult] = await connection.execute(
            'INSERT INTO tenants (name, address, contact_phone) VALUES (?, ?, ?)',
            [name, address || null, contact_phone || null]
        );
        const tenantId = tenantResult.insertId;

        // 2. Create Admin User
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(admin_password, salt);

        await connection.execute(
            'INSERT INTO users (tenant_id, username, password_hash, role) VALUES (?, ?, ?, "admin")',
            [tenantId, admin_email, hash]
        );

        await connection.commit();
        res.status(201).json({ message: 'Tenant created successfully', id: tenantId });
    } catch (err) {
        await connection.rollback();
        console.error(err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Email already exists' });
        }
        res.status(500).json({ error: 'Failed to create tenant' });
    } finally {
        connection.release();
    }
};

const resetAdminPassword = async (req, res) => {
    // Only superadmin can reach this route (enforced by authorizeRole in tenantRoutes)
    const { tenantId } = req.params;
    const { new_password } = req.body;

    if (!new_password || new_password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    try {
        // Fetch the admin user for this tenant
        const [users] = await db.execute(
            'SELECT id, role FROM users WHERE tenant_id = ? AND role = "admin" LIMIT 1',
            [tenantId]
        );

        if (users.length === 0) {
            return res.status(404).json({ error: 'No admin user found for this restaurant' });
        }

        const adminUser = users[0];

        // Guard: only reset users with role = 'admin' (never superadmin)
        if (adminUser.role !== 'admin') {
            return res.status(403).json({ error: 'Cannot reset password for this user type' });
        }

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(new_password, salt);

        await db.execute(
            'UPDATE users SET password_hash = ? WHERE id = ?',
            [hash, adminUser.id]
        );

        res.json({ message: 'Password reset successfully' });
    } catch (err) {
        console.error('resetAdminPassword error:', err);
        res.status(500).json({ error: 'Failed to reset password' });
    }
};

module.exports = { getTenants, createTenant, resetAdminPassword };
