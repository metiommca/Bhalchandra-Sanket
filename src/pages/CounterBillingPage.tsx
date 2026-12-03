import React, { useEffect, useState } from 'react';
import type { Batch, Medicine, SaleInvoice, SaleLineItem, Store } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';
import { downloadInvoicePDF, formatINR } from '../utils/pdf.ts';

interface CatalogWithFefo extends Medicine {
  eligibleBatches: Batch[];
  totalEligibleStock: number;
}

interface CounterBillingPageProps {
  store: Store;
  searchQuery: string;
  prefill?: { medicineId?: string; batchId?: string } | null;
  newBillTrigger: number;
  onBillCompleted: () => void;
}

function generateIdempotencyKey(): string {
  return `BL-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

export function CounterBillingPage({
  store,
  searchQuery,
  prefill,
  newBillTrigger,
  onBillCompleted,
}: CounterBillingPageProps) {
  const [catalog, setCatalog] = useState<CatalogWithFefo[]>([]);
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>('');
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [qtyInput, setQtyInput] = useState<number>(2);
  const [medicineQuery, setMedicineQuery] = useState('');

  const [billItems, setBillItems] = useState<SaleLineItem[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in');
  const [prescriptionVerified, setPrescriptionVerified] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Cash'>('UPI');
  const [paymentConfirmed, setPaymentConfirmed] = useState(true);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const [draftNumber, setDraftNumber] = useState('BL-2026-1049');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedInvoice, setCompletedInvoice] = useState<SaleInvoice | null>(null);
  const [draftSavedMsg, setDraftSavedMsg] = useState<string | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<SaleInvoice[]>([]);

  const loadCatalogAndDrafts = async () => {
    try {
      const [catRes, draftsRes] = await Promise.all([
        apiRequest<{ medicines: CatalogWithFefo[] }>('/api/store/medicines'),
        apiRequest<{ drafts: SaleInvoice[] }>('/api/store/sales/drafts'),
      ]);
      setCatalog(catRes.medicines);
      setSavedDrafts(draftsRes.drafts);

      // Initialize default medicine (Paracetamol 650 mg or prefill)
      const targetMed =
        (prefill?.medicineId && catRes.medicines.find((m) => m.id === prefill.medicineId)) ||
        catRes.medicines.find((m) => m.id === 'MED-PCM-650') ||
        catRes.medicines[0];

      if (targetMed) {
        setSelectedMedicineId(targetMed.id);
        setMedicineQuery(`${targetMed.name} ${targetMed.form}`);
        const targetBatch =
          (prefill?.batchId && targetMed.eligibleBatches.find((b) => b.id === prefill.batchId)) ||
          targetMed.eligibleBatches[0];
        setSelectedBatchId(targetBatch?.id ?? '');
      }

      // Seed starter bill items once if cart is empty (matching Counter_Billing__POS_.html)
      if (billItems.length === 0 && !completedInvoice) {
        const starters: SaleLineItem[] = [];
        const addStarter = (medId: string, q: number) => {
          const m = catRes.medicines.find((x) => x.id === medId);
          const b = m?.eligibleBatches[0];
          if (m && b && b.quantity >= q) {
            starters.push({
              medicineId: m.id,
              medicineName: `${m.name} (${m.packSize})`,
              batchId: b.id,
              batchCode: b.batchCode,
              expiryDate: b.expiryDate,
              qty: q,
              rate: b.sellingPrice,
              costPrice: b.costPrice,
              amount: Number((b.sellingPrice * q).toFixed(2)),
              gstRate: m.gstRate,
            });
          }
        };
        addStarter('MED-AMX-500', 2);
        addStarter('MED-PNT-40', 1);
        addStarter('MED-CTZ-10', 3);
        if (starters.length > 0) setBillItems(starters);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load POS catalog.');
    }
  };

  useEffect(() => {
    void loadCatalogAndDrafts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill?.medicineId, prefill?.batchId]);

  useEffect(() => {
    if (newBillTrigger > 0) {
      handleStartNewBill();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newBillTrigger]);

  // Barcode / Quick-Jump Search in top bar
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || catalog.length === 0) return;
    const byBarcodeOrName = catalog.find(
      (m) =>
        m.barcode.toLowerCase() === q ||
        m.name.toLowerCase().includes(q) ||
        m.eligibleBatches.some((b) => b.batchCode.toLowerCase() === q)
    );
    if (byBarcodeOrName) {
      setSelectedMedicineId(byBarcodeOrName.id);
      setMedicineQuery(`${byBarcodeOrName.name} ${byBarcodeOrName.form}`);
      setSelectedBatchId(byBarcodeOrName.eligibleBatches[0]?.id ?? '');
    }
  }, [searchQuery, catalog]);

  const currentMed = catalog.find((m) => m.id === selectedMedicineId);
  const eligibleBatches = currentMed?.eligibleBatches ?? [];
  const currentBatch = eligibleBatches.find((b) => b.id === selectedBatchId) ?? eligibleBatches[0];

  const handleSelectMedicine = (medId: string) => {
    setSelectedMedicineId(medId);
    const med = catalog.find((m) => m.id === medId);
    if (med) {
      setMedicineQuery(`${med.name} ${med.form}`);
      // FEFO auto-selects earliest eligible batch
      setSelectedBatchId(med.eligibleBatches[0]?.id ?? '');
    }
    setError(null);
  };

  const handleAddLine = () => {
    setError(null);
    if (!currentMed || !currentBatch) {
      setError('No eligible non-expired batch available for this medicine.');
      return;
    }
    if (!qtyInput || qtyInput <= 0) {
      setError('Quantity must be at least 1.');
      return;
    }
    const existingQty = billItems
      .filter((l) => l.batchId === currentBatch.id)
      .reduce((s, l) => s + l.qty, 0);

    if (existingQty + qtyInput > currentBatch.quantity) {
      setError(
        `Insufficient stock on batch ${currentBatch.batchCode} (${currentBatch.quantity} available).`
      );
      return;
    }

    setBillItems((prev) => {
      const idx = prev.findIndex((i) => i.batchId === currentBatch.id);
      if (idx >= 0) {
        const next = [...prev];
        const newQty = next[idx].qty + qtyInput;
        next[idx] = {
          ...next[idx],
          qty: newQty,
          amount: Number((next[idx].rate * newQty).toFixed(2)),
        };
        return next;
      }
      return [
        ...prev,
        {
          medicineId: currentMed.id,
          medicineName: `${currentMed.name} (${currentMed.packSize})`,
          batchId: currentBatch.id,
          batchCode: currentBatch.batchCode,
          expiryDate: currentBatch.expiryDate,
          qty: qtyInput,
          rate: currentBatch.sellingPrice,
          costPrice: currentBatch.costPrice,
          amount: Number((currentBatch.sellingPrice * qtyInput).toFixed(2)),
          gstRate: currentMed.gstRate,
        },
      ];
    });
    setCompletedInvoice(null);
    setDraftSavedMsg(null);
  };

  const updateLineQty = (batchId: string, delta: number) => {
    setError(null);
    setBillItems((prev) =>
      prev
        .map((item) => {
          if (item.batchId !== batchId) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          return {
            ...item,
            qty: nextQty,
            amount: Number((item.rate * nextQty).toFixed(2)),
          };
        })
        .filter(Boolean) as SaleLineItem[]
    );
  };

  const subtotal = Number(billItems.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
  const gstAmount = Number(
    billItems
      .reduce((sum, item) => sum + (item.amount * item.gstRate) / (100 + item.gstRate), 0)
      .toFixed(2)
  );
  const requiresRxInCart = billItems.some(
    (item) => catalog.find((m) => m.id === item.medicineId)?.requiresPrescription
  );

  const handleCompleteSale = async () => {
    setError(null);
    setDraftSavedMsg(null);
    if (billItems.length === 0) {
      setError('Add at least one medicine line item to complete sale.');
      return;
    }
    if (requiresRxInCart && !prescriptionVerified) {
      setError('Counter prescription verification is required for Schedule H medicines in cart.');
      return;
    }
    if (paymentMethod === 'UPI' && !paymentConfirmed) {
      setError('External UPI payment is unconfirmed. Draft preserved — reconcile before retrying.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ invoice: SaleInvoice }>('/api/store/sales', {
        method: 'POST',
        body: JSON.stringify({
          idempotencyKey,
          customerName,
          prescriptionVerified,
          paymentMethod,
          paymentConfirmed: paymentMethod === 'Cash' ? true : paymentConfirmed,
          items: billItems.map((i) => ({ batchId: i.batchId, qty: i.qty })),
        }),
      });
      setCompletedInvoice(res.invoice);
      downloadInvoicePDF(res.invoice, store);
      onBillCompleted();
      await loadCatalogAndDrafts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Atomic sale posting failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraft = async () => {
    setError(null);
    try {
      await apiRequest('/api/store/sales/draft', {
        method: 'POST',
        body: JSON.stringify({
          idempotencyKey,
          customerName,
          paymentMethod,
          items: billItems,
        }),
      });
      setDraftSavedMsg(`Draft #${draftNumber} saved safely.`);
      await loadCatalogAndDrafts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save draft.');
    }
  };

  const handleStartNewBill = () => {
    setBillItems([]);
    setCompletedInvoice(null);
    setError(null);
    setDraftSavedMsg(null);
    setCustomerName('Walk-in');
    setPaymentConfirmed(true);
    setIdempotencyKey(generateIdempotencyKey());
    setDraftNumber(`BL-2026-${Math.floor(1050 + Math.random() * 900)}`);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Counter billing
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            FEFO auto-selects the earliest eligible batch. Expired and quarantined batches are blocked at checkout.
          </p>
        </div>
        <span className="font-mono text-mono-sm text-light-primary px-3 py-1.5 rounded-sm bg-light-surface-variant">
          {completedInvoice ? `Committed ${completedInvoice.id}` : `Draft Bill #${draftNumber}`}
        </span>
      </div>

      {error && (
        <div className="bg-light-error-container text-light-on-error-container rounded p-3 text-body-sm flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-label text-label-sm underline">
            Dismiss
          </button>
        </div>
      )}

      {completedInvoice && (
        <div className="bg-success-container text-on-success-container rounded p-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-body text-body-md">
            Sale committed atomically as <strong>{completedInvoice.id}</strong> ({formatINR(completedInvoice.totalAmount)}). PDF invoice downloaded.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadInvoicePDF(completedInvoice, store)}
              className="px-3 py-1.5 rounded-sm bg-light-surface-container-lowest text-on-success-container font-label text-label-md"
            >
              Re-download PDF
            </button>
            <button
              type="button"
              onClick={handleStartNewBill}
              className="px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Start next bill
            </button>
          </div>
        </div>
      )}

      {draftSavedMsg && (
        <div className="bg-light-surface-variant text-light-primary rounded p-3 text-body-sm">
          {draftSavedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left 8 Columns: Medicine Search & Bill Line Items */}
        <section className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* Quick Add Medicine Bar */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Add medicine to bill
              </h2>
              <span className="font-body text-body-sm text-success">FEFO active</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-end">
              <div className="md:col-span-5">
                <label
                  htmlFor="posMedSelect"
                  className="block font-label text-label-md text-light-on-surface-variant mb-1"
                >
                  Medicine name or barcode
                </label>
                <select
                  id="posMedSelect"
                  value={selectedMedicineId}
                  onChange={(e) => handleSelectMedicine(e.target.value)}
                  className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                >
                  {catalog.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.form} ({m.totalEligibleStock} avail)
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-4">
                <label
                  htmlFor="posBatch"
                  className="block font-label text-label-md text-light-on-surface-variant mb-1"
                >
                  FEFO batch
                </label>
                <select
                  id="posBatch"
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                >
                  {eligibleBatches.length === 0 ? (
                    <option value="">No eligible batch</option>
                  ) : (
                    eligibleBatches.map((b, idx) => (
                      <option key={b.id} value={b.id}>
                        {b.batchCode} (Exp {b.expiryDate} • {b.quantity} left)
                        {idx === 0 ? ' ★ FEFO' : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="md:col-span-1">
                <label
                  htmlFor="posQty"
                  className="block font-label text-label-md text-light-on-surface-variant mb-1"
                >
                  Qty
                </label>
                <input
                  id="posQty"
                  type="number"
                  min={1}
                  value={qtyInput}
                  onChange={(e) => setQtyInput(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-2 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="w-full px-3 py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap"
                >
                  <span className="font-label text-label-lg">Add line</span>
                </button>
              </div>
            </div>
            {medicineQuery && currentMed && (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Barcode: <span className="font-mono">{currentMed.barcode}</span> • Rate:{' '}
                <span className="font-mono">{formatINR(currentMed.mrp)}</span>
                {currentMed.requiresPrescription ? ' • Prescription verified at counter' : ''}
              </p>
            )}
          </div>

          {/* Active Bill Items Table */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Bill items ({billItems.length})
              </h2>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                All batches verified non-expired
              </span>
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
                      <span className="font-label text-label-md">Qty</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                      <span className="font-label text-label-md">Rate</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                      <span className="font-label text-label-md">Amount</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {billItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-8 px-3 text-center font-body text-body-md text-light-on-surface-variant"
                      >
                        No items on this bill yet. Select a medicine above and click Add line.
                      </td>
                    </tr>
                  ) : (
                    billItems.map((item) => (
                      <tr key={item.batchId} className="hover:bg-light-surface-container-low">
                        <td className="py-3.5 px-3">
                          <span className="font-body text-body-md text-light-on-surface">
                            {item.medicineName}
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant">
                            {item.batchCode}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 tabular-nums">
                          <span className="font-body text-body-md text-light-on-surface">
                            {item.expiryDate}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${item.medicineName}`}
                              onClick={() => updateLineQty(item.batchId, -1)}
                              className="w-6 h-6 rounded-sm border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container"
                            >
                              -
                            </button>
                            <span className="font-mono text-mono-md min-w-5 text-center">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${item.medicineName}`}
                              onClick={() => updateLineQty(item.batchId, 1)}
                              className="w-6 h-6 rounded-sm border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums">
                          <span className="font-mono text-mono-md">{formatINR(item.rate)}</span>
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums">
                          <span className="font-mono text-mono-md">{formatINR(item.amount)}</span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => updateLineQty(item.batchId, -item.qty)}
                            aria-label={`Remove ${item.medicineName}`}
                            className="text-light-outline hover:text-light-error"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {savedDrafts.length > 0 && (
              <div className="pt-2 border-t border-light-outline-variant flex flex-wrap items-center gap-2">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Saved drafts:
                </span>
                {savedDrafts.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setBillItems(d.items);
                      setCustomerName(d.customerName);
                      setIdempotencyKey(d.idempotencyKey);
                      setPaymentMethod(d.paymentMethod);
                    }}
                    className="px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm hover:border-light-primary"
                  >
                    {d.id} ({formatINR(d.totalAmount)})
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right 4 Columns: Payment & Atomic Checkout */}
        <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-sm">
              <div className="flex-1">
                <h2 className="font-title text-title-lg text-light-on-surface">Bill summary</h2>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Customer:
                  </span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    aria-label="Customer name"
                    className="px-2 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-sm w-36"
                  />
                </div>
              </div>
              <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
                receipt_long
              </span>
            </header>

            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface-variant">Subtotal</span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {formatINR(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface-variant">
                  GST (12% included)
                </span>
                <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                  {formatINR(gstAmount)}
                </span>
              </div>
              <div className="bg-light-surface-container-low rounded-sm p-3 flex items-center justify-between">
                <span className="font-body text-title-md text-light-on-surface">Net payable</span>
                <span className="font-headline text-headline-md text-light-primary tabular-nums">
                  {formatINR(subtotal)}
                </span>
              </div>
            </div>

            {requiresRxInCart && (
              <label className="flex items-start gap-2 bg-light-surface-container-low rounded-sm p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prescriptionVerified}
                  onChange={(e) => setPrescriptionVerified(e.target.checked)}
                  className="mt-0.5 rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface">
                  Counter prescription validated for Schedule H items
                </span>
              </label>
            )}

            {/* Payment Method */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">
                In-store payment method
              </span>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('UPI');
                    setPaymentConfirmed(true);
                  }}
                  className={`px-3 py-2 rounded-sm transition-colors duration-100 ${
                    paymentMethod === 'UPI'
                      ? 'bg-light-surface-variant border border-light-primary text-light-primary'
                      : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="font-label text-label-lg">UPI confirmed</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('Cash');
                    setPaymentConfirmed(true);
                  }}
                  className={`px-3 py-2 rounded-sm transition-colors duration-100 ${
                    paymentMethod === 'Cash'
                      ? 'bg-light-surface-variant border border-light-primary text-light-primary'
                      : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="font-label text-label-lg">Cash</span>
                </button>
              </div>
              {paymentMethod === 'UPI' && (
                <label className="flex items-center gap-2 text-body-sm text-light-on-surface-variant mt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={paymentConfirmed}
                    onChange={(e) => setPaymentConfirmed(e.target.checked)}
                    className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                  />
                  <span>External UPI terminal settled</span>
                </label>
              )}
            </div>

            <footer className="flex flex-col gap-gutter-sm pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                disabled={submitting}
                onClick={handleCompleteSale}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-100 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-label text-label-lg">
                  {submitting ? 'Posting atomic sale...' : 'Complete sale & print PDF'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-100"
              >
                <span className="font-label text-label-lg">Save as draft</span>
              </button>
            </footer>
          </article>
        </aside>
      </div>
    </>
  );
}
