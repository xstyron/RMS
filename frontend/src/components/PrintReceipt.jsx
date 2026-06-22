import React from 'react';

/*
 * PrintReceipt — handles both Invoice and KOT print modes.
 *
 * Props (via order object):
 *   restaurantName  – dynamic, from user.tenant_name
 *   isReprint       – shows REPRINT watermark
 *   isKOT           – KOT layout instead of invoice
 *   id, order_type, table, waiter, items, subtotal, totalTax,
 *   discountAmt, grandTotal, paymentMethod, date
 *
 * "Amt" column always shows unit_price × qty (pre-tax base),
 * so that Subtotal = Σ(Amt) — eliminating the visual mismatch.
 */
const PrintReceipt = ({ order }) => {
    if (!order) return null;

    const {
        id, restaurantName, isReprint, isKOT,
        order_type, table, waiter, items,
        subtotal, totalTax, discountAmt, grandTotal,
        paymentMethod, date,
    } = order;

    const displayName = restaurantName
        ? restaurantName.toUpperCase()
        : 'RESTRO POS';

    const sep = <div style={{ borderTop: '1px dashed #000', margin: '6px 0' }} />;

    // ── KOT Template ───────────────────────────────────────────────
    if (isKOT) {
        return (
            <div className="print-only" style={{ padding: '8px', fontFamily: "'Courier New', monospace", fontSize: 12 }}>
                {isReprint && (
                    <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: 13, letterSpacing: 2, border: '2px solid #000', padding: '3px 0', marginBottom: 6 }}>
                        ★ KOT REPRINT ★
                    </div>
                )}

                {/* KOT Header */}
                <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: 8, marginBottom: 8 }}>
                    <div style={{ fontWeight: 'bold', fontSize: 15, letterSpacing: 1 }}>{displayName}</div>
                    <div style={{ fontWeight: 'bold', fontSize: 14, marginTop: 2 }}>KITCHEN ORDER TICKET</div>
                    <div style={{ fontSize: 11, marginTop: 2 }}>{date}</div>
                </div>

                {/* Order Info */}
                <div style={{ marginBottom: 8, fontSize: 12 }}>
                    <div>KOT #: {id}</div>
                    <div>Type: {String(order_type || '').replace('_', '-').toUpperCase()}</div>
                    {table  && <div>Table: {table}</div>}
                    {waiter && <div>Waiter: {waiter}</div>}
                </div>

                {sep}

                {/* Items — large, easy to read in kitchen */}
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                        <tr style={{ borderBottom: '2px solid #000' }}>
                            <th style={{ textAlign: 'left', paddingBottom: 4 }}>Item</th>
                            <th style={{ textAlign: 'center', paddingBottom: 4, width: 40 }}>Qty</th>
                            <th style={{ textAlign: 'left', paddingBottom: 4, paddingLeft: 8 }}>Notes</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(items || []).map((item, i) => (
                            <tr key={i} style={{ borderBottom: '1px dashed #ccc' }}>
                                <td style={{ paddingTop: 5, paddingBottom: 5, fontWeight: 'bold' }}>
                                    {item.name || item.item_name}
                                </td>
                                <td style={{ textAlign: 'center', fontWeight: 'bold', fontSize: 18 }}>
                                    {item.quantity}
                                </td>
                                <td style={{ paddingLeft: 8, fontSize: 11, color: '#555' }}>
                                    {item.notes || ''}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {sep}
                <div style={{ textAlign: 'center', fontSize: 11, paddingTop: 4 }}>
                    {isReprint ? '— KOT REPRINT —' : '— KOT —'}
                </div>
            </div>
        );
    }

    // ── Invoice / Bill Template ─────────────────────────────────────
    return (
        <div className="print-only" style={{ padding: '8px', fontFamily: "'Courier New', monospace", fontSize: 12 }}>
            {isReprint && (
                <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: 12, letterSpacing: 2, border: '1px solid #000', padding: '2px 0', marginBottom: 6 }}>
                    *** REPRINT ***
                </div>
            )}

            {/* Header */}
            <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: 8, marginBottom: 8 }}>
                <div style={{ fontWeight: 'bold', fontSize: 16, letterSpacing: 1 }}>{displayName}</div>
                <div>GST Invoice / Bill</div>
                <div style={{ fontSize: 11 }}>{date}</div>
            </div>

            {/* Order Info */}
            <div style={{ marginBottom: 8 }}>
                <div>Order #: {id}</div>
                <div>Type: {String(order_type || '').replace('_', '-').toUpperCase()}</div>
                {table  && <div>Table: {table}</div>}
                {waiter && <div>Waiter: {waiter}</div>}
                <div>Payment: {String(paymentMethod || '').toUpperCase()}</div>
            </div>

            {/* Items — Amt shows base price (qty × unit_price, NO tax) */}
            <div style={{ borderTop: '1px dashed #000', paddingTop: 8, marginBottom: 8 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid #000' }}>
                            <th style={{ textAlign: 'left', paddingBottom: 4, fontWeight: 'bold' }}>Item</th>
                            <th style={{ textAlign: 'center' }}>Qty</th>
                            <th style={{ textAlign: 'right' }}>Rate</th>
                            <th style={{ textAlign: 'right' }}>Amt</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(items || []).map((item, i) => {
                            // Support both cart items (item.price) and DB items (item.unit_price)
                            const unitPrice = parseFloat(item.price ?? item.unit_price ?? 0);
                            const qty       = item.quantity || 1;
                            const baseAmt   = unitPrice * qty; // pre-tax base amount
                            return (
                                <tr key={i}>
                                    <td style={{ paddingTop: 4 }}>{item.name || item.item_name}</td>
                                    <td style={{ textAlign: 'center' }}>{qty}</td>
                                    <td style={{ textAlign: 'right' }}>₹{unitPrice.toFixed(2)}</td>
                                    <td style={{ textAlign: 'right' }}>₹{baseAmt.toFixed(2)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Totals — Subtotal = Σ(Qty × Rate), consistent with Amt column */}
            <div style={{ borderTop: '1px dashed #000', paddingTop: 8, marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Subtotal</span><span>₹{parseFloat(subtotal || 0).toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>GST</span><span>₹{parseFloat(totalTax || 0).toFixed(2)}</span>
                </div>
                {(discountAmt > 0) && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Discount</span><span>-₹{parseFloat(discountAmt).toFixed(2)}</span>
                    </div>
                )}
                <div style={{
                    display: 'flex', justifyContent: 'space-between',
                    fontWeight: 'bold', fontSize: 14,
                    borderTop: '1px solid #000', marginTop: 6, paddingTop: 6,
                }}>
                    <span>TOTAL</span><span>₹{parseFloat(grandTotal || 0).toFixed(2)}</span>
                </div>
            </div>

            {/* Footer */}
            <div style={{ textAlign: 'center', borderTop: '1px dashed #000', paddingTop: 8, fontSize: 11 }}>
                <div>Thank you for dining with us!</div>
                <div>Visit Again 🙏</div>
                {isReprint && <div style={{ marginTop: 4, fontWeight: 'bold' }}>*** REPRINT ***</div>}
            </div>
        </div>
    );
};

export default PrintReceipt;
