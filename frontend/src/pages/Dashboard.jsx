import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import useStore from '../store/useStore';
import { TrendingUp, ShoppingBag, Table2, Clock, Receipt, Printer, ChevronDown } from 'lucide-react';
import MergeBillModal from '../components/MergeBillModal';
import PrintReceipt from '../components/PrintReceipt';

const StatCard = ({ label, value, className }) => (
    <div className={`stat-card ${className}`}>
        <div className="stat-card-value">{value}</div>
        <div className="stat-card-label">{label}</div>
    </div>
);

// ── Reprint dropdown button ──────────────────────────────────
const ReprintMenu = ({ order, onReprint }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    if (order.status !== 'paid') return null;

    return (
        <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
            <button
                className="btn btn-ghost btn-sm"
                style={{ gap: 4, padding: '4px 8px' }}
                onClick={() => setOpen(v => !v)}
                title="Reprint options"
            >
                <Printer size={13} />
                <ChevronDown size={11} />
            </button>
            {open && (
                <div style={{
                    position: 'absolute', right: 0, top: '100%', marginTop: 4,
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-md)',
                    zIndex: 100, minWidth: 140, overflow: 'hidden',
                }}>
                    <button
                        style={{
                            display: 'flex', alignItems: 'center', gap: 8,
                            width: '100%', padding: '9px 14px', background: 'none',
                            border: 'none', cursor: 'pointer', fontSize: 13,
                            color: 'var(--text)', textAlign: 'left',
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'none'}
                        onClick={() => { setOpen(false); onReprint(order.id, 'invoice'); }}
                    >
                        <Receipt size={14} /> Reprint Invoice
                    </button>
                    <button
                        style={{
                            display: 'flex', alignItems: 'center', gap: 8,
                            width: '100%', padding: '9px 14px', background: 'none',
                            border: 'none', cursor: 'pointer', fontSize: 13,
                            color: 'var(--text)', textAlign: 'left',
                            borderTop: '1px solid var(--border-light)',
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'none'}
                        onClick={() => { setOpen(false); onReprint(order.id, 'kot'); }}
                    >
                        <Printer size={14} /> Reprint KOT
                    </button>
                </div>
            )}
        </div>
    );
};

// ── Dashboard ────────────────────────────────────────────────
const Dashboard = () => {
    const user = useStore(s => s.user);
    const [stats, setStats] = useState({ todaySales: 0, todayOrders: 0, tablesOccupied: 0, tablesTotal: 0, openOrders: 0 });
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [mergeBillOpen, setMergeBillOpen] = useState(false);

    // Reprint state
    const [reprintLoading, setReprintLoading] = useState(false);
    const [reprintData, setReprintData] = useState(null);

    const load = async () => {
        try {
            const [statsRes, ordersRes] = await Promise.all([
                api.get('/orders/dashboard-stats'),
                api.get('/orders')
            ]);
            setStats(statsRes.data);
            setOrders(ordersRes.data.slice(0, 10));
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); }, []);

    // ── Reprint handler ─────────────────────────────────────
    const handleReprint = async (orderId, mode) => {
        setReprintLoading(true);
        try {
            const { data: order } = await api.get(`/orders/${orderId}`);

            // Normalize items — DB items use unit_price/item_name
            const items = (order.items || []).map(i => ({
                name:        i.item_name,
                item_name:   i.item_name,
                quantity:    i.quantity,
                price:       parseFloat(i.unit_price),       // used as Rate in receipt
                unit_price:  parseFloat(i.unit_price),
                total_price: parseFloat(i.unit_price) * i.quantity,  // base (no tax)
                tax_amount:  parseFloat(i.tax_amount),
                tax_rate:    parseFloat(i.tax_rate),
                notes:       i.notes || '',
                kot_status:  i.kot_status,
            }));

            const subtotal   = items.reduce((s, i) => s + i.unit_price * i.quantity, 0);
            const totalTax   = items.reduce((s, i) => s + i.tax_amount, 0);
            const discountAmt = parseFloat(order.discount) || 0;

            setReprintData({
                id:             order.id,
                restaurantName: user?.tenant_name,
                isReprint:      true,
                isKOT:          mode === 'kot',
                order_type:     order.order_type,
                table:          order.table_number,
                waiter:         order.waiter_name,
                items,
                subtotal,
                totalTax,
                discountAmt,
                grandTotal:     parseFloat(order.grand_total),
                paymentMethod:  order.payment_method || '—',
                date:           new Date(order.created_at).toLocaleString(),
            });

            // Give the DOM a moment to render then print
            setTimeout(() => {
                window.print();
                setReprintData(null);
            }, 400);
        } catch (err) {
            console.error('Reprint failed:', err);
            alert('Failed to fetch order details for reprint.');
        } finally {
            setReprintLoading(false);
        }
    };

    const statusBadge = (s) => {
        if (s === 'paid')      return <span className="badge badge-green">Paid</span>;
        if (s === 'open')      return <span className="badge badge-orange">Open</span>;
        return <span className="badge badge-red">Cancelled</span>;
    };

    return (
        <>
            <div className="page-header">
                <h1>Dashboard</h1>
                <div className="flex-center gap-8">
                    <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setMergeBillOpen(true)}
                        title="Merge orders from the same table into one bill"
                    >
                        <Receipt size={15}/> Merge &amp; Print Bill
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={load}>↻ Refresh</button>
                </div>
            </div>
            <div className="page-body">
                {loading ? <p className="text-muted">Loading…</p> : (
                    <>
                        <div className="stats-grid">
                            <StatCard label="Today's Sales"  value={`₹${parseFloat(stats.todaySales).toFixed(2)}`}                                className="stat-green" />
                            <StatCard label="Today's Orders" value={stats.todayOrders}                                                            className="stat-blue"  />
                            <StatCard label="Active Tables"  value={`${stats.tablesOccupied} / ${stats.tablesTotal}`}                             className="stat-orange" />
                            <StatCard label="Open Orders"    value={stats.openOrders}                                                             className="stat-red"   />
                        </div>

                        <div className="card card-table">
                            <div className="card-body" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12, paddingTop: 14 }}>
                                <div className="flex-between">
                                    <h2 style={{ fontSize: 15, fontWeight: 700 }}>Recent Orders</h2>
                                    <Link to="/pos" className="btn btn-primary btn-sm">+ New Order</Link>
                                </div>
                            </div>
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>#ID</th>
                                        <th>Type</th>
                                        <th>Table</th>
                                        <th>Waiter</th>
                                        <th>Total</th>
                                        <th>Status</th>
                                        <th>Time</th>
                                        <th style={{ textAlign: 'center' }}>Reprint</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {orders.map(o => (
                                        <tr key={o.id}>
                                            <td><strong>#{o.id}</strong></td>
                                            <td style={{ textTransform: 'capitalize' }}>{o.order_type.replace('_', '-')}</td>
                                            <td>{o.table_number || '—'}</td>
                                            <td>{o.waiter_name || '—'}</td>
                                            <td><strong>₹{parseFloat(o.grand_total).toFixed(2)}</strong></td>
                                            <td>{statusBadge(o.status)}</td>
                                            <td className="text-muted">{new Date(o.created_at).toLocaleTimeString()}</td>
                                            <td style={{ textAlign: 'center' }}>
                                                <ReprintMenu order={o} onReprint={handleReprint} />
                                            </td>
                                        </tr>
                                    ))}
                                    {orders.length === 0 && (
                                        <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32 }} className="text-muted">No orders yet today</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
            {mergeBillOpen && <MergeBillModal onClose={() => { setMergeBillOpen(false); load(); }} />}

            {/* Hidden print element for reprints */}
            {reprintData && <PrintReceipt order={reprintData} />}
        </>
    );
};

export default Dashboard;
