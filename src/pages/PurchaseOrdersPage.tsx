import React, { useEffect, useState } from 'react';
import { Modal } from '../components/Modal.tsx';
import type { Medicine, PurchaseOrder, Supplier, UserAccount } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';
import { formatINR } from '../utils/pdf.ts';

interface PurchaseOrdersPageProps {
  user: UserAccount;
  searchQuery: string;
  prefillMedicineId?: string;
  addSupplierTrigger: number;
  createPoTrigger: number;
  onStockChanged: () => void;
}

export function PurchaseOrdersPage({
  user,
  searchQuery,
  prefillMedicineId,
  addSupplierTrigger,
  createPoTrigger,
  onStockChanged,
}: PurchaseOrdersPageProps) {
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Modals
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    gstin: '',
    leadDays: '2',
    phone: '',
  });

  const [createPoModalOpen, setCreatePoModalOpen] = useState(false);
  const [poForm, setPoForm] = useState({
    supplierId: '',
    medicineId: '',
    orderedQty: '50',
    unitCost: '40',
  });

  const [receivePo, setReceivePo] = useState<PurchaseOrder | null>(null);
  const [receiveForm, setReceiveForm] = useState({
    medicineId: '',
    batchCode: '',
    expiryDate: '2027-09-30',
    receiveQty: '',
    unitCost: '',
    allowExcessCorrection: false,
  });

  const [viewPo, setViewPo] = useState<PurchaseOrder | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [poRes, medRes] = await Promise.all([
        apiRequest<{ purchaseOrders: PurchaseOrder[]; suppliers: Supplier[] }>(
          '/api/store/purchase-orders'
        ),
        apiRequest<{ medicines: Medicine[] }>('/api/store/medicines'),
      ]);
      setPurchaseOrders(poRes.purchaseOrders);
      setSuppliers(poRes.suppliers);
      setMedicines(medRes.medicines);
      if (poRes.suppliers.length > 0 && !poForm.supplierId) {
        setPoForm((prev) => ({ ...prev, supplierId: poRes.suppliers[0].id }));
      }
      if (medRes.medicines.length > 0 && !poForm.medicineId) {
        const target =
          (prefillMedicineId && medRes.medicines.find((m) => m.id === prefillMedicineId)) ||
          medRes.medicines[0];
        setPoForm((prev) => ({
          ...prev,
          medicineId: target.id,
          unitCost: String(Math.round(target.mrp * 0.72)),
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load purchase orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (prefillMedicineId && medicines.length > 0) {
      const med = medicines.find((m) => m.id === prefillMedicineId);
      if (med) {
        setPoForm((prev) => ({
          ...prev,
          medicineId: med.id,
          unitCost: String(Math.round(med.mrp * 0.72)),
        }));
        if (user.role === 'owner') setCreatePoModalOpen(true);
      }
    }
  }, [prefillMedicineId, medicines, user.role]);

  useEffect(() => {
    if (addSupplierTrigger > 0) setSupplierModalOpen(true);
  }, [addSupplierTrigger]);

  useEffect(() => {
    if (createPoTrigger > 0) setCreatePoModalOpen(true);
  }, [createPoTrigger]);

  const openReceiveModal = (po: PurchaseOrder) => {
    const pendingLine = po.items.find((i) => i.receivedQty < i.orderedQty) ?? po.items[0];
    setReceivePo(po);
    setReceiveForm({
      medicineId: pendingLine?.medicineId ?? '',
      batchCode: `RCV-${Math.floor(1000 + Math.random() * 9000)}`,
      expiryDate: '2027-09-30',
      receiveQty: pendingLine ? String(Math.max(1, pendingLine.orderedQty - pendingLine.receivedQty)) : '10',
      unitCost: pendingLine ? String(pendingLine.unitCost) : '50',
      allowExcessCorrection: false,
    });
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/store/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: supplierForm.name,
          gstin: supplierForm.gstin,
          leadDays: Number(supplierForm.leadDays),
          phone: supplierForm.phone,
        }),
      });
      setSupplierModalOpen(false);
      setSupplierForm({ name: '', gstin: '', leadDays: '2', phone: '' });
      setStatusMsg('Managed supplier record added.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add supplier.');
    }
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/store/purchase-orders', {
        method: 'POST',
        body: JSON.stringify({
          supplierId: poForm.supplierId,
          status: 'sent',
          items: [
            {
              medicineId: poForm.medicineId,
              orderedQty: Number(poForm.orderedQty),
              unitCost: Number(poForm.unitCost),
            },
          ],
        }),
      });
      setCreatePoModalOpen(false);
      setStatusMsg('Purchase order created and marked Sent.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create PO.');
    }
  };

  const handleReceiveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivePo) return;
    setError(null);
    try {
      await apiRequest(`/api/store/purchase-orders/${encodeURIComponent(receivePo.id)}/receive`, {
        method: 'POST',
        body: JSON.stringify({
          medicineId: receiveForm.medicineId,
          batchCode: receiveForm.batchCode,
          expiryDate: receiveForm.expiryDate,
          receiveQty: Number(receiveForm.receiveQty),
          unitCost: Number(receiveForm.unitCost),
          allowExcessCorrection: receiveForm.allowExcessCorrection,
        }),
      });
      setReceivePo(null);
      setStatusMsg('Delivery received by batch and stock ledger updated.');
      onStockChanged();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to receive delivery.');
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredPOs = purchaseOrders.filter((po) =>
    !q || `${po.id} ${po.supplierName} ${po.status}`.toLowerCase().includes(q)
  );

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Purchase orders &amp; suppliers
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Receive partial or full deliveries by batch. Suppliers are managed store records in MVP.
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* PO List (8 cols) */}
        <section className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Recent purchase orders
          </h2>
          {loading ? (
            <div className="h-44 bg-light-surface-container-low rounded animate-pulse" />
          ) : (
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
                      <span className="font-label text-label-md">Date</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                      <span className="font-label text-label-md">Total</span>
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
                  {filteredPOs.map((po) => (
                    <tr key={po.id} className="hover:bg-light-surface-container-low">
                      <td className="py-3.5 px-3">
                        <span className="font-mono text-mono-sm">{po.id}</span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="font-body text-body-md">{po.supplierName}</span>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <span className="font-body text-body-md">{po.orderDate}</span>
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums">
                        <span className="font-mono text-mono-md">{formatINR(po.totalAmount)}</span>
                      </td>
                      <td className="py-3.5 px-3">
                        {po.status === 'received' ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container">
                            <span className="font-label text-label-sm">Received</span>
                          </span>
                        ) : po.status === 'partial' ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                            <span className="font-label text-label-sm">Partial</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-surface-variant text-light-primary">
                            <span className="font-label text-label-sm capitalize">{po.status}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        {po.status === 'received' || po.status === 'cancelled' ? (
                          <button
                            type="button"
                            onClick={() => setViewPo(po)}
                            className="text-light-on-surface-variant hover:underline font-label text-label-md"
                          >
                            View
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openReceiveModal(po)}
                            className="text-light-primary hover:underline font-label text-label-md"
                          >
                            Receive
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

        {/* Managed Suppliers (4 cols) */}
        <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Active suppliers ({suppliers.length})
          </h2>
          <div className="flex flex-col gap-gutter-sm">
            {suppliers.map((sup) => (
              <div
                key={sup.id}
                className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1"
              >
                <span className="font-label text-label-lg text-light-on-surface">{sup.name}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  GSTIN: {sup.gstin} • Lead: {sup.leadDays}d
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Add Supplier Modal */}
      <Modal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="Add managed supplier"
        subtitle="Suppliers are store-scoped wholesale records."
      >
        <form onSubmit={handleAddSupplier} className="flex flex-col gap-3">
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Supplier name
            </label>
            <input
              required
              value={supplierForm.name}
              onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
              placeholder="Apex Pharma Distributors"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                GSTIN
              </label>
              <input
                required
                value={supplierForm.gstin}
                onChange={(e) => setSupplierForm({ ...supplierForm, gstin: e.target.value })}
                placeholder="29AABCA1234F1Z2"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Lead time (days)
              </label>
              <input
                type="number"
                min="1"
                required
                value={supplierForm.leadDays}
                onChange={(e) => setSupplierForm({ ...supplierForm, leadDays: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSupplierModalOpen(false)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
            >
              Save supplier
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Purchase Order Modal */}
      <Modal
        open={createPoModalOpen}
        onClose={() => setCreatePoModalOpen(false)}
        title="Create purchase order"
        subtitle="Draft and send restock orders to a managed supplier."
      >
        <form onSubmit={handleCreatePo} className="flex flex-col gap-3">
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Supplier
            </label>
            <select
              value={poForm.supplierId}
              onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Lead {s.leadDays}d)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Medicine
            </label>
            <select
              value={poForm.medicineId}
              onChange={(e) => {
                const med = medicines.find((m) => m.id === e.target.value);
                setPoForm({
                  ...poForm,
                  medicineId: e.target.value,
                  unitCost: med ? String(Math.round(med.mrp * 0.72)) : poForm.unitCost,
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
                Order quantity
              </label>
              <input
                type="number"
                min="1"
                required
                value={poForm.orderedQty}
                onChange={(e) => setPoForm({ ...poForm, orderedQty: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Unit cost (INR)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={poForm.unitCost}
                onChange={(e) => setPoForm({ ...poForm, unitCost: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreatePoModalOpen(false)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
            >
              Create PO
            </button>
          </div>
        </form>
      </Modal>

      {/* Receive Delivery by Batch Modal */}
      <Modal
        open={Boolean(receivePo)}
        onClose={() => setReceivePo(null)}
        title={`Receive delivery — ${receivePo?.id ?? ''}`}
        subtitle="Partial receipts update batch stock once. Excess quantities require owner approval."
      >
        {receivePo && (
          <form onSubmit={handleReceiveDelivery} className="flex flex-col gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Order line item
              </label>
              <select
                value={receiveForm.medicineId}
                onChange={(e) => {
                  const line = receivePo.items.find((i) => i.medicineId === e.target.value);
                  setReceiveForm({
                    ...receiveForm,
                    medicineId: e.target.value,
                    receiveQty: line ? String(Math.max(1, line.orderedQty - line.receivedQty)) : '1',
                    unitCost: line ? String(line.unitCost) : receiveForm.unitCost,
                  });
                }}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              >
                {receivePo.items.map((line) => (
                  <option key={line.medicineId} value={line.medicineId}>
                    {line.medicineName} (Received {line.receivedQty}/{line.orderedQty})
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
                  Received quantity
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={receiveForm.receiveQty}
                  onChange={(e) => setReceiveForm({ ...receiveForm, receiveQty: e.target.value })}
                  className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
                />
              </div>
              <div>
                <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                  Unit cost (INR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={receiveForm.unitCost}
                  onChange={(e) => setReceiveForm({ ...receiveForm, unitCost: e.target.value })}
                  className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
                />
              </div>
            </div>
            {user.role === 'owner' && (
              <label className="flex items-center gap-2 text-body-sm text-light-on-surface-variant">
                <input
                  type="checkbox"
                  checked={receiveForm.allowExcessCorrection}
                  onChange={(e) =>
                    setReceiveForm({ ...receiveForm, allowExcessCorrection: e.target.checked })
                  }
                />
                <span>Approve excess receipt override if quantity exceeds ordered units</span>
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReceivePo(null)}
                className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Post receipt to stock
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* View Completed PO Modal */}
      <Modal
        open={Boolean(viewPo)}
        onClose={() => setViewPo(null)}
        title={`Purchase order ${viewPo?.id ?? ''}`}
        subtitle={`${viewPo?.supplierName ?? ''} • ${viewPo?.orderDate ?? ''}`}
      >
        {viewPo && (
          <div className="flex flex-col gap-3">
            <div className="border border-light-outline-variant rounded-sm overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="py-2 px-3 font-label text-label-sm">Medicine</th>
                    <th className="py-2 px-3 text-right font-label text-label-sm">Ordered</th>
                    <th className="py-2 px-3 text-right font-label text-label-sm">Received</th>
                    <th className="py-2 px-3 text-right font-label text-label-sm">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {viewPo.items.map((item) => (
                    <tr key={item.medicineId}>
                      <td className="py-2 px-3 text-body-sm">{item.medicineName}</td>
                      <td className="py-2 px-3 text-right font-mono text-body-sm">{item.orderedQty}</td>
                      <td className="py-2 px-3 text-right font-mono text-body-sm">{item.receivedQty}</td>
                      <td className="py-2 px-3 text-right font-mono text-body-sm">{formatINR(item.unitCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between font-label text-label-lg pt-1">
              <span>PO Total</span>
              <span className="font-mono">{formatINR(viewPo.totalAmount)}</span>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
