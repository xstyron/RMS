import React, { useEffect, useState, useRef, useCallback } from 'react';
import useStore from '../store/useStore';
import api from '../services/api';
import PrintReceipt from '../components/PrintReceipt';
import { Minus, Plus, X, Printer, CreditCard, ShoppingBag, Keyboard } from 'lucide-react';

/*
 * ─── KEYBOARD SHORTCUTS ─────────────────────────────────────
 *  /  or  F3        → Focus search box (from anywhere)
 *  ↑ / ↓           → Navigate highlighted menu item
 *  Enter            → Add highlighted item to cart (or first result)
 *  Escape           → Clear search / deselect highlighted item
 *  Tab              → Cycles: Search → Table → Waiter → Discount → Payment → Pay&Print
 *  F1               → Generate KOT
 *  F2  or Ctrl+P   → Pay & Print
 *  Delete           → Clear entire cart (when search is empty)
 *  1 / 2 / 3       → Switch payment: 1=Cash, 2=UPI, 3=Card (when cart has items)
 *  D / T / L       → Switch order type: D=Dine-In, T=Takeaway, L=deLivery
 * ─────────────────────────────────────────────────────────────
 */

const POS = () => {
    const { cart, addToCart, removeFromCart, updateQuantity, clearCart, user } = useStore();

    const [categories, setCategories]       = useState([]);
    const [menuItems, setMenuItems]         = useState([]);
    const [tables, setTables]               = useState([]);
    const [waiters, setWaiters]             = useState([]);
    const [activeCategory, setActiveCategory] = useState(null);
    const [orderType, setOrderType]         = useState('dine_in');
    const [selectedTable, setSelectedTable] = useState('');
    const [selectedWaiter, setSelectedWaiter] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [discount, setDiscount]           = useState(0);
    const [printData, setPrintData]         = useState(null);
    const [loading, setLoading]             = useState(false);
    const [search, setSearch]               = useState('');
    const [highlightIdx, setHighlightIdx]   = useState(-1);  // keyboard-nav index
    const [shortcutsVisible, setShortcutsVisible] = useState(false);
    const [toast, setToast]                 = useState('');  // brief feedback
    const [validationError, setValidationError] = useState(''); // field-level error

    // Refs for programmatic focus
    const searchRef   = useRef(null);
    const tableRef    = useRef(null);
    const waiterRef   = useRef(null);
    const discountRef = useRef(null);
    const paymentRef  = useRef(null);
    const payBtnRef   = useRef(null);
    const kotBtnRef   = useRef(null);

    // ── Load data ──────────────────────────────────────────────
    useEffect(() => {
        const load = async () => {
            const [cats, items, tabs, wait] = await Promise.all([
                api.get('/menu/categories'), api.get('/menu/items'),
                api.get('/tables'), api.get('/waiters')
            ]);
            setCategories(cats.data);
            setMenuItems(items.data);
            setTables(tabs.data.filter(t => t.status === 'empty'));
            setWaiters(wait.data);
            if (cats.data.length > 0) setActiveCategory(cats.data[0].id);
        };
        load();
        // Auto-focus search on mount
        setTimeout(() => searchRef.current?.focus(), 100);
    }, []);

    // ── Filtered items ─────────────────────────────────────────
    const filtered = menuItems.filter(item => {
        const matchCat    = activeCategory ? item.category_id === activeCategory : true;
        const matchSearch = search ? item.name.toLowerCase().includes(search.toLowerCase()) : true;
        return matchCat && matchSearch && item.is_available;
    });

    // Reset highlight when search changes
    useEffect(() => { setHighlightIdx(-1); }, [search, activeCategory]);

    // ── Toast helper ───────────────────────────────────────────
    const showToast = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1800);
    };

    // ── Calculations ──────────────────────────────────────────
    const subtotal    = cart.reduce((s, i) => s + i.total_price, 0);
    const totalTax    = cart.reduce((s, i) => s + (i.total_price * (parseFloat(i.tax_rate || 0) / 100)), 0);
    const discountAmt = parseFloat(discount) || 0;
    const grandTotal  = Math.max(0, subtotal + totalTax - discountAmt);

    // ── Add item helper ────────────────────────────────────────
    const addItem = useCallback((item) => {
        addToCart(item);
        showToast(`+ ${item.name}`);
    }, [addToCart]);

    // ── Order API calls ───────────────────────────────────────
    const buildPayload = () => ({
        table_id: selectedTable || null,
        waiter_id: selectedWaiter || null,
        order_type: orderType,
        items: cart.map(i => ({ id: i.id, quantity: i.quantity, price: i.price, tax_rate: i.tax_rate || 0 })),
        subtotal, total_tax: totalTax, service_charge: 0, discount: discountAmt, grand_total: grandTotal
    });

    // ── Front-end validation helper ───────────────────────────
    // Returns an error string if the order is invalid, otherwise ''
    const validateOrder = () => {
        if (cart.length === 0) return '⚠ Cart is empty';
        if (orderType === 'dine_in') {
            if (!selectedTable)  return 'Please select a table';
            if (!selectedWaiter) return 'Please select a waiter';
        }
        return '';
    };

    // True when KOT / Pay buttons should be disabled
    const orderInvalid = validateOrder() !== '';

    const handleKOT = async () => {
        // Clear previous validation error
        setValidationError('');
        const err = validateOrder();
        if (err) { setValidationError(err); showToast(`⚠ ${err}`); return; }

        setLoading(true);
        try {
            const { data } = await api.post('/orders', buildPayload());
            showToast(`✓ KOT #${data.orderId} sent to kitchen`);

            // Populate KOT print slip then trigger browser print
            setPrintData({
                id: data.orderId,
                isKOT: true,
                restaurantName: user?.tenant_name,
                order_type: orderType,
                table: tables.find(t => t.id == selectedTable)?.table_number,
                waiter: waiters.find(w => w.id == selectedWaiter)?.name,
                items: cart,
                date: new Date().toLocaleString(),
            });

            // Small delay so the DOM renders the print-only KOT slip before print()
            setTimeout(() => {
                window.print();
                clearCart();
                setDiscount(0);
                setSelectedTable('');
                setSelectedWaiter('');
                setPrintData(null);
                searchRef.current?.focus();
            }, 400);
        } catch (e) {
            // Surface backend validation errors (e.g. bypass attempts)
            const msg = e.response?.data?.error || 'KOT failed';
            setValidationError(msg);
            showToast(`✗ ${msg}`);
        }
        finally { setLoading(false); }
    };

    const handlePayAndPrint = async () => {
        // Clear previous validation error
        setValidationError('');
        const err = validateOrder();
        if (err) { setValidationError(err); showToast(`⚠ ${err}`); return; }

        setLoading(true);
        try {
            const { data } = await api.post('/orders', buildPayload());
            await api.put(`/orders/${data.orderId}/pay`, { payment_method: paymentMethod, grand_total: grandTotal, discount: discountAmt });
            setPrintData({
                id: data.orderId, order_type: orderType,
                // user.tenant_name is always populated (fixed in /auth/me)
                restaurantName: user?.tenant_name,
                table: tables.find(t => t.id == selectedTable)?.table_number,
                waiter: waiters.find(w => w.id == selectedWaiter)?.name,
                items: cart, subtotal, totalTax, discountAmt, grandTotal, paymentMethod,
                date: new Date().toLocaleString()
            });
            setTimeout(() => {
                window.print();
                clearCart();
                setDiscount(0);
                setSelectedTable('');
                setSelectedWaiter('');
                setPrintData(null);
                searchRef.current?.focus();
            }, 400);
        } catch (e) {
            // Surface backend validation errors (e.g. bypass attempts)
            const msg = e.response?.data?.error || 'Payment failed';
            setValidationError(msg);
            showToast(`✗ ${msg}`);
        }
        finally { setLoading(false); }
    };

    // ── Field order for Tab / Enter navigation ────────────────
    // Each focusable element carries data-field="fieldname".
    // The handler reads activeElement.dataset.field and routes.
    const FIELD_ORDER_DINEIN   = ['search','table','waiter','discount','pay'];
    const FIELD_ORDER_NONDINE  = ['search','discount','pay'];
    const getFieldOrder = () => orderType === 'dine_in' ? FIELD_ORDER_DINEIN : FIELD_ORDER_NONDINE;

    const focusField = useCallback((name) => {
        const el = document.querySelector(`[data-field="${name}"]`);
        el?.focus();
        if (el?.select) el.select();
    }, []);

    const focusNext = useCallback((currentField) => {
        const order = getFieldOrder();
        const idx   = order.indexOf(currentField);
        if (idx !== -1 && idx < order.length - 1) {
            focusField(order[idx + 1]);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderType, focusField]);

    // ── Global keyboard handler ───────────────────────────────
    useEffect(() => {
        const onKey = (e) => {
            const active   = document.activeElement;
            const field    = active?.dataset?.field || '';
            const tag      = active?.tagName?.toLowerCase();
            const inInput  = ['input', 'select', 'textarea'].includes(tag);

            // ── F-keys always fire ──
            if (e.key === 'F3') {
                e.preventDefault(); focusField('search'); return;
            }
            if (e.key === 'F1') {
                e.preventDefault(); handleKOT(); return;
            }
            if (e.key === 'F2' || (e.ctrlKey && e.key === 'p')) {
                e.preventDefault(); handlePayAndPrint(); return;
            }

            // ── Search field behaviour ──
            if (field === 'search') {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setHighlightIdx(i => Math.min(i + 1, filtered.length - 1));
                    return;
                }
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setHighlightIdx(i => Math.max(i - 1, 0));
                    return;
                }
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const idx = highlightIdx >= 0 ? highlightIdx : 0;
                    if (filtered[idx]) { addItem(filtered[idx]); setSearch(''); setHighlightIdx(-1); }
                    return;
                }
                if (e.key === 'Escape') {
                    setSearch(''); setHighlightIdx(-1); return;
                }
                if (e.key === 'Tab' && !e.shiftKey) {
                    e.preventDefault(); focusNext('search'); return;
                }
            }

            // ── Tab / Enter on any named field moves to next ──
            if (field && field !== 'search' && field !== 'pay') {
                if ((e.key === 'Tab' && !e.shiftKey) || e.key === 'Enter') {
                    e.preventDefault(); focusNext(field); return;
                }
            }

            // ── Pay button ──
            if (field === 'pay' && e.key === 'Enter') {
                e.preventDefault(); handlePayAndPrint(); return;
            }

            // ── Global shortcuts (only when NOT in a text input) ──
            if (!inInput) {
                if (e.key === '/')          { e.preventDefault(); focusField('search'); return; }
                if (e.key === '1')          { setPaymentMethod('cash');  showToast('💵 Cash'); return; }
                if (e.key === '2')          { setPaymentMethod('upi');   showToast('📱 UPI');  return; }
                if (e.key === '3')          { setPaymentMethod('card');  showToast('💳 Card'); return; }
                if (e.key === 'd' || e.key === 'D') { setOrderType('dine_in');  showToast('Dine-In'); return; }
                if (e.key === 't' || e.key === 'T') { setOrderType('takeaway'); showToast('Takeaway'); return; }
                if (e.key === 'l' || e.key === 'L') { setOrderType('delivery'); showToast('Delivery'); return; }
                if (e.key === 'Delete')     { clearCart(); setDiscount(0); showToast('Cart cleared'); return; }
                if (e.key === '?')          { setShortcutsVisible(v => !v); return; }
            }
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filtered, highlightIdx, orderType, handleKOT, handlePayAndPrint, addItem]);

    // ── Render ─────────────────────────────────────────────────
    return (
        <div className="pos-layout" style={{ height: '100%', position: 'relative' }}>

            {/* Toast notification */}
            {toast && (
                <div style={{
                    position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
                    background: '#212529', color: '#fff', padding: '10px 22px',
                    borderRadius: 30, fontSize: 13, fontWeight: 600,
                    boxShadow: '0 4px 20px rgba(0,0,0,.3)', zIndex: 9999,
                    animation: 'fadeInUp .2s ease'
                }}>
                    {toast}
                </div>
            )}

            {/* ── Left: Menu panel ── */}
            <div className="pos-menu-panel">
                {/* Search */}
                <div style={{ position: 'relative', flexShrink: 0 }}>
                    <input
                        ref={searchRef}
                        data-field="search"
                        className="form-control"
                        placeholder="Search menu… (/ or F3 to focus, ↑↓ to navigate, Enter to add)"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        style={{ paddingRight: 100 }}
                        autoComplete="off"
                    />
                    <span style={{
                        position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                        display: 'flex', gap: 4, alignItems: 'center'
                    }}>
                        <kbd style={kbdStyle}>F3</kbd>
                        <kbd style={kbdStyle}>↵ Add</kbd>
                    </span>
                </div>

                {/* Category tabs */}
                <div className="category-tabs">
                    <button className={`cat-tab ${!activeCategory ? 'active' : ''}`} onClick={() => setActiveCategory(null)}>All</button>
                    {categories.map(c => (
                        <button key={c.id} className={`cat-tab ${activeCategory === c.id ? 'active' : ''}`} onClick={() => setActiveCategory(c.id)}>{c.name}</button>
                    ))}
                </div>

                {/* Menu grid */}
                <div className="menu-grid">
                    {filtered.map((item, idx) => (
                        <div
                            key={item.id}
                            className="menu-card"
                            onClick={() => { addItem(item); searchRef.current?.focus(); }}
                            style={highlightIdx === idx ? { borderColor: 'var(--primary)', boxShadow: '0 0 0 3px var(--primary-light)', transform: 'translateY(-2px)' } : {}}
                            tabIndex={-1}
                        >
                            {highlightIdx === idx && (
                                <div style={{ position: 'absolute', top: 6, right: 6, background: 'var(--primary)', color: '#fff', borderRadius: 4, padding: '1px 6px', fontSize: 10, fontWeight: 700 }}>↵</div>
                            )}
                            <div className="menu-card-name">{item.name}</div>
                            <div className="menu-card-cat">{item.category_name}</div>
                            <div className="menu-card-price">₹{parseFloat(item.price).toFixed(2)}</div>
                            <div className="menu-card-tax">GST {item.tax_rate}%</div>
                        </div>
                    ))}
                    {filtered.length === 0 && (
                        <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: 40 }} className="text-muted">No items found</div>
                    )}
                </div>

                {/* Keyboard shortcut legend */}
                <div style={{ flexShrink: 0, borderTop: '1px solid var(--border)', padding: '8px 4px 0', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {[
                        ['/', 'Search'], ['↑↓', 'Navigate'], ['↵', 'Add item'],
                        ['F1', 'KOT'], ['F2', 'Pay+Print'], ['Del', 'Clear cart'],
                        ['1/2/3', 'Cash/UPI/Card'], ['D/T/L', 'Order type'], ['?', 'Help'],
                    ].map(([k, label]) => (
                        <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color: 'var(--text-3)' }}>
                            <kbd style={kbdStyle}>{k}</kbd>
                            <span>{label}</span>
                        </span>
                    ))}
                </div>
            </div>

            {/* ── Right: Cart panel ── */}
            <div className="pos-cart-panel">
                <div className="cart-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3>Current Order</h3>
                    <button
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: 4 }}
                        title="Keyboard Shortcuts (?)"
                        onClick={() => setShortcutsVisible(v => !v)}
                    >
                        <Keyboard size={16}/>
                    </button>
                </div>

                {/* Order type */}
                <div className="cart-subheader">
                    {[['dine_in','Dine-In (D)'], ['takeaway','Takeaway (T)'], ['delivery','Delivery (L)']].map(([val, label]) => (
                        <button key={val} className={`order-type-btn ${orderType === val ? 'active' : ''}`} onClick={() => setOrderType(val)}>{label}</button>
                    ))}
                </div>

                {/* Table + Waiter (dine-in only) */}
                {orderType === 'dine_in' && (
                    <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                            {/* Table selector */}
                            <div style={{ flex: 1 }}>
                                <select
                                    ref={tableRef}
                                    data-field="table"
                                    className={`form-control ${validationError === 'Please select a table' ? 'input-error' : ''}`}
                                    value={selectedTable}
                                    onChange={e => { setSelectedTable(e.target.value); setValidationError(''); }}
                                    title="Tab/Enter to advance"
                                >
                                    <option value="">Table [Tab]</option>
                                    {tables.map(t => <option key={t.id} value={t.id}>{t.table_number}</option>)}
                                </select>
                            </div>
                            {/* Waiter selector */}
                            <div style={{ flex: 1 }}>
                                <select
                                    ref={waiterRef}
                                    data-field="waiter"
                                    className={`form-control ${validationError === 'Please select a waiter' ? 'input-error' : ''}`}
                                    value={selectedWaiter}
                                    onChange={e => { setSelectedWaiter(e.target.value); setValidationError(''); }}
                                >
                                    <option value="">Waiter [Tab]</option>
                                    {waiters.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                </select>
                            </div>
                        </div>
                        {/* Inline validation message */}
                        {validationError && (validationError === 'Please select a table' || validationError === 'Please select a waiter') && (
                            <div style={{
                                fontSize: 12, color: 'var(--danger)', fontWeight: 600,
                                display: 'flex', alignItems: 'center', gap: 4, paddingTop: 2
                            }}>
                                ⚠ {validationError}
                            </div>
                        )}
                    </div>
                )}

                {/* Cart items */}
                <div className="cart-body">
                    {cart.length === 0 ? (
                        <div className="cart-empty">
                            <ShoppingBag size={40}/>
                            <p>Cart is empty</p>
                            <p className="text-sm">Press <kbd style={kbdStyle}>/</kbd> and search for items</p>
                        </div>
                    ) : cart.map((item, idx) => (
                        <div key={item.id} className="cart-item">
                            <div className="cart-item-info">
                                <div className="cart-item-name">{item.name}</div>
                                <div className="cart-item-price">₹{parseFloat(item.price).toFixed(2)} × {item.quantity}</div>
                            </div>
                            <div className="qty-controls">
                                <button
                                    className="qty-btn"
                                    onClick={() => item.quantity > 1 ? updateQuantity(item.id, item.quantity - 1) : removeFromCart(item.id)}
                                >
                                    <Minus size={12}/>
                                </button>
                                {/* Editable qty input */}
                                <input
                                    type="number"
                                    min={1}
                                    value={item.quantity}
                                    onChange={e => {
                                        const v = parseInt(e.target.value);
                                        if (v > 0) updateQuantity(item.id, v);
                                        else removeFromCart(item.id);
                                    }}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter') searchRef.current?.focus();
                                    }}
                                    style={{ width: 34, textAlign: 'center', border: '1px solid var(--border)', borderRadius: 4, padding: '2px 0', fontWeight: 700, fontSize: 13, background: 'var(--surface)', color: 'var(--text)' }}
                                />
                                <button className="qty-btn" onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                                    <Plus size={12}/>
                                </button>
                            </div>
                            <div className="cart-item-total">₹{parseFloat(item.total_price).toFixed(2)}</div>
                            <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: 2 }} onClick={() => removeFromCart(item.id)}>
                                <X size={14}/>
                            </button>
                        </div>
                    ))}
                </div>

                {/* Totals + Actions */}
                <div className="cart-footer">
                    <div className="cart-calc-row"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
                    <div className="cart-calc-row"><span>Tax (GST)</span><span>₹{totalTax.toFixed(2)}</span></div>
                    <div className="cart-calc-row">
                        <span>Discount</span>
                        <input
                            ref={discountRef}
                            data-field="discount"
                            type="number"
                            min="0"
                            value={discount}
                            onChange={e => setDiscount(e.target.value)}
                            style={{ width: 70, padding: '2px 6px', border: '1px solid var(--border)', borderRadius: 4, textAlign: 'right', background: 'var(--surface)', color: 'var(--text)' }}
                            title="Tab / Enter → Payment"
                        />
                    </div>
                    <div className="cart-calc-row total-row"><span>Grand Total</span><span>₹{grandTotal.toFixed(2)}</span></div>

                    {/* Payment method */}
                    <div style={{ marginTop: 10 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.5px', display: 'block', marginBottom: 6 }}>
                            Payment Method <span style={{ fontWeight: 400, textTransform: 'none' }}>(1 / 2 / 3)</span>
                        </label>
                        <div style={{ display: 'flex', gap: 6 }}>
                            {[['cash','💵 Cash','1'], ['upi','📱 UPI','2'], ['card','💳 Card','3']].map(([val, label, hot]) => (
                                <button
                                    key={val}
                                    onClick={() => { setPaymentMethod(val); payBtnRef.current?.focus(); }}
                                    style={{
                                        flex: 1, padding: '7px 4px', fontSize: 12, fontWeight: 600,
                                        border: paymentMethod === val ? '2px solid var(--primary)' : '1.5px solid var(--border)',
                                        borderRadius: 8,
                                        background: paymentMethod === val ? 'var(--primary-light)' : 'var(--surface2)',
                                        color: paymentMethod === val ? 'var(--primary)' : 'var(--text-2)',
                                        cursor: 'pointer', position: 'relative'
                                    }}
                                >
                                    <kbd style={{ ...kbdStyle, position: 'absolute', top: 3, right: 3, fontSize: 9 }}>{hot}</kbd>
                                    {label}
                                </button>
                            ))}
                        </div>
                        {/* Hidden select for ref/tab-chain */}
                        <select ref={paymentRef} value={paymentMethod} onChange={e => { setPaymentMethod(e.target.value); payBtnRef.current?.focus(); }}
                            style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }} tabIndex={-1}>
                            <option value="cash">Cash</option>
                            <option value="upi">UPI</option>
                            <option value="card">Card</option>
                        </select>
                    </div>

                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                        <button
                            ref={kotBtnRef}
                            className="btn btn-ghost"
                            style={{ flex: 1, justifyContent: 'center' }}
                            onClick={handleKOT}
                            disabled={loading || orderInvalid}
                            title={orderInvalid ? validateOrder() : 'F1'}
                        >
                            <Printer size={15}/> KOT <kbd style={{ ...kbdStyle, marginLeft: 2 }}>F1</kbd>
                        </button>
                        <button
                            ref={payBtnRef}
                            data-field="pay"
                            className="btn btn-success"
                            style={{ flex: 2, justifyContent: 'center' }}
                            onClick={handlePayAndPrint}
                            disabled={loading || orderInvalid}
                            title={orderInvalid ? validateOrder() : 'F2'}
                        >
                            <CreditCard size={15}/> Pay & Print <kbd style={{ ...kbdStyle, background: 'rgba(255,255,255,.25)', marginLeft: 2, color: '#fff', borderColor: 'rgba(255,255,255,.3)' }}>F2</kbd>
                        </button>
                    </div>
                    <button className="btn btn-danger w-full" style={{ marginTop: 6, justifyContent: 'center' }} onClick={() => { clearCart(); setDiscount(0); searchRef.current?.focus(); }}>
                        Clear Order <kbd style={kbdStyle}>Del</kbd>
                    </button>
                </div>
            </div>

            {/* Shortcut Help Overlay */}
            {shortcutsVisible && (
                <div className="modal-overlay" onClick={() => setShortcutsVisible(false)}>
                    <div className="modal" style={{ maxWidth: 480 }}>
                        <div className="modal-header">
                            <div className="flex-center gap-8"><Keyboard size={18}/><h2>Keyboard Shortcuts</h2></div>
                            <button className="btn-close" onClick={() => setShortcutsVisible(false)}><X size={18}/></button>
                        </div>
                        <div className="modal-body">
                            {[
                                ['Navigation', [
                                    ['/ or F3',      'Focus the search box'],
                                    ['↑ / ↓',        'Move highlight through search results'],
                                    ['Enter',        'Add highlighted (or first) item to cart'],
                                    ['Escape',       'Clear search / dismiss highlight'],
                                    ['Tab',          'Move focus: Search → Table → Waiter → Discount → Payment → Pay'],
                                ]],
                                ['Actions', [
                                    ['F1',           'Send KOT to kitchen'],
                                    ['F2 / Ctrl+P',  'Pay & Print bill'],
                                    ['Delete',       'Clear the entire cart'],
                                ]],
                                ['Quick Shortcuts (anywhere)', [
                                    ['1', 'Set payment to Cash'],
                                    ['2', 'Set payment to UPI'],
                                    ['3', 'Set payment to Card'],
                                    ['D', 'Switch to Dine-In'],
                                    ['T', 'Switch to Takeaway'],
                                    ['L', 'Switch to Delivery'],
                                    ['?', 'Toggle this help panel'],
                                ]],
                            ].map(([section, rows]) => (
                                <div key={section} style={{ marginBottom: 18 }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.6px', color: 'var(--primary)', marginBottom: 8 }}>{section}</div>
                                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                        <tbody>
                                            {rows.map(([key, desc]) => (
                                                <tr key={key} style={{ borderBottom: '1px solid var(--border-light)' }}>
                                                    <td style={{ padding: '7px 0', width: '40%' }}>
                                                        {key.split('/').map((k, i) => (
                                                            <span key={i}>{i > 0 && <span style={{ color: 'var(--text-3)', margin: '0 3px' }}>/</span>}<kbd style={kbdStyle}>{k.trim()}</kbd></span>
                                                        ))}
                                                    </td>
                                                    <td style={{ padding: '7px 0', color: 'var(--text-2)', fontSize: 13 }}>{desc}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {printData && <PrintReceipt order={printData} />}
        </div>
    );
};

// Shared kbd style
const kbdStyle = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    padding: '1px 5px', fontSize: 10, fontWeight: 700,
    background: 'var(--surface2)', color: 'var(--text-2)',
    border: '1px solid var(--border)', borderRadius: 4,
    fontFamily: 'monospace', whiteSpace: 'nowrap',
    lineHeight: 1.6,
};

export default POS;
