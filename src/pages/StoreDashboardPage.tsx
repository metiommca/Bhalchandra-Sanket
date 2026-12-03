import React, { useEffect, useState } from 'react';
import { Modal } from '../components/Modal.tsx';
import type { StoreRoute } from '../components/StoreShell.tsx';
import type { Medicine, StoreDashboardData, UserAccount } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';
import { downloadFinancialReportPDF, downloadInvoicePDF, formatINR } from '../utils/pdf.ts';

interface StoreDashboardPageProps {
  user: UserAccount;
  searchQuery: string;
  onNavigate: (route: StoreRoute, prefill?: { medicineId?: string; batchId?: string }) => void;
  onAlertsCountChange: (count: number) => void;
  receiveModalOpen: boolean;
  onCloseReceiveModal: () => void;
}

export function StoreDashboardPage({
  user,
  searchQuery,
  onNavigate,
  onAlertsCountChange,
  receiveModalOpen,
  onCloseReceiveModal,
}: StoreDashboardPageProps) {
  const [period, setPeriod] = useState<'today' | '7d' | 'month'>('today');
  const [activeTab, setActiveTab] = useState<'alerts' | 'sales' | 'pos'>('alerts');
  const [alertFilter, setAlertFilter] = useState<'all' | 'expiring' | 'low-stock' | 'quarantined'>('all');
  const [data, setData] = useState<StoreDashboardData | null>(null);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Reconcile Modal
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [countedCashInput, setCountedCashInput] = useState('');
  const [reconcileSaving, setReconcileSaving] = useState(false);

  // Receive Batch Modal Form
  const [receiveForm, setReceiveForm] = useState({
    medicineId: '',
    batchCode: '',
    expiryDate: '2027-08-30',
    costPrice: '',
    quantity: '',
  });

  const loadDashboard = async (selectedPeriod = period) => {
    setLoading(true);
    setError(null);
    try {
      const [dash, medsRes] = await Promise.all([
        apiRequest<StoreDashboardData>(`/api/store/dashboard?period=${selectedPeriod}`),
        apiRequest<{ medicines: Medicine[] }>('/api/store/medicines'),
      ]);
      setData(dash);
      setMedicines(medsRes.medicines);
      onAlertsCountChange(dash.alerts.length);
      setCountedCashInput(String(dash.dailyLedger.cashInDrawer));
      if (!receiveForm.medicineId && medsRes.medicines.length > 0) {
        setReceiveForm((prev) => ({
          ...prev,
          medicineId: medsRes.medicines[0].id,
          costPrice: String(Math.round(medsRes.medicines[0].mrp * 0.72)),
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load store dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard(period);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const handleDisposeQuarantined = async (batchId: string, batchCode: string) => {
    setActionMsg(null);
    try {
      await apiRequest(`/api/store/batches/${encodeURIComponent(batchId)}/dispose`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Disposed from dashboard expiry alert queue' }),
      });
      setActionMsg(`Batch ${batchCode} safely disposed and logged in movement ledger.`);
      await loadDashboard(period);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to dispose batch.');
    }
  };

  const handleReconcileDay = async (e: React.FormEvent) => {
    e.preventDefault();
    setReconcileSaving(true);
    setError(null);
    try {
      await apiRequest('/api/store/finance/daily-close', {
        method: 'POST',
        body: JSON.stringify({ countedCash: Number(countedCashInput) }),
      });
      setReconcileOpen(false);
      setActionMsg('Daily closing ledger reconciled and audit-logged.');
      await loadDashboard(period);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reconcile day.');
    } finally {
      setReconcileSaving(false);
    }
  };

  const handleDirectReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/store/batches/receive', {
        method: 'POST',
        body: JSON.stringify({
          medicineId: receiveForm.medicineId,
          batchCode: receiveForm.batchCode,
          expiryDate: receiveForm.expiryDate,
          costPrice: Number(receiveForm.costPrice),
          quantity: Number(receiveForm.quantity),
        }),
      });
      onCloseReceiveModal();
      setReceiveForm((prev) => ({ ...prev, batchCode: '', quantity: '' }));
      setActionMsg('New batch received into store ledger.');
      await loadDashboard(period);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to receive batch.');
    }
  };

  const handleExportDailyPdf = () => {
    if (!data) return;
    downloadFinancialReportPDF({
      title: 'Daily Store Closing Report',
      periodLabel: '03 Dec 2026 (Shift 1)',
      store: data.store,
      netSalesExTax: data.dailyLedger.cashInDrawer + data.dailyLedger.confirmedUpi,
      cogs: data.recentSales
        .filter((s) => s.createdAt.slice(0, 10) === '2026-12-03')
        .reduce((acc, s) => acc + s.cogsTotal, 0),
      operatingExpenses: data.dailyLedger.paidExpenses,
      netProfit:
        data.dailyLedger.cashInDrawer +
        data.dailyLedger.confirmedUpi -
        data.dailyLedger.paidExpenses,
      expenses: [],
      dailyClose: data.dailyLedger.latestClose,
    });
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <div className="h-12 w-72 bg-light-surface-container-low rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-light-surface-container-low rounded animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-light-error-container text-light-on-error-container rounded p-gutter-lg">
        {error || 'Unable to load store operations.'}
      </div>
    );
  }

  const q = searchQuery.trim().toLowerCase();
  const filteredAlerts = data.alerts.filter((a) => {
    if (alertFilter !== 'all' && a.category !== alertFilter) return false;
    if (q && !`${a.medicineName} ${a.batchCode} ${a.statusLabel}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const expiringCount = data.alerts.filter((a) => a.category === 'expiring').length;
  const lowStockCount = data.alerts.filter((a) => a.category === 'low-stock').length;
  const quarantinedCount = data.alerts.filter((a) => a.category === 'quarantined').length;

  return (
    <>
      {/* Page Heading & Period Filter */}
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Store operations overview
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Live FEFO batch health, counter billing totals, and daily ledger status for{' '}
            {data.store.name}.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7 days' },
              { id: 'month', label: 'This month' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                period === p.id
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              <span className="font-label text-label-md">{p.label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-light-error-container text-light-on-error-container rounded p-3 text-body-sm">
          {error}
        </div>
      )}
      {actionMsg && (
        <div className="bg-success-container text-on-success-container rounded p-3 text-body-sm flex items-center justify-between">
          <span>{actionMsg}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="font-label text-label-sm underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4-Column Financial & Stock Pulse */}
      <section
        aria-label="Key store metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              {period === 'today' ? "Today's net sales" : 'Period net sales'}
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              payments
            </span>
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {formatINR(data.kpis.netSales)}
            </p>
            <p className="font-body text-body-sm text-success mt-1">
              {data.kpis.billCount} bills • {data.kpis.expiredSales} expired sales
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              Recorded expenses
            </h2>
            <span
              className="material-symbols-outlined text-[20px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              receipt
            </span>
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {formatINR(data.kpis.recordedExpenses)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {data.kpis.expenseCount} categorized entries
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              Expiring &lt; 30 days
            </h2>
            <span className="material-symbols-outlined text-[20px] text-warning" aria-hidden="true">
              schedule
            </span>
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {data.kpis.expiringBatchCount} batches
            </p>
            <p className="font-body text-body-sm text-warning mt-1">
              {data.kpis.quarantinedBatchCount} quarantined{' '}
              {data.kpis.quarantinedBatchCount === 1 ? 'batch' : 'batches'}
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              Low-stock alerts
            </h2>
            <span
              className="material-symbols-outlined text-[20px] text-light-secondary"
              aria-hidden="true"
            >
              warning
            </span>
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {data.kpis.lowStockSkuCount} SKUs
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Below store reorder level
            </p>
          </div>
        </article>
      </section>

      {/* Tabbed Ledger & Stock Matrix + Daily Reconciliation Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left 8 Columns: Tabbed Workspace */}
        <section className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-3">
            <div role="tablist" aria-label="Operational queues" className="flex items-center gap-gutter-sm">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'alerts'}
                onClick={() => setActiveTab('alerts')}
                className={`px-3 py-1.5 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                  activeTab === 'alerts'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                <span className="font-label text-label-lg">Batch alerts</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'sales'}
                onClick={() => setActiveTab('sales')}
                className={`px-3 py-1.5 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                  activeTab === 'sales'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                <span className="font-label text-label-lg">Counter sales</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'pos'}
                onClick={() => setActiveTab('pos')}
                className={`px-3 py-1.5 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                  activeTab === 'pos'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                <span className="font-label text-label-lg">Purchase orders</span>
              </button>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              FEFO priority enforced
            </span>
          </div>

          {/* Panel 1: Batch & Expiry Alerts */}
          {activeTab === 'alerts' && (
            <div role="tabpanel" className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center gap-gutter-sm" role="group" aria-label="Filter batch alerts">
                {[
                  { id: 'all', label: `All alerts (${data.alerts.length})` },
                  { id: 'expiring', label: `Expiring <30d (${expiringCount})` },
                  { id: 'low-stock', label: `Low stock (${lowStockCount})` },
                  { id: 'quarantined', label: `Quarantined (${quarantinedCount})` },
                ].map((chip) => {
                  const selected = alertFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() =>
                        setAlertFilter(chip.id as 'all' | 'expiring' | 'low-stock' | 'quarantined')
                      }
                      className={`px-3 py-1 rounded-full transition-colors duration-100 whitespace-nowrap ${
                        selected
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container'
                      }`}
                    >
                      <span className="font-label text-label-md">{chip.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Medicine</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Batch</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Expiry</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                        <span className="font-label text-label-md">Stock</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Status</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                        <span className="font-label text-label-md">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {filteredAlerts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 px-3 text-center font-body text-body-md text-light-on-surface-variant">
                          No alerts match this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredAlerts.map((row) => (
                        <tr key={row.id} className="hover:bg-light-surface-container-low transition-colors duration-100">
                          <td className="py-3.5 px-3">
                            <span className="font-body text-body-md text-light-on-surface">
                              {row.medicineName}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-mono text-mono-sm text-light-on-surface-variant">
                              {row.batchCode}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 tabular-nums">
                            <span
                              className={`font-body text-body-md ${
                                row.category === 'quarantined' ? 'text-light-error' : 'text-light-on-surface'
                              }`}
                            >
                              {row.expiryDate}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right tabular-nums">
                            <span
                              className={`font-mono text-mono-md ${
                                row.category === 'low-stock' ? 'text-warning' : 'text-light-on-surface'
                              }`}
                            >
                              {row.stock}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            {row.category === 'quarantined' ? (
                              <span
                                role="status"
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container"
                              >
                                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                  block
                                </span>
                                <span className="font-label text-label-sm">{row.statusLabel}</span>
                              </span>
                            ) : (
                              <span
                                role="status"
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container"
                              >
                                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                  {row.category === 'expiring' ? 'schedule' : 'inventory'}
                                </span>
                                <span className="font-label text-label-sm">{row.statusLabel}</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            {row.category === 'expiring' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate('billing', {
                                    medicineId: row.medicineId,
                                    batchId: row.batchId,
                                  })
                                }
                                className="text-light-primary hover:underline font-label text-label-md"
                              >
                                FEFO
                              </button>
                            )}
                            {row.category === 'quarantined' && (
                              <button
                                type="button"
                                onClick={() => handleDisposeQuarantined(row.batchId, row.batchCode)}
                                className="text-light-error hover:underline font-label text-label-md"
                              >
                                Dispose
                              </button>
                            )}
                            {row.category === 'low-stock' && (
                              <button
                                type="button"
                                onClick={() => onNavigate('purchases', { medicineId: row.medicineId })}
                                className="text-light-primary hover:underline font-label text-label-md"
                              >
                                Reorder
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Panel 2: Counter Sales */}
          {activeTab === 'sales' && (
            <div role="tabpanel" className="flex flex-col gap-gutter-md">
              <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Invoice</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Time</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Payment</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                        <span className="font-label text-label-md">Total</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                        <span className="font-label text-label-md">PDF</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {data.recentSales.slice(0, 8).map((sale) => (
                      <tr key={sale.id} className="hover:bg-light-surface-container-low">
                        <td className="py-3.5 px-3">
                          <span className="font-mono text-mono-sm">{sale.id}</span>
                        </td>
                        <td className="py-3.5 px-3 tabular-nums">
                          <span className="font-body text-body-md">
                            {new Date(sale.createdAt).toLocaleTimeString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            })}{' '}
                            IST
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="font-body text-body-md">
                            {sale.paymentMethod === 'UPI' ? 'UPI (Confirmed)' : 'Cash'}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums">
                          <span className="font-mono text-mono-md">{formatINR(sale.totalAmount)}</span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => downloadInvoicePDF(sale, data.store)}
                            aria-label={`Download PDF invoice ${sale.id}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-light-outline-variant hover:bg-light-surface-container-low"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              download
                            </span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Panel 3: Pending Purchase Orders */}
          {activeTab === 'pos' && (
            <div role="tabpanel" className="flex flex-col gap-gutter-md">
              <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">PO ID</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Supplier</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                        <span className="font-label text-label-md">Status</span>
                      </th>
                      <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                        <span className="font-label text-label-md">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {data.pendingPOs.map((po) => (
                      <tr key={po.id} className="hover:bg-light-surface-container-low">
                        <td className="py-3.5 px-3">
                          <span className="font-mono text-mono-sm">{po.id}</span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="font-body text-body-md">{po.supplierName}</span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                            <span className="font-label text-label-sm capitalize">
                              {po.status === 'partial' ? 'Partial receipt' : po.status}
                            </span>
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => onNavigate('purchases')}
                            className="text-light-primary hover:underline font-label text-label-md"
                          >
                            Receive
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Right 4 Columns: Daily Closing & Reconciliation */}
        <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-sm">
              <div>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Daily closing ledger
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  03 Dec 2026 • Shift 1
                </p>
              </div>
              <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
                fact_check
              </span>
            </header>

            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Cash in drawer
                </span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {formatINR(data.dailyLedger.cashInDrawer)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Confirmed UPI
                </span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {formatINR(data.dailyLedger.confirmedUpi)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Paid expenses
                </span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  -{formatINR(data.dailyLedger.paidExpenses)}
                </span>
              </div>
              <div className="bg-light-surface-container-low rounded-sm p-3 flex items-center justify-between">
                <span className="font-label text-label-lg text-light-on-surface">
                  Ledger variance
                </span>
                <span
                  className={`font-mono text-mono-md tabular-nums ${
                    data.dailyLedger.variance === 0 ? 'text-success' : 'text-warning'
                  }`}
                >
                  {formatINR(data.dailyLedger.variance)}
                </span>
              </div>
            </div>

            {data.dailyLedger.latestClose && (
              <p className="font-body text-body-sm text-success">
                Closed by {data.dailyLedger.latestClose.closedBy} • Counted cash{' '}
                {formatINR(data.dailyLedger.latestClose.countedCash)}
              </p>
            )}

            <footer className="flex flex-col gap-gutter-sm pt-2">
              {user.role === 'owner' && (
                <button
                  type="button"
                  onClick={() => setReconcileOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-100"
                >
                  <span className="font-label text-label-lg">Reconcile &amp; close day</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportDailyPdf}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-100"
              >
                <span className="font-label text-label-lg">Export daily PDF</span>
              </button>
            </footer>
          </article>
        </aside>
      </div>

      {/* Daily Reconciliation Modal */}
      <Modal
        open={reconcileOpen}
        onClose={() => setReconcileOpen(false)}
        title="Reconcile & close daily ledger"
        subtitle="Compare expected drawer cash against physical count. Close action is audit-logged."
      >
        <form onSubmit={handleReconcileDay} className="flex flex-col gap-4">
          <div className="bg-light-surface-container-low rounded-sm p-3 flex flex-col gap-2">
            <div className="flex justify-between text-body-md">
              <span className="text-light-on-surface-variant">Expected cash in drawer</span>
              <span className="font-mono tabular-nums">
                {formatINR(data.dailyLedger.cashInDrawer)}
              </span>
            </div>
            <div className="flex justify-between text-body-md">
              <span className="text-light-on-surface-variant">Confirmed UPI total</span>
              <span className="font-mono tabular-nums">
                {formatINR(data.dailyLedger.confirmedUpi)}
              </span>
            </div>
          </div>

          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Physical counted cash (INR)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={countedCashInput}
              onChange={(e) => setCountedCashInput(e.target.value)}
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md tabular-nums"
            />
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Calculated variance:{' '}
              <span className="font-mono tabular-nums">
                {formatINR((Number(countedCashInput) || 0) - data.dailyLedger.cashInDrawer)}
              </span>
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReconcileOpen(false)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reconcileSaving}
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              {reconcileSaving ? 'Closing...' : 'Confirm day close'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Receive Batch Modal */}
      <Modal
        open={receiveModalOpen}
        onClose={onCloseReceiveModal}
        title="Receive stock batch"
        subtitle="Add incoming delivery directly to batch inventory and append to the stock ledger."
      >
        <form onSubmit={handleDirectReceive} className="flex flex-col gap-3">
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Medicine
            </label>
            <select
              value={receiveForm.medicineId}
              onChange={(e) => {
                const med = medicines.find((m) => m.id === e.target.value);
                setReceiveForm({
                  ...receiveForm,
                  medicineId: e.target.value,
                  costPrice: med ? String(Math.round(med.mrp * 0.72)) : receiveForm.costPrice,
                });
              }}
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            >
              {medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.form})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Batch code
              </label>
              <input
                required
                value={receiveForm.batchCode}
                onChange={(e) => setReceiveForm({ ...receiveForm, batchCode: e.target.value })}
                placeholder="e.g., MET-2711A"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Expiry date
              </label>
              <input
                type="date"
                required
                value={receiveForm.expiryDate}
                onChange={(e) => setReceiveForm({ ...receiveForm, expiryDate: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Unit cost (INR)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={receiveForm.costPrice}
                onChange={(e) => setReceiveForm({ ...receiveForm, costPrice: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Received quantity
              </label>
              <input
                type="number"
                min="1"
                required
                value={receiveForm.quantity}
                onChange={(e) => setReceiveForm({ ...receiveForm, quantity: e.target.value })}
                placeholder="100"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCloseReceiveModal}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              Post batch receipt
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
