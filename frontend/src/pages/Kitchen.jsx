import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import PrintReceipt from '../components/PrintReceipt';
import useStore from '../store/useStore';
import { ChefHat, RefreshCw, Printer } from 'lucide-react';


const KOT_STATUS = ['pending', 'preparing', 'completed'];
const STATUS_COLORS = { pending: 'badge-red', preparing: 'badge-orange', completed: 'badge-green' };
const STATUS_LABELS = { pending: 'Pending', preparing: 'Preparing', completed: 'Done' };

const Kitchen = () => {
    const { user } = useStore();
    const [orders, setOrders]       = useState([]);
    const [filter, setFilter]       = useState('pending');
    const [loading, setLoading]     = useState(true);
    const [kotError, setKotError]   = useState('');
    const [printKotData, setPrintKotData] = useState(null); // KOT print slip data

    const load = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/orders/open');
            setOrders(data);
        } catch { console.error('Failed to load orders'); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); const interval = setInterval(load, 30000); return () => clearInterval(interval); }, []);

    const updateKot = async (itemId, status) => {
        setKotError('');
        try {
            await api.put(`/orders/items/${itemId}/kot`, { kot_status: status });
            load(); // refresh to reflect updated status
        } catch (err) {
            const msg = err.response?.data?.error || 'Failed to update KOT status';
            setKotError(msg);
            // Reload so any now-closed orders disappear from the screen
            load();
        }
    };

    const filteredOrders = orders.filter(o =>
        o.items?.some(i => filter === 'all' ? true : i.kot_status === filter)
    );

    // ── Print KOT slip for an order ────────────────────────────────────
    const printKot = (order) => {
        setPrintKotData({
            id: order.id,
            isKOT: true,
            restaurantName: user?.tenant_name,
            order_type: order.order_type,
            table:  order.table_number  || null,
            waiter: order.waiter_name   || null,
            items:  order.items,
            date:   new Date(order.created_at).toLocaleString(),
        });
        setTimeout(() => {
            window.print();
            setPrintKotData(null);
        }, 400);
    };


    return (
        <>
            <div className="page-header">
                <div className="flex-center gap-8">
                    <ChefHat size={22} color="var(--primary)" />
                    <h1>Kitchen — KOT Screen</h1>
                </div>
                <div className="flex-center gap-8">
                    <button className="btn btn-ghost btn-sm" onClick={load}><RefreshCw size={14}/> Refresh</button>
                    <div className="tab-bar" style={{ width: 'auto' }}>
                        {['pending', 'preparing', 'completed', 'all'].map(s => (
                            <button key={s} className={`tab-btn ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)} style={{ textTransform: 'capitalize' }}>{s}</button>
                        ))}
                    </div>
                </div>
            </div>
            <div className="page-body">
                {/* KOT error banner */}
                {kotError && (
                    <div className="alert alert-error" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span>⚠ {kotError}</span>
                        <button onClick={() => setKotError('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', fontWeight: 700, fontSize: 16, lineHeight: 1 }}>×</button>
                    </div>
                )}
                {loading ? <p className="text-muted">Loading kitchen orders…</p> :

                    filteredOrders.length === 0 ? (
                        <div className="empty-state">
                            <ChefHat size={52} />
                            <p>No active orders</p>
                        </div>
                    ) : (
                        <div className="kot-grid">
                            {filteredOrders.map(order => {
                                const relevantItems = filter === 'all' ? order.items : order.items.filter(i => i.kot_status === filter);
                                if (!relevantItems?.length) return null;
                                return (
                                    <div key={order.id} className="kot-card">
                                        <div className="kot-card-header">
                                            <div>
                                                <div className="kot-table-num">
                                                    {order.table_number ? `Table ${order.table_number}` : order.order_type.replace('_', '-')}
                                                </div>
                                                <div className="kot-meta">
                                                    Order #{order.id} · {order.waiter_name || 'No waiter'} · {new Date(order.created_at).toLocaleTimeString()}
                                                </div>
                                            </div>
                                            <div className="flex-center gap-8">
                                                <button
                                                    className="btn btn-ghost btn-sm"
                                                    onClick={() => printKot(order)}
                                                    title="Print KOT slip for this order"
                                                >
                                                    <Printer size={13} /> Print KOT
                                                </button>
                                                <span className={`badge badge-blue`} style={{ textTransform: 'capitalize' }}>
                                                    {order.order_type.replace('_', '-')}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="kot-items">
                                            {relevantItems.map(item => (
                                                <div key={item.id} className="kot-item-row">
                                                    <div>
                                                        <div className="kot-item-name">{item.item_name}</div>
                                                        {item.notes && <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Note: {item.notes}</div>}
                                                    </div>
                                                    <div className="flex-center gap-8">
                                                        <span className="kot-item-qty">×{item.quantity}</span>
                                                        <span className={`badge ${STATUS_COLORS[item.kot_status]}`}>{STATUS_LABELS[item.kot_status]}</span>
                                                        <div className="kot-status-selector">
                                                            {KOT_STATUS.filter(s => s !== item.kot_status).map(s => (
                                                                <button key={s} className={`kot-status-btn`}
                                                                    style={{ background: s === 'pending' ? 'var(--danger-light)' : s === 'preparing' ? 'var(--warning-light)' : 'var(--success-light)', color: s === 'pending' ? 'var(--danger)' : s === 'preparing' ? 'var(--warning)' : 'var(--success)' }}
                                                                    onClick={() => updateKot(item.id, s)}>
                                                                    → {STATUS_LABELS[s]}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )
                }
            </div>

            {/* KOT print slip — rendered off-screen, shown only on window.print() */}
            {printKotData && <PrintReceipt order={printKotData} />}
        </>
    );
};


export default Kitchen;
