const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const login = async (req, res) => {
    const { username, password } = req.body;
    try {
        const [users] = await db.execute('SELECT * FROM users WHERE username = ? AND status = "active"', [username]);
        if (users.length === 0) return res.status(401).json({ error: 'Invalid username or password' });

        const user = users[0];
        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) return res.status(401).json({ error: 'Invalid username or password' });

        // Fetch tenant name FIRST so it can be embedded in the JWT token
        let tenantName = 'System';
        if (user.tenant_id) {
            const [tenants] = await db.execute('SELECT name FROM tenants WHERE id = ?', [user.tenant_id]);
            tenantName = tenants.length > 0 ? tenants[0].name : 'Unknown';
        }

        // Include tenant_name in token payload — ensures /auth/me always returns it
        // even if the DB query inside getMe fails (graceful fallback)
        const token = jwt.sign(
            { id: user.id, tenant_id: user.tenant_id, role: user.role, username: user.username, tenant_name: tenantName },
            process.env.JWT_SECRET,
            { expiresIn: '12h' }
        );

        res.json({ token, user: { id: user.id, username: user.username, role: user.role, tenant_id: user.tenant_id, tenant_name: tenantName } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    }
};


const getMe = async (req, res) => {
    try {
        // req.user comes from JWT (has id, tenant_id, role, username, tenant_name)
        // Re-fetch tenant_name from DB to ensure it's always up-to-date
        // (handles cases where restaurant was renamed after token was issued)
        let tenantName = req.user.tenant_name || 'System';
        if (req.user.tenant_id) {
            const [tenants] = await db.execute('SELECT name FROM tenants WHERE id = ?', [req.user.tenant_id]);
            if (tenants.length > 0) tenantName = tenants[0].name;
        }
        res.json({
            user: {
                id: req.user.id,
                username: req.user.username,
                role: req.user.role,
                tenant_id: req.user.tenant_id,
                tenant_name: tenantName,  // Always fresh from DB
            }
        });
    } catch (err) {
        console.error('getMe error:', err);
        // Fallback: return what we have from the token
        res.json({ user: req.user });
    }
};

// Seed script to create a dummy tenant and admin if db is empty
const seedDatabase = async (req, res) => {
    try {
        const [tenants] = await db.execute('SELECT * FROM tenants LIMIT 1');
        if (tenants.length > 0) return res.json({ message: 'Database already seeded' });

        const [tenantResult] = await db.execute('INSERT INTO tenants (name, address, contact_phone) VALUES (?, ?, ?)', ['Restro POS Demo', '123 Cloud Street', '1234567890']);
        const tenantId = tenantResult.insertId;

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash('admin123', salt);

        await db.execute('INSERT INTO users (tenant_id, username, password_hash, role) VALUES (?, ?, ?, ?)', [tenantId, 'admin', hash, 'admin']);

        // Insert some dummy tables and categories
        await db.execute('INSERT INTO tables (tenant_id, table_number, capacity) VALUES (?, ?, ?), (?, ?, ?)', [tenantId, 'T1', 4, tenantId, 'T2', 2]);
        await db.execute('INSERT INTO waiters (tenant_id, name) VALUES (?, ?)', [tenantId, 'John Doe']);
        
        const [cat1] = await db.execute('INSERT INTO menu_categories (tenant_id, name) VALUES (?, ?)', [tenantId, 'Main Course']);
        await db.execute('INSERT INTO menu_items (tenant_id, category_id, name, price, tax_rate) VALUES (?, ?, ?, ?, ?)', [tenantId, cat1.insertId, 'Burger', 150.00, 5.00]);

        res.json({ message: 'Database seeded successfully with tenant_id: ' + tenantId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to seed database' });
    }
};

module.exports = { login, getMe, seedDatabase };
