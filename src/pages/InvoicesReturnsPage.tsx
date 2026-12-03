import React, { useEffect, useState } from 'react';
import { Modal } from '../components/Modal.tsx';
import type { SaleInvoice, Store, UserAccount } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';
import { downloadInvoicePDF, formatINR } from '../utils/pdf.ts';

interface InvoicesReturnsPageProps {
  user: UserAccount;
  store: Store;
  searchQuery: string;
  onReturnProcessed: () => void;
}

export function InvoicesReturnsPage({
  user,
  store,
  searchQuery,
  onReturnProcessed,
}: InvoicesReturnsPageProps) {
  const [invoices, setInvoices] = useState<SaleInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [returnTarget, setReturnTarget] = useState<SaleInvoice | null>(null);
  const [returnForm, setReturnForm] = useState({ batchId: '', qty: '1', reason: '' });

  const loadInvoices = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ invoices: SaleInvoice[] }>('/api/store/invoices');
      setInvoices(res.invoices);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load invoices.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInvoices();
  }, []);

  const openReturnModal = (inv: SaleInvoice) => {
    const firstItem = inv.items[0];
    setReturnTarget(inv);
    setReturnForm({
      batchId: firstItem?.batchId ?? '',
      qty: '1',
      reason: 'Unopened strip returned within 24h — quarantine pending inspection',
    });
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    setError(null);
    try {
      await apiRequest(`/api/store/invoices/${encodeURIComponent(returnTarget.id)}/return`, {
        method: 'POST',
        body: JSON.stringify({
          batchId: returnForm.batchId,
          qty: Number(returnForm.qty),
          reason: returnForm.reason,
        }),
      });
      setReturnTarget(null);
      setStatusMsg('Sales return processed. Returned units quarantined pending review.');
      onReturnProcessed();
      await loadInvoices();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process return.');
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filtered = invoices.filter(
    (inv) =>
      !q ||
      `${inv.id} ${inv.createdAt} ${inv.paymentMethod} ${inv.customerName}`
        .toLowerCase()
        .includes(q)
  );

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Invoices &amp; sales returns
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Download PDF invoices or process approved returns. Returned units are automatically quarantined for review.
        </p>
      </div>

      {error && (
        <div className="bg-light-error-container text-light-on-error-container rounded p-3 text-body-sm">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="bg-success-container text-on-success-container rounded p-3 text-body-sm flex items-center justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-label text-label-sm underline">
            Dismiss
          </button>
        </div>
      )}

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-lg text-light-on-surface">Committed invoices</h2>
        {loading ? (
          <div className="h-44 bg-light-surface-container-low rounded animate-pulse" />
        ) : (
          <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Invoice</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Timestamp</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Payment</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                    <span className="font-label text-label-md">Total</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Status</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                    <span className="font-label text-label-md">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-light-surface-container-low">
                    <td className="py-3.5 px-3">
                      <span className="font-mono text-mono-sm">{inv.id}</span>
                    </td>
                    <td className="py-3.5 px-3 tabular-nums">
                      <span className="font-body text-body-md">
                        {new Date(inv.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        })}{' '}
                        IST
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="font-body text-body-md">
                        {inv.paymentMethod === 'UPI' ? 'UPI (Confirmed)' : 'Cash'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      <span className="font-mono text-mono-md">{formatINR(inv.totalAmount)}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      {inv.status === 'completed' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container">
                          <span className="font-label text-label-sm">Completed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                          <span className="font-label text-label-sm">Returned (Quarantined)</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => downloadInvoicePDF(inv, store)}
                        className="text-light-primary hover:underline mr-3 font-label text-label-md"
                      >
                        PDF
                      </button>
                      {inv.status !== 'returned_quarantined' && (
                        <button
                          type="button"
                          onClick={() => openReturnModal(inv)}
                          className="text-light-on-surface-variant hover:underline font-label text-label-md"
                        >
                          Return
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sales Return Modal */}
      <Modal
        open={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title={`Process return — ${returnTarget?.id ?? ''}`}
        subtitle="Returned stock is quarantined pending review and never auto-restocked into sellable inventory."
      >
        {returnTarget && (
          <form onSubmit={handleReturnSubmit} className="flex flex-col gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Invoice line item
              </label>
              <select
                value={returnForm.batchId}
                onChange={(e) => setReturnForm({ ...returnForm, batchId: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              >
                {returnTarget.items.map((item) => (
                  <option key={item.batchId} value={item.batchId}>
                    {item.medicineName} ({item.batchCode}) — Sold {item.qty}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Return quantity
              </label>
              <input
                type="number"
                min="1"
                required
                value={returnForm.qty}
                onChange={(e) => setReturnForm({ ...returnForm, qty: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Return reason
              </label>
              <input
                required
                value={returnForm.reason}
                onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            {user.role !== 'owner' && !user.permissions.canApproveReturns && (
              <p className="text-body-sm text-light-error">
                Only store owners can approve returns and issue refunds.
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={user.role !== 'owner' && !user.permissions.canApproveReturns}
                className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-50"
              >
                Quarantine return &amp; refund
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
