import React, { useEffect, useState } from 'react';
import { Modal } from '../components/Modal.tsx';
import type { StoreRoute } from '../components/StoreShell.tsx';
import type { Batch, StockMovement, StoreAlertRow, UserAccount } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';
import { formatINR } from '../utils/pdf.ts';

interface BatchInventoryPageProps {
  user: UserAccount;
  searchQuery: string;
  onNavigate: (route: StoreRoute, prefill?: { medicineId?: string; batchId?: string }) => void;
  onAlertsCountChange: (count: number) => void;
  adjustModalTrigger: number;
  addMedModalTrigger: number;
}

export function BatchInventoryPage({
  user,
  searchQuery,
  onNavigate,
  onAlertsCountChange,
  adjustModalTrigger,
  addMedModalTrigger,
}: BatchInventoryPageProps) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [alerts, setAlerts] = useState<StoreAlertRow[]>([]);
  const [filter, setFilter] = useState<'all' | 'expiring' | 'quarantined' | 'ledger'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Adjust Modal
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustBatchId, setAdjustBatchId] = useState('');
  const [adjustDelta, setAdjustDelta] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  // Add Medicine Modal
  const [addMedOpen, setAddMedOpen] = useState(false);
  const [medForm, setMedForm] = useState({
    name: '',
    strength: '',
    form: 'Tablet',
    packSize: '10s',
    barcode: '',
    mrp: '',
    reorderThreshold: '25',
    requiresPrescription: false,
    batchCode: '',
    expiryDate: '2027-08-15',
    costPrice: '',
    quantity: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        batches: Batch[];
        movements: StockMovement[];
        alerts: StoreAlertRow[];
      }>('/api/store/batches');
      setBatches(res.batches);
      setMovements(res.movements);
      setAlerts(res.alerts);
      onAlertsCountChange(res.alerts.length);
      if (!adjustBatchId && res.batches.length > 0) {
        setAdjustBatchId(res.batches[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load batch inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (adjustModalTrigger > 0) setAdjustOpen(true);
  }, [adjustModalTrigger]);

  useEffect(() => {
    if (addMedModalTrigger > 0) setAddMedOpen(true);
  }, [addMedModalTrigger]);

  const alertMap = new Map(alerts.map((a) => [a.batchId, a]));

  const q = searchQuery.trim().toLowerCase();
  const filteredBatches = batches.filter((b) => {
    if (q && !`${b.medicineName} ${b.batchCode} ${b.form}`.toLowerCase().includes(q)) {
      return false;
    }
    const alert = alertMap.get(b.id);
    if (filter === 'expiring') return alert?.category === 'expiring';
    if (filter === 'quarantined') return b.status === 'quarantined';
    return true;
  });

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest(`/api/store/batches/${encodeURIComponent(adjustBatchId)}/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          delta: Number(adjustDelta),
          reason: adjustReason,
        }),
      });
      setAdjustOpen(false);
      setAdjustDelta('');
      setAdjustReason('');
      setStatusMsg('Physical stock adjustment recorded in append-only ledger.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adjustment failed.');
    }
  };

  const handleQuarantine = async (batch: Batch) => {
    setError(null);
    try {
      await apiRequest(`/api/store/batches/${encodeURIComponent(batch.id)}/quarantine`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Quarantined from Batch Inventory console' }),
      });
      setStatusMsg(`Batch ${batch.batchCode} quarantined and excluded from counter billing.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quarantine failed.');
    }
  };

  const handleDispose = async (batch: Batch) => {
    setError(null);
    try {
      await apiRequest(`/api/store/batches/${encodeURIComponent(batch.id)}/dispose`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Disposed quarantined batch' }),
      });
      setStatusMsg(`Quarantined batch ${batch.batchCode} disposed and logged.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dispose failed.');
    }
  };

  const handleAddMedicineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/store/medicines', {
        method: 'POST',
        body: JSON.stringify({
          name: medForm.name,
          strength: medForm.strength,
          form: medForm.form,
          packSize: medForm.packSize,
          barcode: medForm.barcode,
          mrp: Number(medForm.mrp),
          reorderThreshold: Number(medForm.reorderThreshold),
          requiresPrescription: medForm.requiresPrescription,
          initialBatch: medForm.batchCode
            ? {
                batchCode: medForm.batchCode,
                expiryDate: medForm.expiryDate,
                costPrice: Number(medForm.costPrice),
                quantity: Number(medForm.quantity),
              }
            : undefined,
        }),
      });
      setAddMedOpen(false);
      setMedForm({
        name: '',
        strength: '',
        form: 'Tablet',
        packSize: '10s',
        barcode: '',
        mrp: '',
        reorderThreshold: '25',
        requiresPrescription: false,
        batchCode: '',
        expiryDate: '2027-08-15',
        costPrice: '',
        quantity: '',
      });
      setStatusMsg('Catalogue entry and initial batch saved.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create medicine.');
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Batch inventory &amp; expiry
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Append-only stock movement ledger. Every receipt, sale, adjustment, and quarantine is traceable by batch.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {[
            { id: 'all', label: `All batches (${batches.length})` },
            { id: 'expiring', label: 'Expiring <30d' },
            { id: 'quarantined', label: 'Quarantined' },
            { id: 'ledger', label: 'Movement ledger' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`px-3 py-1.5 rounded-full transition-colors duration-100 whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              <span className="font-label text-label-md">{tab.label}</span>
            </button>
          ))}
        </div>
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

      {filter === 'ledger' ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Append-only stock movement ledger
            </h2>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Immutable audit trail
            </span>
          </div>
          <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">Time</th>
                  <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">Medicine</th>
                  <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">Batch</th>
                  <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">Type</th>
                  <th className="py-3 px-3 text-right font-label text-label-md text-light-on-surface-variant">Delta</th>
                  <th className="py-3 px-3 text-right font-label text-label-md text-light-on-surface-variant">Balance</th>
                  <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">Reason / Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-light-surface-container-low">
                    <td className="py-3 px-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {new Date(m.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </td>
                    <td className="py-3 px-3 font-body text-body-md">{m.medicineName}</td>
                    <td className="py-3 px-3 font-mono text-mono-sm">{m.batchCode}</td>
                    <td className="py-3 px-3 font-label text-label-sm">{m.type}</td>
                    <td className="py-3 px-3 text-right font-mono text-mono-md tabular-nums">
                      {m.delta > 0 ? `+${m.delta}` : m.delta}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-mono-md tabular-nums">
                      {m.afterQty}
                    </td>
                    <td className="py-3 px-3 font-body text-body-sm text-light-on-surface-variant">
                      {m.reason} • {m.actorName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          {loading ? (
            <div className="h-48 bg-light-surface-container-low rounded animate-pulse" />
          ) : (
            <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                      <span className="font-label text-label-md">Medicine</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                      <span className="font-label text-label-md">Form</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                      <span className="font-label text-label-md">Batch</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                      <span className="font-label text-label-md">Expiry</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                      <span className="font-label text-label-md">Cost</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                      <span className="font-label text-label-md">Qty</span>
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
                  {filteredBatches.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-3 text-center font-body text-body-md text-light-on-surface-variant">
                        No batches match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredBatches.map((b) => {
                      const alert = alertMap.get(b.id);
                      const isQuarantined = b.status === 'quarantined';
                      const isExpiring = alert?.category === 'expiring';
                      const isLow = alert?.category === 'low-stock';
                      return (
                        <tr key={b.id} className="hover:bg-light-surface-container-low">
                          <td className="py-3.5 px-3">
                            <span className="font-body text-body-md text-light-on-surface">
                              {b.medicineName}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              {b.form}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-mono text-mono-sm text-light-on-surface-variant">
                              {b.batchCode}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 tabular-nums">
                            <span
                              className={`font-body text-body-md ${
                                isQuarantined ? 'text-light-error' : ''
                              }`}
                            >
                              {b.expiryDate}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right tabular-nums">
                            <span className="font-mono text-mono-md">{formatINR(b.costPrice)}</span>
                          </td>
                          <td className="py-3.5 px-3 text-right tabular-nums">
                            <span
                              className={`font-mono text-mono-md ${
                                isLow ? 'text-warning' : ''
                              }`}
                            >
                              {b.quantity}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            {isQuarantined ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container">
                                <span className="font-label text-label-sm">Quarantined</span>
                              </span>
                            ) : isExpiring ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                                <span className="font-label text-label-sm">
                                  {alert?.statusLabel}
                                </span>
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                                <span className="font-label text-label-sm">Low stock</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container">
                                <span className="font-label text-label-sm">
                                  {b.quantity === 0 ? 'Depleted' : 'Available'}
                                </span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap">
                            {isQuarantined ? (
                              <button
                                type="button"
                                onClick={() => handleDispose(b)}
                                className="text-light-error hover:underline font-label text-label-md"
                              >
                                Dispose
                              </button>
                            ) : isExpiring ? (
                              <button
                                type="button"
                                onClick={() => handleQuarantine(b)}
                                className="text-light-error hover:underline font-label text-label-md"
                              >
                                Quarantine
                              </button>
                            ) : isLow ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate('purchases', { medicineId: b.medicineId })
                                }
                                className="text-light-primary hover:underline font-label text-label-md"
                              >
                                Reorder
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustBatchId(b.id);
                                  setAdjustOpen(true);
                                }}
                                className="text-light-primary hover:underline font-label text-label-md"
                              >
                                Adjust
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Physical Stock Adjustment Modal */}
      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Physical stock adjustment"
        subtitle="Authorized adjustment records reason, before/after quantities, and actor. Negative balances are rejected."
      >
        <form onSubmit={handleAdjustSubmit} className="flex flex-col gap-3">
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Batch
            </label>
            <select
              value={adjustBatchId}
              onChange={(e) => setAdjustBatchId(e.target.value)}
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.medicineName} — {b.batchCode} (Current: {b.quantity})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Quantity delta (e.g. -5 for breakage, +10 for count recount)
            </label>
            <input
              type="number"
              required
              value={adjustDelta}
              onChange={(e) => setAdjustDelta(e.target.value)}
              placeholder="-2"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
            />
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Adjustment reason (required for audit log)
            </label>
            <input
              type="text"
              required
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="Physical shelf count variance / damaged strip"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdjustOpen(false)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={user.role !== 'owner' && !user.permissions.canAdjustStock}
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg disabled:opacity-50"
            >
              Post adjustment
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Medicine & Initial Batch Modal */}
      <Modal
        open={addMedOpen}
        onClose={() => setAddMedOpen(false)}
        title="Add medicine to catalogue"
        subtitle="Create an active medicine entry with optional opening batch."
      >
        <form onSubmit={handleAddMedicineSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Medicine name
              </label>
              <input
                required
                value={medForm.name}
                onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
                placeholder="Atorvastatin 10 mg"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Strength
              </label>
              <input
                required
                value={medForm.strength}
                onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })}
                placeholder="10 mg"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Dosage form
              </label>
              <select
                value={medForm.form}
                onChange={(e) => setMedForm({ ...medForm, form: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              >
                <option>Tablet</option>
                <option>Capsule</option>
                <option>Syrup</option>
                <option>Injection Pen</option>
                <option>Sustained-release tablet</option>
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Selling MRP (INR)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={medForm.mrp}
                onChange={(e) => setMedForm({ ...medForm, mrp: e.target.value })}
                placeholder="85.00"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Reorder alert level
              </label>
              <input
                type="number"
                min="1"
                required
                value={medForm.reorderThreshold}
                onChange={(e) => setMedForm({ ...medForm, reorderThreshold: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
          </div>
          <div className="pt-2 border-t border-light-outline-variant">
            <span className="font-label text-label-md text-light-on-surface">
              Opening batch (optional)
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
                Batch code
              </label>
              <input
                value={medForm.batchCode}
                onChange={(e) => setMedForm({ ...medForm, batchCode: e.target.value })}
                placeholder="ATV-2704A"
                className="w-full px-2.5 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
              />
            </div>
            <div>
              <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
                Expiry
              </label>
              <input
                type="date"
                value={medForm.expiryDate}
                onChange={(e) => setMedForm({ ...medForm, expiryDate: e.target.value })}
                className="w-full px-2.5 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-sm"
              />
            </div>
            <div>
              <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
                Cost (INR)
              </label>
              <input
                type="number"
                step="0.01"
                value={medForm.costPrice}
                onChange={(e) => setMedForm({ ...medForm, costPrice: e.target.value })}
                placeholder="60.00"
                className="w-full px-2.5 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
              />
            </div>
            <div>
              <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
                Qty
              </label>
              <input
                type="number"
                value={medForm.quantity}
                onChange={(e) => setMedForm({ ...medForm, quantity: e.target.value })}
                placeholder="50"
                className="w-full px-2.5 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddMedOpen(false)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              Create medicine
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
