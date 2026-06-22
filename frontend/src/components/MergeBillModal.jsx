import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import useStore from '../store/useStore';
import { Receipt, X, Printer, ChevronDown, CheckSquare, Square, RefreshCw, CreditCard } from 'lucide-react';

/* ──────────────────────────────────────────────────────────
 *  MergeBillModal
 *  Flow:
 *   1. Select a table that has open orders
 *   2. See all open orders for that table (with items preview)
 *   3. Tick which orders to include (≥2 for merge, ≥1 to print)
 *   4. Set discount + payment method
 *   5. Preview combined totals
 *   6. Click "Pay & Print Combined Bill"
 * ────────────────────────────────────────────────────────── */
const MergeBillModal = ({ onClose }) => {
    const user = useStore(s => s.user);
    const [step, setStep]               = useState(1); // 1=select table, 2=select orders, 3=preview
    const [tables, setTables]           = useState([]);
    const [selectedTable, setSelectedTable] = useState('');
    const [tableOrders, setTableOrders] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [discount, setDiscount]       = useState(0);
    const [paymentMethod, setPayMethod] = useState('cash');
    const [loading, setLoading]         = useState(false);
    const [tableLoading, setTableLoading] = useState(false);
    const [error, setError]             = useState('');
    const printRef                      = useRef(null);

    // Load occupied tables
    useEffect(() => {
        api.get('/tables').then(r => setTables(r.data.filter(t => t.status === 'occupied')));
    }, []);

    // Fetch orders when table selected
    const fetchTableOrders = async (tableId) => {
        if (!tableId) return;
        setTableLoading(true); setError('');
        try {
            const { data } = await api.get(`/orders/by-table/${tableId}`);
            setTableOrders(data);
            setSelectedIds(data.map(o => o.id)); // pre-select all
            setStep(2);
        } catch { setError('Failed to load orders for this table'); }
        finally { setTableLoading(false); }
    };

    const toggleOrder = (id) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const toggleAll = () => {
        setSelectedIds(selectedIds.length === tableOrders.length ? [] : tableOrders.map(o => o.id));
    };

    // Computed preview from selected orders
    const selectedOrders = tableOrders.filter(o => selectedIds.includes(o.id));

    const mergedItems = (() => {
        const map = {};
        for (const order of selectedOrders) {
            for (const item of (order.items || [])) {
                const k = item.menu_item_id;
                if (map[k]) {
                    map[k].quantity    += item.quantity;
                    map[k].total_price += parseFloat(item.total_price);
                    map[k].tax_amount  += parseFloat(item.tax_amount);
                } else {
                    map[k] = { ...item, total_price: parseFloat(item.total_price), tax_amount: parseFloat(item.tax_amount) };
                }
            }
        }
        return Object.values(map);
    })();

    const subtotal    = mergedItems.reduce((s, i) => s + parseFloat(i.unit_price) * i.quantity, 0);
    const totalTax    = mergedItems.reduce((s, i) => s + parseFloat(i.tax_amount), 0);
    const discountAmt = parseFloat(discount) || 0;
    const grandTotal  = Math.max(0, subtotal + totalTax - discountAmt);
    const tableInfo   = tables.find(t => t.id == selectedTable);

    const handlePayAndPrint = async () => {
        if (selectedIds.length === 0) { setError('Select at least one order'); return; }
        setLoading(true); setError('');
        try {
            await api.post('/orders/combined-bill', {
                order_ids: selectedIds,
                payment_method: paymentMethod,
                discount: discountAmt,
                do_pay: true
            });

            // Trigger print
            setTimeout(() => {
                window.print();
                onClose();
            }, 400);
        } catch (e) {
            setError(e.response?.data?.error || 'Failed to process payment');
        } finally { setLoading(false); }
    };

    const payMethods = [['cash', '💵 Cash'], ['upi', '📱 UPI'], ['card', '💳 Card']];

    return (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="modal modal-lg" style={{ maxWidth: 640 }}>
                {/* Header */}
                <div className="modal-header">
                    <div className="flex-center gap-8">
                        <div style={{ width: 34, height: 34, background: 'var(--primary-light)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Receipt size={18} color="var(--primary)" />
                        </div>
                        <div>
                            <h2 style={{ marginBottom: 0 }}>Merge &amp; Print Combined Bill</h2>
                            <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>
                                {step === 1 ? 'Step 1 — Select a table' : step === 2 ? `Step 2 — ${tableInfo?.table_number} · Select orders` : 'Step 3 — Preview &amp; Pay'}
                            </div>
                        </div>
                    </div>
                    <button className="btn-close" onClick={onClose}><X size={18}/></button>
                </div>

                <div className="modal-body" style={{ maxHeight: '65vh', overflowY: 'auto' }}>
                    {error && <div className="alert alert-error">{error}</div>}

                    {/* ── Step 1: Choose Table ── */}
                    {step === 1 && (
                        <div>
                            <p style={{ color: 'var(--text-2)', marginBottom: 16, fontSize: 13 }}>
                                Select an occupied table to view its open orders and merge them into a single bill.
                            </p>
                            <div className="form-group">
                                <label>Occupied Tables</label>
                                <select
                                    className="form-control"
                                    value={selectedTable}
                                    onChange={e => setSelectedTable(e.target.value)}
                                    autoFocus
                                >
                                    <option value="">— Select Table —</option>
                                    {tables.map(t => (
                                        <option key={t.id} value={t.id}>{t.table_number} (Cap: {t.capacity})</option>
                                    ))}
                                </select>
                            </div>
                            {tables.length === 0 && (
                                <div className="empty-state" style={{ padding: 30 }}>
                                    <Receipt size={36}/>
                                    <p>No occupied tables with open orders right now.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── Step 2: Select Orders ── */}
                    {step === 2 && (
                        <div>
                            {tableLoading ? (
                                <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-3)' }}>Loading orders…</div>
                            ) : tableOrders.length === 0 ? (
                                <div className="empty-state" style={{ padding: 30 }}>
                                    <Receipt size={36}/>
                                    <p>No open orders found for this table.</p>
                                </div>
                            ) : (
                                <>
                                    {/* Select All toggle */}
                                    <div className="flex-between mb-16" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                                        <button
                                            className="flex-center gap-8 btn btn-ghost btn-sm"
                                            onClick={toggleAll}
                                        >
                                            {selectedIds.length === tableOrders.length
                                                ? <CheckSquare size={16} color="var(--primary)"/>
                                                : <Square size={16}/>}
                                            {selectedIds.length === tableOrders.length ? 'Deselect All' : 'Select All'}
                                        </button>
                                        <span className="text-muted text-sm">{selectedIds.length} of {tableOrders.length} selected</span>
                                    </div>

                                    {/* Order cards */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                        {tableOrders.map(order => {
                                            const selected = selectedIds.includes(order.id);
                                            return (
                                                <div
                                                    key={order.id}
                                                    onClick={() => toggleOrder(order.id)}
                                                    style={{
                                                        border: `2px solid ${selected ? 'var(--primary)' : 'var(--border)'}`,
                                                        borderRadius: 10,
                                                        background: selected ? 'var(--primary-light)' : 'var(--surface)',
                                                        cursor: 'pointer',
                                                        transition: 'all .15s',
                                                        overflow: 'hidden'
                                                    }}
                                                >
                                                    {/* Order header */}
                                                    <div style={{
                                                        padding: '10px 14px',
                                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                                        background: selected ? 'var(--primary-light)' : 'var(--surface2)',
                                                        borderBottom: '1px solid var(--border)'
                                                    }}>
                                                        <div className="flex-center gap-8">
                                                            {selected
                                                                ? <CheckSquare size={18} color="var(--primary)"/>
                                                                : <Square size={18} color="var(--text-3)"/>}
                                                            <strong>Order #{order.id}</strong>
                                                            <span className="badge badge-orange" style={{ fontSize: 10 }}>
                                                                {order.order_type?.replace('_', '-')}
                                                            </span>
                                                        </div>
                                                        <div style={{ textAlign: 'right' }}>
                                                            <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                                                                ₹{parseFloat(order.grand_total).toFixed(2)}
                                                            </div>
                                                            <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                                                                {new Date(order.created_at).toLocaleTimeString()} · {order.waiter_name || 'No waiter'}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Items list */}
                                                    <div style={{ padding: '8px 14px' }}>
                                                        {(order.items || []).map(it => (
                                                            <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0', color: 'var(--text-2)' }}>
                                                                <span>{it.item_name} × {it.quantity}</span>
                                                                <span>₹{(parseFloat(it.unit_price) * it.quantity).toFixed(2)}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Combined preview strip */}
                                    {selectedIds.length > 0 && (
                                        <div style={{ marginTop: 16, padding: 14, background: 'var(--surface2)', borderRadius: 8, border: '1px solid var(--border)' }}>
                                            <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>
                                                Combined Preview ({selectedIds.length} order{selectedIds.length > 1 ? 's' : ''})
                                            </div>
                                            {mergedItems.map((it, i) => (
                                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-2)', marginBottom: 3 }}>
                                                    <span>{it.item_name} × {it.quantity}</span>
                                                    <span>₹{(parseFloat(it.unit_price) * it.quantity).toFixed(2)}</span>
                                                </div>
                                            ))}
                                            <div style={{ borderTop: '1px dashed var(--border)', marginTop: 8, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                                                <span>Estimated Total</span>
                                                <span style={{ color: 'var(--primary)' }}>₹{(subtotal + totalTax).toFixed(2)}</span>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer — changes per step */}
                <div className="modal-footer" style={{ flexDirection: 'column', gap: 12 }}>
                    {step === 1 && (
                        <div style={{ display: 'flex', gap: 10, width: '100%' }}>
                            <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
                            <button
                                className="btn btn-primary"
                                style={{ flex: 2, justifyContent: 'center' }}
                                onClick={() => fetchTableOrders(selectedTable)}
                                disabled={!selectedTable || tableLoading}
                            >
                                {tableLoading ? 'Loading…' : 'View Orders →'}
                            </button>
                        </div>
                    )}

                    {step === 2 && (
                        <div style={{ width: '100%' }}>
                            {/* Discount + Payment */}
                            <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
                                <div className="form-group" style={{ flex: 1, margin: 0 }}>
                                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-2)' }}>Discount (₹)</label>
                                    <input
                                        className="form-control"
                                        type="number"
                                        min={0}
                                        value={discount}
                                        onChange={e => setDiscount(e.target.value)}
                                        style={{ padding: '7px 10px' }}
                                    />
                                </div>
                                <div className="form-group" style={{ flex: 2, margin: 0 }}>
                                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-2)' }}>Payment Method</label>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        {payMethods.map(([val, label]) => (
                                            <button
                                                key={val}
                                                onClick={() => setPayMethod(val)}
                                                style={{
                                                    flex: 1, padding: '7px 4px', fontSize: 12, fontWeight: 600,
                                                    border: paymentMethod === val ? '2px solid var(--primary)' : '1.5px solid var(--border)',
                                                    borderRadius: 7,
                                                    background: paymentMethod === val ? 'var(--primary-light)' : 'var(--surface2)',
                                                    color: paymentMethod === val ? 'var(--primary)' : 'var(--text-2)',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Grand Total */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'var(--surface2)', borderRadius: 8, marginBottom: 10, border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: 13 }}>
                                    <span style={{ color: 'var(--text-3)' }}>Subtotal ₹{subtotal.toFixed(2)} + GST ₹{totalTax.toFixed(2)}</span>
                                    {discountAmt > 0 && <span style={{ color: 'var(--success)', marginLeft: 8 }}>− Discount ₹{discountAmt.toFixed(2)}</span>}
                                </div>
                                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>₹{grandTotal.toFixed(2)}</div>
                            </div>

                            {/* Action buttons */}
                            <div style={{ display: 'flex', gap: 10 }}>
                                <button className="btn btn-ghost" onClick={() => setStep(1)}>← Back</button>
                                <button
                                    className="btn btn-success"
                                    style={{ flex: 1, justifyContent: 'center', fontSize: 14 }}
                                    onClick={handlePayAndPrint}
                                    disabled={loading || selectedIds.length === 0}
                                >
                                    <CreditCard size={16}/>
                                    {loading ? 'Processing…' : `Pay ₹${grandTotal.toFixed(2)} & Print Combined Bill`}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Print-only combined receipt */}
            <CombinedReceipt
                visible={loading === false && step === 2}
                restaurantName={user?.tenant_name}
                items={mergedItems}
                tableNumber={tableInfo?.table_number}
                orderIds={selectedIds}
                subtotal={subtotal}
                totalTax={totalTax}
                discountAmt={discountAmt}
                grandTotal={grandTotal}
                paymentMethod={paymentMethod}
            />
        </div>
    );
};

// ── 80mm Thermal Combined Receipt ─────────────────────────
const CombinedReceipt = ({ restaurantName, items, tableNumber, orderIds, subtotal, totalTax, discountAmt, grandTotal, paymentMethod }) => (
    <div className="print-only" style={{ padding: 8, fontFamily: "'Courier New', monospace", fontSize: 12 }}>
        <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: 8, marginBottom: 8 }}>
            <div style={{ fontWeight: 'bold', fontSize: 16 }}>{restaurantName ? restaurantName.toUpperCase() : 'RESTRO POS'}</div>
            <div style={{ fontSize: 11 }}>COMBINED BILL</div>
            <div style={{ fontSize: 11 }}>{new Date().toLocaleString()}</div>
        </div>

        <div style={{ marginBottom: 8, fontSize: 11 }}>
            {tableNumber && <div>Table: {tableNumber}</div>}
            <div>Orders: {orderIds.map(id => `#${id}`).join(', ')}</div>
            <div>Payment: {String(paymentMethod).toUpperCase()}</div>
        </div>

        <div style={{ borderTop: '1px dashed #000', paddingTop: 6, marginBottom: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                <thead>
                    <tr style={{ borderBottom: '1px solid #000' }}>
                        <th style={{ textAlign: 'left', paddingBottom: 3 }}>Item</th>
                        <th style={{ textAlign: 'center' }}>Qty</th>
                        <th style={{ textAlign: 'right' }}>Amt</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((it, i) => (
                        <tr key={i}>
                            <td style={{ paddingTop: 3 }}>{it.item_name}</td>
                            <td style={{ textAlign: 'center' }}>{it.quantity}</td>
                            <td style={{ textAlign: 'right' }}>₹{(parseFloat(it.unit_price) * it.quantity).toFixed(2)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>

        <div style={{ borderTop: '1px dashed #000', paddingTop: 6, marginBottom: 8, fontSize: 11 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>GST</span><span>₹{totalTax.toFixed(2)}</span></div>
            {discountAmt > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Discount</span><span>-₹{discountAmt.toFixed(2)}</span></div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: 13, borderTop: '1px solid #000', marginTop: 4, paddingTop: 4 }}>
                <span>TOTAL</span><span>₹{grandTotal.toFixed(2)}</span>
            </div>
        </div>

        <div style={{ textAlign: 'center', borderTop: '1px dashed #000', paddingTop: 6, fontSize: 10 }}>
            <div>— Combined Bill —</div>
            <div>Thank you! Visit Again 🙏</div>
        </div>
    </div>
);

export default MergeBillModal;
