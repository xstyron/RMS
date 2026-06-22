import React, { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import useStore from '../store/useStore';
import { Download, Printer, BarChart3, RefreshCw, Building2, TrendingUp, CreditCard, Wallet, Smartphone } from 'lucide-react';

/* ── Helpers ─────────────────────────────────────────────────────── */
const fmt = (n) =>
    '₹' + parseFloat(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d) =>
    new Date(d).toLocaleString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
    });

const todayStr = () => new Date().toISOString().slice(0, 10);

const METHOD_LABEL = { cash: 'Cash', upi: 'UPI', card: 'Card' };
const METHOD_BADGE  = { cash: 'badge-green', upi: 'badge-blue', card: 'badge-orange' };

/* ── Component ───────────────────────────────────────────────────── */
const CollectionReport = () => {
    const { user } = useStore();
    const isSuperAdmin = user?.role === 'superadmin';

    /* Filter state */
    const [tenants,         setTenants]         = useState([]);
    const [selectedTenant,  setSelectedTenant]  = useState('all');
    const [dateType,        setDateType]        = useState('today');
    const [dateFrom,        setDateFrom]        = useState(todayStr());
    const [dateTo,          setDateTo]          = useState(todayStr());
    const [dateOn,          setDateOn]          = useState(todayStr());

    /* Report state */
    const [report,    setReport]    = useState(null);
    const [loading,   setLoading]   = useState(false);
    const [error,     setError]     = useState('');
    const [hasLoaded, setHasLoaded] = useState(false);
    const firstLoad = useRef(true);

    /* Load tenant list for superadmin */
    useEffect(() => {
        if (isSuperAdmin) {
            api.get('/tenants').then(r => setTenants(r.data)).catch(console.error);
        }
        fetchReport(); // Auto-load today on mount
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    /* ── Fetch ──────────────────────────────────────────────────── */
    const fetchReport = async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({ date_type: dateType });

            if (isSuperAdmin && selectedTenant && selectedTenant !== 'all') {
                params.append('tenant_id', selectedTenant);
            }
            if (dateType === 'range') {
                if (!dateFrom || !dateTo) { setError('Please select both dates.'); setLoading(false); return; }
                if (dateFrom > dateTo)    { setError('"From" date cannot be after "To" date.'); setLoading(false); return; }
                params.append('date_from', dateFrom);
                params.append('date_to',   dateTo);
            } else if (dateType === 'specific') {
                if (!dateOn) { setError('Please select a date.'); setLoading(false); return; }
                params.append('date_on', dateOn);
            }

            const { data } = await api.get(`/reports/collection?${params}`);
            setReport(data);
            setHasLoaded(true);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to generate report. Please try again.');
        } finally {
            setLoading(false);
            firstLoad.current = false;
        }
    };

    const handleGenerate = (e) => { e.preventDefault(); fetchReport(); };

    /* ── Export CSV ─────────────────────────────────────────────── */
    const exportCSV = () => {
        if (!report?.orders?.length) return;
        const cols = ['Order #', 'Restaurant', 'Date & Time', 'Type', 'Table', 'Waiter',
                      'Subtotal', 'Tax', 'Service Charge', 'Discount', 'Grand Total', 'Payment Method', 'Paid Amount'];
        const rows = report.orders.map(o => [
            o.order_id, o.restaurant_name || '-', fmtDate(o.paid_at),
            (o.order_type || '').replace('_', '-'), o.table_number || '-', o.waiter_name || '-',
            o.subtotal, o.total_tax, o.service_charge, o.discount,
            o.grand_total, METHOD_LABEL[o.payment_method] || o.payment_method, o.paid_amount,
        ]);
        const csv = [cols, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = `collection_report_${todayStr()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    /* ── Derived values ─────────────────────────────────────────── */
    const total    = parseFloat(report?.summary?.total_collection || 0);
    const cash     = parseFloat(report?.summary?.cash_total || 0);
    const upi      = parseFloat(report?.summary?.upi_total  || 0);
    const card     = parseFloat(report?.summary?.card_total || 0);
    const orders   = parseInt(report?.summary?.total_orders || 0, 10);

    const cashPct  = total > 0 ? (cash / total * 100) : 0;
    const upiPct   = total > 0 ? (upi  / total * 100) : 0;
    const cardPct  = total > 0 ? (card / total * 100) : 0;

    const dateRangeLabel = () => {
        if (dateType === 'today')    return 'Today';
        if (dateType === 'specific') return new Date(dateOn + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const f = new Date(dateFrom + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        const t = new Date(dateTo   + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        return `${f} – ${t}`;
    };

    /* tfoot totals */
    const tfSubtotal = (report?.orders || []).reduce((s, o) => s + parseFloat(o.subtotal  || 0), 0);
    const tfTax      = (report?.orders || []).reduce((s, o) => s + parseFloat(o.total_tax || 0), 0);
    const tfSC       = (report?.orders || []).reduce((s, o) => s + parseFloat(o.service_charge || 0), 0);
    const tfDisc     = (report?.orders || []).reduce((s, o) => s + parseFloat(o.discount  || 0), 0);

    /* ── Render ─────────────────────────────────────────────────── */
    return (
        <>
            {/* ── Print-only report header ── */}
            <div className="print-report-header">
                <div style={{ borderBottom: '2px solid #000', paddingBottom: 12, marginBottom: 16 }}>
                    <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Restro POS — Collection Report</h1>
                    <p style={{ fontSize: 13, margin: '4px 0 0', color: '#555' }}>
                        Period: {dateRangeLabel()} &nbsp;|&nbsp; Generated: {new Date().toLocaleString('en-IN')}
                        {isSuperAdmin && selectedTenant !== 'all' && report && (
                            <> &nbsp;|&nbsp; Restaurant: {tenants.find(t => String(t.id) === String(selectedTenant))?.name || '—'}</>
                        )}
                    </p>
                </div>
                {hasLoaded && (
                    <div style={{ display: 'flex', gap: 20, marginBottom: 16, flexWrap: 'wrap' }}>
                        {[
                            ['Total Collection', fmt(total)],
                            ['Total Orders', orders],
                            [`Cash (${cashPct.toFixed(1)}%)`, fmt(cash)],
                            [`UPI (${upiPct.toFixed(1)}%)`,  fmt(upi)],
                            [`Card (${cardPct.toFixed(1)}%)`, fmt(card)],
                        ].map(([label, value]) => (
                            <div key={label} style={{ border: '1px solid #ccc', borderRadius: 6, padding: '8px 14px', minWidth: 130 }}>
                                <div style={{ fontSize: 11, color: '#666', fontWeight: 700, textTransform: 'uppercase' }}>{label}</div>
                                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{value}</div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ── Page header (screen only) ── */}
            <div className="page-header no-print">
                <div className="flex-center gap-8">
                    <BarChart3 size={20} color="var(--primary)" />
                    <h1>Collection Report</h1>
                </div>
                <div className="flex-center gap-8">
                    <button className="btn btn-ghost btn-sm" onClick={() => window.print()}>
                        <Printer size={14} /> Print
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={exportCSV} disabled={!report?.orders?.length}>
                        <Download size={14} /> Export CSV
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={fetchReport} disabled={loading}>
                        <RefreshCw size={14} className={loading ? 'spin' : ''} />
                        {loading ? 'Loading…' : 'Refresh'}
                    </button>
                </div>
            </div>

            <div className="page-body">

                {/* ── Filter bar ── */}
                <form className="report-filter-bar no-print" onSubmit={handleGenerate}>
                    <div className="report-filter-row">

                        {/* Restaurant selector (superadmin only) */}
                        {isSuperAdmin && (
                            <div className="report-filter-group">
                                <span className="report-filter-label">
                                    <Building2 size={11} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                                    Restaurant
                                </span>
                                <select
                                    className="form-control"
                                    style={{ minWidth: 200 }}
                                    value={selectedTenant}
                                    onChange={e => setSelectedTenant(e.target.value)}
                                >
                                    <option value="all">All Restaurants</option>
                                    {tenants.map(t => (
                                        <option key={t.id} value={t.id}>{t.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Date type selector */}
                        <div className="report-filter-group">
                            <span className="report-filter-label">Date Filter</span>
                            <div className="report-date-type-tabs">
                                {[['today', 'Today'], ['specific', 'Specific Date'], ['range', 'Date Range']].map(([val, lbl]) => (
                                    <button
                                        key={val}
                                        type="button"
                                        className={`report-date-tab${dateType === val ? ' active' : ''}`}
                                        onClick={() => setDateType(val)}
                                    >{lbl}</button>
                                ))}
                            </div>
                        </div>

                        {/* Specific date */}
                        {dateType === 'specific' && (
                            <div className="report-filter-group">
                                <span className="report-filter-label">Date</span>
                                <input
                                    type="date"
                                    className="form-control"
                                    value={dateOn}
                                    max={todayStr()}
                                    onChange={e => setDateOn(e.target.value)}
                                    required
                                />
                            </div>
                        )}

                        {/* Date range */}
                        {dateType === 'range' && (
                            <>
                                <div className="report-filter-group">
                                    <span className="report-filter-label">From</span>
                                    <input
                                        type="date"
                                        className="form-control"
                                        value={dateFrom}
                                        max={dateTo || todayStr()}
                                        onChange={e => setDateFrom(e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="report-filter-group">
                                    <span className="report-filter-label">To</span>
                                    <input
                                        type="date"
                                        className="form-control"
                                        value={dateTo}
                                        min={dateFrom}
                                        max={todayStr()}
                                        onChange={e => setDateTo(e.target.value)}
                                        required
                                    />
                                </div>
                            </>
                        )}

                        <div className="report-filter-group">
                            <span className="report-filter-label">&nbsp;</span>
                            <button type="submit" className="btn btn-primary" disabled={loading}>
                                {loading ? 'Generating…' : 'Generate Report'}
                            </button>
                        </div>
                    </div>
                </form>

                {/* Error */}
                {error && <div className="alert alert-error no-print">{error}</div>}

                {/* Initial loading */}
                {!hasLoaded && loading && (
                    <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-3)' }}>
                        <BarChart3 size={36} style={{ opacity: .3, marginBottom: 12 }} />
                        <p>Generating report…</p>
                    </div>
                )}

                {/* ── Report content ── */}
                {hasLoaded && (
                    <>
                        {/* Summary Cards */}
                        <div className="collection-summary-grid">

                            {/* Grand total */}
                            <div className="collection-total-card">
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                    <div>
                                        <div className="stat-card-label" style={{ color: 'white', opacity: .8, marginBottom: 6 }}>
                                            Total Collection
                                        </div>
                                        <div style={{ fontSize: 34, fontWeight: 900, color: 'white', letterSpacing: '-1px' }}>
                                            {fmt(total)}
                                        </div>
                                        <div style={{ fontSize: 12, color: 'rgba(255,255,255,.75)', marginTop: 4 }}>
                                            {orders} paid orders · {dateRangeLabel()}
                                        </div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,.15)', borderRadius: 12, padding: 10 }}>
                                        <TrendingUp size={24} color="white" />
                                    </div>
                                </div>

                                {total > 0 && (
                                    <div style={{ marginTop: 18 }}>
                                        <div className="collection-payment-bar">
                                            <div className="collection-payment-bar-cash" style={{ width: `${cashPct}%` }} title={`Cash: ${cashPct.toFixed(1)}%`} />
                                            <div className="collection-payment-bar-upi"  style={{ width: `${upiPct}%`  }} title={`UPI: ${upiPct.toFixed(1)}%`}  />
                                            <div className="collection-payment-bar-card" style={{ width: `${cardPct}%` }} title={`Card: ${cardPct.toFixed(1)}%`} />
                                        </div>
                                        <div className="collection-payment-legend">
                                            {[['Cash', '#52c41a', cashPct], ['UPI', '#91caff', upiPct], ['Card', '#ffd666', cardPct]].map(([lbl, clr, pct]) => (
                                                <span key={lbl} className="collection-legend-item">
                                                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: clr, flexShrink: 0, display: 'inline-block' }} />
                                                    {lbl} {pct.toFixed(1)}%
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Orders */}
                            <div className="stat-card" style={{ background: 'var(--surface)', borderColor: 'var(--border)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                <div className="stat-card-label" style={{ color: 'var(--text-3)' }}>Total Orders</div>
                                <div className="stat-card-value" style={{ color: 'var(--text)', fontSize: 30 }}>{orders}</div>
                                <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Paid transactions</div>
                            </div>

                            {/* Cash */}
                            <div className="stat-card stat-green" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                <div className="flex-between">
                                    <div className="stat-card-label"><Wallet size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />Cash</div>
                                    <span style={{ fontSize: 11, opacity: .7 }}>{cashPct.toFixed(1)}%</span>
                                </div>
                                <div className="stat-card-value">{fmt(cash)}</div>
                                <div style={{ height: 4, background: 'rgba(0,0,0,.08)', borderRadius: 2, marginTop: 8, overflow: 'hidden' }}>
                                    <div style={{ height: '100%', width: `${cashPct}%`, background: 'currentColor', borderRadius: 2, transition: 'width .4s' }} />
                                </div>
                            </div>

                            {/* UPI */}
                            <div className="stat-card stat-blue" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                <div className="flex-between">
                                    <div className="stat-card-label"><Smartphone size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />UPI</div>
                                    <span style={{ fontSize: 11, opacity: .7 }}>{upiPct.toFixed(1)}%</span>
                                </div>
                                <div className="stat-card-value">{fmt(upi)}</div>
                                <div style={{ height: 4, background: 'rgba(0,0,0,.08)', borderRadius: 2, marginTop: 8, overflow: 'hidden' }}>
                                    <div style={{ height: '100%', width: `${upiPct}%`, background: 'currentColor', borderRadius: 2, transition: 'width .4s' }} />
                                </div>
                            </div>

                            {/* Card */}
                            <div className="stat-card stat-orange" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                <div className="flex-between">
                                    <div className="stat-card-label"><CreditCard size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />Card</div>
                                    <span style={{ fontSize: 11, opacity: .7 }}>{cardPct.toFixed(1)}%</span>
                                </div>
                                <div className="stat-card-value">{fmt(card)}</div>
                                <div style={{ height: 4, background: 'rgba(0,0,0,.08)', borderRadius: 2, marginTop: 8, overflow: 'hidden' }}>
                                    <div style={{ height: '100%', width: `${cardPct}%`, background: 'currentColor', borderRadius: 2, transition: 'width .4s' }} />
                                </div>
                            </div>
                        </div>

                        {/* Detail table */}
                        <div className="card card-table">
                            <div className="card-body" style={{ borderBottom: '1px solid var(--border)', paddingTop: 14, paddingBottom: 12 }}>
                                <div className="flex-between">
                                    <h2 style={{ fontSize: 15, fontWeight: 700 }}>Transaction Details</h2>
                                    <span style={{ fontSize: 12, color: 'var(--text-3)' }}>
                                        {(report.orders || []).length} records
                                        {(report.orders || []).length === 500 && ' (limit: 500)'}
                                    </span>
                                </div>
                            </div>

                            {(!report.orders || report.orders.length === 0) ? (
                                <div className="empty-state">
                                    <BarChart3 size={40} />
                                    <p>No transactions found for the selected period.</p>
                                    <p style={{ fontSize: 12 }}>Try changing the date filter or restaurant.</p>
                                </div>
                            ) : (
                                <div style={{ overflowX: 'auto' }}>
                                    <table className="data-table">
                                        <thead>
                                            <tr>
                                                <th>#</th>
                                                {isSuperAdmin && <th>Restaurant</th>}
                                                <th>Date &amp; Time</th>
                                                <th>Type</th>
                                                <th>Table / Waiter</th>
                                                <th style={{ textAlign: 'right' }}>Subtotal</th>
                                                <th style={{ textAlign: 'right' }}>Tax</th>
                                                <th style={{ textAlign: 'right' }}>Discount</th>
                                                <th style={{ textAlign: 'right' }}>Total</th>
                                                <th style={{ textAlign: 'center' }}>Method</th>
                                                <th style={{ textAlign: 'right' }}>Paid</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {report.orders.map(o => (
                                                <tr key={o.payment_id}>
                                                    <td><strong>#{o.order_id}</strong></td>
                                                    {isSuperAdmin && (
                                                        <td>
                                                            <div className="flex-center gap-8">
                                                                <div style={{ width: 26, height: 26, background: 'var(--primary-light)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', fontWeight: 700, fontSize: 12, flexShrink: 0 }}>
                                                                    {(o.restaurant_name || '?').charAt(0).toUpperCase()}
                                                                </div>
                                                                <span style={{ fontWeight: 600, fontSize: 13 }}>{o.restaurant_name}</span>
                                                            </div>
                                                        </td>
                                                    )}
                                                    <td className="text-muted" style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{fmtDate(o.paid_at)}</td>
                                                    <td style={{ textTransform: 'capitalize', fontSize: 12 }}>{(o.order_type || '').replace('_', '-')}</td>
                                                    <td style={{ fontSize: 12 }}>
                                                        {o.table_number ? <strong>T: {o.table_number}</strong> : <span className="text-muted">—</span>}
                                                        {o.waiter_name  ? <span className="text-muted"> · {o.waiter_name}</span> : null}
                                                    </td>
                                                    <td style={{ textAlign: 'right' }}>{fmt(o.subtotal)}</td>
                                                    <td style={{ textAlign: 'right' }} className="text-muted">{fmt(o.total_tax)}</td>
                                                    <td style={{ textAlign: 'right' }} className="text-muted">{fmt(o.discount)}</td>
                                                    <td style={{ textAlign: 'right' }}><strong>{fmt(o.grand_total)}</strong></td>
                                                    <td style={{ textAlign: 'center' }}>
                                                        <span className={`badge ${METHOD_BADGE[o.payment_method] || 'badge-gray'}`}>
                                                            {METHOD_LABEL[o.payment_method] || o.payment_method}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: 'right' }}><strong style={{ color: 'var(--success)' }}>{fmt(o.paid_amount)}</strong></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot>
                                            <tr style={{ background: 'var(--surface2)', borderTop: '2px solid var(--border)' }}>
                                                <td colSpan={isSuperAdmin ? 5 : 4} style={{ padding: '12px 16px', textAlign: 'right', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.5px', color: 'var(--text-3)', fontWeight: 700 }}>
                                                    Totals ({orders} orders)
                                                </td>
                                                <td style={{ padding: '12px 16px', fontWeight: 700, textAlign: 'right' }}>{fmt(tfSubtotal)}</td>
                                                <td style={{ padding: '12px 16px', fontWeight: 700, textAlign: 'right', color: 'var(--text-3)' }}>{fmt(tfTax)}</td>
                                                <td style={{ padding: '12px 16px', fontWeight: 700, textAlign: 'right', color: 'var(--text-3)' }}>{fmt(tfDisc)}</td>
                                                <td style={{ padding: '12px 16px', fontWeight: 800, textAlign: 'right' }}>{fmt(total)}</td>
                                                <td style={{ padding: '12px 16px' }} />
                                                <td style={{ padding: '12px 16px', fontWeight: 800, textAlign: 'right', color: 'var(--success)' }}>{fmt(total)}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </>
    );
};

export default CollectionReport;
