const db = require('../config/db');

const getCollectionReport = async (req, res) => {
    try {
        const { tenant_id, date_type = 'today', date_from, date_to, date_on } = req.query;
        const isSuperAdmin = req.user.role === 'superadmin';

        // ── Date condition ─────────────────────────────────────────
        let dateCondition;
        const summaryParams = [];
        const detailParams  = [];

        if (date_type === 'range' && date_from && date_to) {
            if (date_from > date_to) return res.status(400).json({ error: '"From" date cannot be after "To" date' });
            dateCondition = 'DATE(p.created_at) BETWEEN ? AND ?';
            summaryParams.push(date_from, date_to);
            detailParams.push(date_from, date_to);
        } else if (date_type === 'specific' && date_on) {
            dateCondition = 'DATE(p.created_at) = ?';
            summaryParams.push(date_on);
            detailParams.push(date_on);
        } else {
            // Default: today
            dateCondition = 'DATE(p.created_at) = CURDATE()';
        }

        // ── Tenant filter ──────────────────────────────────────────
        let tenantFilter = '';
        if (isSuperAdmin) {
            if (tenant_id && tenant_id !== 'all') {
                tenantFilter = 'AND p.tenant_id = ?';
                summaryParams.push(parseInt(tenant_id, 10));
                detailParams.push(parseInt(tenant_id, 10));
            }
            // 'all' → no extra filter
        } else {
            // admin / staff: enforce their own tenant
            tenantFilter = 'AND p.tenant_id = ?';
            summaryParams.push(req.user.tenant_id);
            detailParams.push(req.user.tenant_id);
        }

        // ── Summary (totals by payment method) ────────────────────
        const [[summary]] = await db.execute(`
            SELECT
                COUNT(DISTINCT p.order_id)                                        AS total_orders,
                IFNULL(SUM(p.amount), 0)                                          AS total_collection,
                IFNULL(SUM(CASE WHEN p.payment_method = 'cash' THEN p.amount ELSE 0 END), 0) AS cash_total,
                IFNULL(SUM(CASE WHEN p.payment_method = 'upi'  THEN p.amount ELSE 0 END), 0) AS upi_total,
                IFNULL(SUM(CASE WHEN p.payment_method = 'card' THEN p.amount ELSE 0 END), 0) AS card_total
            FROM payments p
            WHERE p.payment_status = 'success'
              AND ${dateCondition}
              ${tenantFilter}
        `, summaryParams);

        // ── Per-method order count breakdown ───────────────────────
        const [methodBreakdown] = await db.execute(`
            SELECT p.payment_method,
                   COUNT(*)               AS txn_count,
                   IFNULL(SUM(p.amount), 0) AS amount
            FROM payments p
            WHERE p.payment_status = 'success'
              AND ${dateCondition}
              ${tenantFilter}
            GROUP BY p.payment_method
        `, [...summaryParams]);

        // ── Per-transaction detail ─────────────────────────────────
        const [orders] = await db.execute(`
            SELECT
                p.id              AS payment_id,
                o.id              AS order_id,
                o.order_type,
                o.subtotal,
                o.total_tax,
                o.service_charge,
                o.discount,
                o.grand_total,
                p.payment_method,
                p.amount          AS paid_amount,
                p.created_at      AS paid_at,
                t.table_number,
                w.name            AS waiter_name,
                ten.name          AS restaurant_name
            FROM payments p
            JOIN   orders  o   ON p.order_id   = o.id
            LEFT JOIN tables t   ON o.table_id   = t.id
            LEFT JOIN waiters w  ON o.waiter_id  = w.id
            LEFT JOIN tenants ten ON p.tenant_id  = ten.id
            WHERE p.payment_status = 'success'
              AND ${dateCondition}
              ${tenantFilter}
            ORDER BY p.created_at DESC
            LIMIT 500
        `, detailParams);

        res.json({ summary, methodBreakdown, orders });
    } catch (err) {
        console.error('[reportController] getCollectionReport:', err);
        res.status(500).json({ error: 'Failed to generate collection report' });
    }
};

module.exports = { getCollectionReport };
