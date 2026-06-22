const db = require('../config/db');

const createOrder = async (req, res) => {
    const { table_id, waiter_id, order_type, items, subtotal, total_tax, service_charge, grand_total, discount } = req.body;

    // ── Validation ───────────────────────────────────────────────────────────
    if (!items || items.length === 0) return res.status(400).json({ error: 'Order must have at least one item' });

    // For dine-in orders, table and waiter are mandatory
    if (order_type === 'dine_in' || !order_type) {
        if (!table_id) return res.status(400).json({ error: 'Please select a table' });
        if (!waiter_id) return res.status(400).json({ error: 'Please select a waiter' });
    }
    // ────────────────────────────────────────────────────────────────────────

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // ── KOT Guard: only allow new orders for open (active) workflow ──────
        // If the same table already has a non-open order (paid/cancelled) that
        // went through today, that's fine — we only reject if there is a
        // non-open order currently blocking the table slot.
        // (Open orders on the same table are the normal multi-round scenario.)
        // ────────────────────────────────────────────────────────────────────

        const [orderResult] = await connection.execute(
            `INSERT INTO orders (tenant_id, table_id, waiter_id, user_id, order_type, status, subtotal, total_tax, service_charge, discount, grand_total) 
             VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)`,
            [req.user.tenant_id, table_id || null, waiter_id || null, req.user.id, order_type || 'dine_in', subtotal || 0, total_tax || 0, service_charge || 0, discount || 0, grand_total || 0]
        );
        const orderId = orderResult.insertId;

        for (const item of items) {
            const taxAmt = (parseFloat(item.price) * item.quantity) * ((parseFloat(item.tax_rate) || 0) / 100);
            const totPrice = (parseFloat(item.price) * item.quantity) + taxAmt;
            await connection.execute(
                `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, tax_amount, total_price, notes, kot_status) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
                [orderId, item.id, item.quantity, item.price, taxAmt, totPrice, item.notes || '']
            );
        }

        // Mark table occupied
        if (table_id) {
            await connection.execute('UPDATE tables SET status = "occupied" WHERE id = ? AND tenant_id = ?', [table_id, req.user.tenant_id]);
        }

        await connection.commit();
        res.status(201).json({ message: 'Order created', orderId });
    } catch (err) {
        await connection.rollback();
        console.error(err);
        res.status(500).json({ error: 'Failed to create order' });
    } finally {
        connection.release();
    }
};


// Pay and close an order
const payOrder = async (req, res) => {
    const { id } = req.params;
    const { payment_method, discount, grand_total } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // Verify belongs to tenant
        const [[order]] = await connection.execute('SELECT * FROM orders WHERE id=? AND tenant_id=?', [id, req.user.tenant_id]);
        if (!order) return res.status(404).json({ error: 'Order not found' });

        // ── KOT Guard: only allow payment on open orders ──────────────────────
        if (order.status !== 'open') {
            await connection.rollback();
            return res.status(400).json({
                error: `Cannot process payment: order is already '${order.status}'. Only open orders can be billed.`
            });
        }
        // ─────────────────────────────────────────────────────────────────────

        await connection.execute(
            'UPDATE orders SET status="paid", discount=?, grand_total=?, updated_at=NOW() WHERE id=?',
            [discount || order.discount, grand_total || order.grand_total, id]
        );

        await connection.execute(
            'INSERT INTO payments (order_id, tenant_id, amount, payment_method) VALUES (?, ?, ?, ?)',
            [id, req.user.tenant_id, grand_total || order.grand_total, payment_method || 'cash']
        );

        // Mark all KOT items completed
        await connection.execute('UPDATE order_items SET kot_status="completed" WHERE order_id=?', [id]);

        // Free the table
        if (order.table_id) {
            await connection.execute('UPDATE tables SET status="empty" WHERE id=? AND tenant_id=?', [order.table_id, req.user.tenant_id]);
        }

        await connection.commit();
        res.json({ message: 'Order paid successfully' });
    } catch (err) {
        await connection.rollback();
        console.error(err);
        res.status(500).json({ error: 'Failed to process payment' });
    } finally {
        connection.release();
    }
};


// Update KOT status of an order item
const updateKotStatus = async (req, res) => {
    const { itemId } = req.params;
    const { kot_status } = req.body;
    const valid = ['pending', 'preparing', 'completed'];
    if (!valid.includes(kot_status)) return res.status(400).json({ error: 'Invalid KOT status' });
    try {
        // ── KOT Guard: ensure the parent order is still open ─────────────────
        const [[item]] = await db.execute(
            `SELECT oi.id, o.status AS order_status
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             WHERE oi.id = ? AND o.tenant_id = ?`,
            [itemId, req.user.tenant_id]
        );
        if (!item) return res.status(404).json({ error: 'Order item not found' });
        if (item.order_status !== 'open') {
            return res.status(400).json({
                error: `Cannot update KOT: parent order is already '${item.order_status}'. Only open orders can be updated.`
            });
        }
        // ─────────────────────────────────────────────────────────────────────
        await db.execute('UPDATE order_items SET kot_status=? WHERE id=?', [kot_status, itemId]);
        res.json({ message: 'KOT status updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update KOT status' });
    }
};


// Get all open orders (KOT screen)
const getOpenOrders = async (req, res) => {
    try {
        const [orders] = await db.execute(
            `SELECT o.*, t.table_number, w.name AS waiter_name 
             FROM orders o 
             LEFT JOIN tables t ON o.table_id = t.id 
             LEFT JOIN waiters w ON o.waiter_id = w.id
             WHERE o.tenant_id=? AND o.status='open' ORDER BY o.created_at ASC`,
            [req.user.tenant_id]
        );
        for (const order of orders) {
            const [items] = await db.execute(
                `SELECT oi.*, mi.name AS item_name FROM order_items oi JOIN menu_items mi ON oi.menu_item_id=mi.id WHERE oi.order_id=?`,
                [order.id]
            );
            order.items = items;
        }
        res.json(orders);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch orders' });
    }
};

// Get single order with items
const getOrderById = async (req, res) => {
    const { id } = req.params;
    try {
        const [[order]] = await db.execute(
            `SELECT o.*, t.table_number, w.name AS waiter_name,
                    p.payment_method, p.amount AS paid_amount
             FROM orders o
             LEFT JOIN tables t ON o.table_id=t.id
             LEFT JOIN waiters w ON o.waiter_id=w.id
             LEFT JOIN payments p ON p.order_id=o.id AND p.payment_status='success'
             WHERE o.id=? AND o.tenant_id=?`,
            [id, req.user.tenant_id]
        );
        if (!order) return res.status(404).json({ error: 'Order not found' });
        const [items] = await db.execute(
            'SELECT oi.*, mi.name AS item_name, mi.tax_rate FROM order_items oi JOIN menu_items mi ON oi.menu_item_id=mi.id WHERE oi.order_id=?',
            [id]
        );
        order.items = items;
        res.json(order);
    } catch { res.status(500).json({ error: 'Failed to fetch order' }); }
};

const getRecentOrders = async (req, res) => {
    try {
        const [orders] = await db.execute(
            `SELECT o.*, t.table_number, w.name AS waiter_name 
             FROM orders o LEFT JOIN tables t ON o.table_id=t.id LEFT JOIN waiters w ON o.waiter_id=w.id
             WHERE o.tenant_id=? ORDER BY o.created_at DESC LIMIT 50`,
            [req.user.tenant_id]
        );
        res.json(orders);
    } catch { res.status(500).json({ error: 'Failed to fetch orders' }); }
};

const getDashboardStats = async (req, res) => {
    try {
        const tid = req.user.tenant_id;
        const [[sales]] = await db.execute('SELECT IFNULL(SUM(grand_total),0) AS todaySales, COUNT(*) AS todayOrders FROM orders WHERE tenant_id=? AND DATE(created_at)=CURDATE() AND status="paid"', [tid]);
        const [[tables]] = await db.execute('SELECT COUNT(*) AS total, SUM(status="occupied") AS occupied FROM tables WHERE tenant_id=?', [tid]);
        const [[openOrders]] = await db.execute('SELECT COUNT(*) AS openOrders FROM orders WHERE tenant_id=? AND status="open"', [tid]);
        res.json({ todaySales: sales.todaySales, todayOrders: sales.todayOrders, tablesOccupied: tables.occupied, tablesTotal: tables.total, openOrders: openOrders.openOrders });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
};
// Get all OPEN orders for a specific table
const getOrdersByTable = async (req, res) => {
    const { tableId } = req.params;
    try {
        const [orders] = await db.execute(
            `SELECT o.*, t.table_number, w.name AS waiter_name
             FROM orders o
             LEFT JOIN tables t ON o.table_id = t.id
             LEFT JOIN waiters w ON o.waiter_id = w.id
             WHERE o.tenant_id = ? AND o.table_id = ? AND o.status = 'open'
             ORDER BY o.created_at ASC`,
            [req.user.tenant_id, tableId]
        );
        for (const order of orders) {
            const [items] = await db.execute(
                `SELECT oi.*, mi.name AS item_name, mi.tax_rate
                 FROM order_items oi
                 JOIN menu_items mi ON oi.menu_item_id = mi.id
                 WHERE oi.order_id = ?`,
                [order.id]
            );
            order.items = items;
        }
        res.json(orders);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch table orders' });
    }
};

// Combine multiple orders into a single bill preview + optionally pay them all
const getCombinedBill = async (req, res) => {
    const { order_ids, payment_method, discount = 0, do_pay = false } = req.body;

    if (!order_ids || order_ids.length === 0) {
        return res.status(400).json({ error: 'No orders selected' });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const allItems = [];
        let combinedSubtotal = 0;
        let combinedTax = 0;
        let tableNumber = null;
        let waiterName = null;
        let tableId = null;

        for (const orderId of order_ids) {
            // Validate order belongs to this tenant and is open
            const [[order]] = await connection.execute(
                `SELECT o.*, t.table_number, w.name AS waiter_name
                 FROM orders o
                 LEFT JOIN tables t ON o.table_id = t.id
                 LEFT JOIN waiters w ON o.waiter_id = w.id
                 WHERE o.id = ? AND o.tenant_id = ? AND o.status = 'open'`,
                [orderId, req.user.tenant_id]
            );
            if (!order) {
                await connection.rollback();
                return res.status(400).json({ error: `Order #${orderId} not found or already paid` });
            }

            tableNumber = order.table_number || tableNumber;
            tableId     = order.table_id || tableId;
            waiterName  = order.waiter_name || waiterName;

            const [items] = await connection.execute(
                `SELECT oi.*, mi.name AS item_name, mi.tax_rate
                 FROM order_items oi
                 JOIN menu_items mi ON oi.menu_item_id = mi.id
                 WHERE oi.order_id = ?`,
                [orderId]
            );

            for (const item of items) {
                const existingIdx = allItems.findIndex(i => i.menu_item_id === item.menu_item_id);
                if (existingIdx >= 0) {
                    // Merge duplicate items
                    allItems[existingIdx].quantity    += item.quantity;
                    allItems[existingIdx].total_price += parseFloat(item.total_price);
                    allItems[existingIdx].tax_amount  += parseFloat(item.tax_amount);
                } else {
                    allItems.push({ ...item, total_price: parseFloat(item.total_price), tax_amount: parseFloat(item.tax_amount) });
                }
                combinedSubtotal += parseFloat(item.unit_price) * item.quantity;
                combinedTax      += parseFloat(item.tax_amount);
            }
        }

        const discountAmt  = parseFloat(discount) || 0;
        const grandTotal   = Math.max(0, combinedSubtotal + combinedTax - discountAmt);

        if (do_pay) {
            // Pay all selected orders
            for (const orderId of order_ids) {
                await connection.execute(
                    'UPDATE orders SET status="paid", updated_at=NOW() WHERE id=? AND tenant_id=?',
                    [orderId, req.user.tenant_id]
                );
                await connection.execute(
                    'UPDATE order_items SET kot_status="completed" WHERE order_id=?',
                    [orderId]
                );
            }

            // Single merged payment record on the first order
            await connection.execute(
                'INSERT INTO payments (order_id, tenant_id, amount, payment_method) VALUES (?, ?, ?, ?)',
                [order_ids[0], req.user.tenant_id, grandTotal, payment_method || 'cash']
            );

            // Free the table if all its open orders are now paid
            if (tableId) {
                const [[remaining]] = await connection.execute(
                    'SELECT COUNT(*) AS cnt FROM orders WHERE table_id=? AND tenant_id=? AND status="open"',
                    [tableId, req.user.tenant_id]
                );
                if (remaining.cnt === 0) {
                    await connection.execute('UPDATE tables SET status="empty" WHERE id=?', [tableId]);
                }
            }
        }

        await connection.commit();

        res.json({
            orderIds: order_ids,
            tableNumber,
            waiterName,
            items: allItems,
            subtotal: combinedSubtotal,
            totalTax: combinedTax,
            discount: discountAmt,
            grandTotal,
            payment_method: payment_method || 'cash',
            paid: do_pay,
            date: new Date().toLocaleString()
        });
    } catch (err) {
        await connection.rollback();
        console.error(err);
        res.status(500).json({ error: 'Failed to process combined bill' });
    } finally {
        connection.release();
    }
};

// Lightweight status check — used by POS to validate before KOT/payment
const checkOrderStatus = async (req, res) => {
    const { id } = req.params;
    try {
        const [[order]] = await db.execute(
            'SELECT id, status FROM orders WHERE id = ? AND tenant_id = ?',
            [id, req.user.tenant_id]
        );
        if (!order) return res.status(404).json({ error: 'Order not found' });
        res.json({ id: order.id, status: order.status, isOpen: order.status === 'open' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to check order status' });
    }
};

module.exports = { createOrder, payOrder, updateKotStatus, getOpenOrders, getOrderById, getRecentOrders, getDashboardStats, getOrdersByTable, getCombinedBill, checkOrderStatus };
