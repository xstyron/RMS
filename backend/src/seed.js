const db = require('./config/db');
const bcrypt = require('bcryptjs');

const clearDatabase = async () => {
    console.log('Clearing database...');
    const connection = await db.getConnection();
    try {
        await connection.query('SET FOREIGN_KEY_CHECKS = 0');
        const tables = ['payments', 'order_items', 'orders', 'menu_items', 'menu_categories', 'waiters', 'tables', 'users', 'tenants'];
        for (const table of tables) {
            await connection.query(`TRUNCATE TABLE \`${table}\``);
        }
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');
        console.log('Database cleared.');
    } finally {
        connection.release();
    }
};

const hashPassword = async (password) => {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
};

const seed = async () => {
    try {
        await clearDatabase();
        
        console.log('Seeding Sample Tenants...');
        // 1. Tenants
        const [t1] = await db.execute('INSERT INTO tenants (name, address, contact_phone) VALUES (?, ?, ?)', ['Spice Garden', '123 Spice Lane, Food City', '9876543210']);
        const [t2] = await db.execute('INSERT INTO tenants (name, address, contact_phone) VALUES (?, ?, ?)', ['Urban Tadka', '456 Urban Road, Metro City', '9876543211']);
        
        const tenantInfo = [
            { id: t1.insertId, domain: 'spicegarden.com' },
            { id: t2.insertId, domain: 'urbantadka.com' }
        ];

        console.log('Seeding Super Admin...');
        const superHash = await hashPassword('Super@123');
        await db.execute('INSERT INTO users (tenant_id, username, password_hash, role) VALUES (?, ?, ?, "superadmin")', [null, 'superadmin@restropos.com', superHash]);

        console.log('Seeding Uses, Tables, Waiters, Menu and Orders...');
        
        for (const tenant of tenantInfo) {
            const tId = tenant.id;
            
            // 2. Users
            const adminHash = await hashPassword('Admin@123');
            const staffHash = await hashPassword('Staff@123');
            await db.execute('INSERT INTO users (tenant_id, username, password_hash, role) VALUES (?, ?, ?, "admin")', [tId, `admin@${tenant.domain}`, adminHash]);
            const [staff] = await db.execute('INSERT INTO users (tenant_id, username, password_hash, role) VALUES (?, ?, ?, "staff")', [tId, `staff@${tenant.domain}`, staffHash]);
            const staffId = staff.insertId;

            // 3. Tables (1-10)
            const tableIds = [];
            for (let i = 1; i <= 10; i++) {
                const status = (i % 3 === 0) ? 'occupied' : 'empty'; // Mix of statuses
                const [tab] = await db.execute('INSERT INTO tables (tenant_id, table_number, capacity, status) VALUES (?, ?, ?, ?)', [tId, `Table ${i}`, 4, status]);
                tableIds.push(tab.insertId);
            }

            // 4. Waiters (3 per tenant)
            const waiterIds = [];
            for (let i = 1; i <= 3; i++) {
                const [w] = await db.execute('INSERT INTO waiters (tenant_id, name) VALUES (?, ?)', [tId, `Waiter ${i}`]);
                waiterIds.push(w.insertId);
            }

            // 5. Menu Categories
            const categories = ['Starters', 'Main Course', 'Beverages', 'Desserts'];
            const catIds = {};
            for (const cat of categories) {
                const [res] = await db.execute('INSERT INTO menu_categories (tenant_id, name) VALUES (?, ?)', [tId, cat]);
                catIds[cat] = res.insertId;
            }

            // 6. Menu Items (5 per category)
            const menuLibrary = {
                'Starters': [
                    { name: 'Paneer Tikka', price: 250, tax: 5 },
                    { name: 'Chicken 65', price: 300, tax: 5 },
                    { name: 'Spring Rolls', price: 180, tax: 5 },
                    { name: 'Crispy Corn', price: 150, tax: 5 },
                    { name: 'Veg Manchurian', price: 200, tax: 5 }
                ],
                'Main Course': [
                    { name: 'Butter Chicken', price: 450, tax: 5 },
                    { name: 'Dal Makhani', price: 280, tax: 5 },
                    { name: 'Mutton Rogan Josh', price: 550, tax: 5 },
                    { name: 'Paneer Butter Masala', price: 320, tax: 5 },
                    { name: 'Garlic Naan', price: 60, tax: 5 }
                ],
                'Beverages': [
                    { name: 'Fresh Lime Soda', price: 90, tax: 18 },
                    { name: 'Cold Coffee', price: 150, tax: 18 },
                    { name: 'Mango Lassi', price: 120, tax: 5 },
                    { name: 'Diet Coke', price: 60, tax: 18 },
                    { name: 'Water Bottle', price: 30, tax: 0 }
                ],
                'Desserts': [
                    { name: 'Gulab Jamun', price: 100, tax: 5 },
                    { name: 'Rasmalai', price: 150, tax: 5 },
                    { name: 'Ice Cream Sundae', price: 200, tax: 18 },
                    { name: 'Brownie Sizzler', price: 250, tax: 18 },
                    { name: 'Fruit Salad', price: 120, tax: 5 }
                ]
            };

            const itemIds = [];
            for (const [catName, items] of Object.entries(menuLibrary)) {
                for (const item of items) {
                    const [m] = await db.execute(
                        'INSERT INTO menu_items (tenant_id, category_id, name, price, tax_rate) VALUES (?, ?, ?, ?, ?)',
                        [tId, catIds[catName], item.name, item.price, item.tax]
                    );
                    itemIds.push({ id: m.insertId, price: item.price, tax: item.tax });
                }
            }

            // 7. Orders (Dine-in, Takeaway, Home Delivery)
            const orderTypes = ['dine_in', 'takeaway', 'delivery'];
            
            for (let i = 0; i < 3; i++) {
                const oType = orderTypes[i];
                const wId = oType === 'dine_in' ? waiterIds[0] : null;
                const tblId = oType === 'dine_in' ? tableIds[i] : null;
                
                // Pick 3 random items
                const selectedItems = [itemIds[0], itemIds[7], itemIds[12]];
                
                let subtotal = 0;
                let taxTotal = 0;

                selectedItems.forEach(si => {
                    subtotal += si.price;
                    taxTotal += si.price * (si.tax / 100);
                });

                const grandTotal = subtotal + taxTotal;

                const [o] = await db.execute(
                    `INSERT INTO orders (tenant_id, table_id, waiter_id, user_id, order_type, status, subtotal, total_tax, service_charge, grand_total) 
                     VALUES (?, ?, ?, ?, ?, "paid", ?, ?, 0, ?)`,
                    [tId, tblId, wId, staffId, oType, subtotal, taxTotal, grandTotal]
                );
                
                const orderId = o.insertId;

                for (const si of selectedItems) {
                    await db.execute(
                        `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, tax_amount, total_price, kot_status)
                         VALUES (?, ?, 1, ?, ?, ?, "completed")`,
                        [orderId, si.id, si.price, si.price * (si.tax/100), si.price + (si.price * (si.tax/100))]
                    );
                }

                await db.execute(
                    `INSERT INTO payments (order_id, tenant_id, amount, payment_method) VALUES (?, ?, ?, "cash")`,
                    [orderId, tId, grandTotal]
                );
            }
        }
        
        console.log('✅ Seeding Completed Successfully! You can now login.');
        process.exit(0);

    } catch (err) {
        console.error('❌ Seeding Failed:', err);
        process.exit(1);
    }
};

seed();
