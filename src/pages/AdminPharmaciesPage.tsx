import React, { useEffect, useState } from 'react';
import { Modal } from '../components/Modal.tsx';
import type { Store } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';

interface AdminPharmaciesPageProps {
  onStoreCountChange: (count: number) => void;
}

export function AdminPharmaciesPage({ onStoreCountChange }: AdminPharmaciesPageProps) {
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [correctionStore, setCorrectionStore] = useState<Store | null>(null);
  const [correctionNote, setCorrectionNote] = useState('');

  const [suspendStore, setSuspendStore] = useState<Store | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  const loadStores = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ stores: Store[] }>('/api/admin/stores');
      setStores(res.stores);
      onStoreCountChange(res.stores.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load pharmacy directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVerify = async (store: Store) => {
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/api/admin/stores/${encodeURIComponent(store.id)}/verify`, {
        method: 'POST',
      });
      setStatusMsg(`Verified and activated ${store.name}. Store is now visible in Patient Medicine Finder.`);
      await loadStores();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify store.');
    }
  };

  const handleReactivate = async (store: Store) => {
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/api/admin/stores/${encodeURIComponent(store.id)}/reactivate`, {
        method: 'POST',
      });
      setStatusMsg(`Reactivated ${store.name}. Store operations and public listing restored.`);
      await loadStores();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reactivate store.');
    }
  };

  const handleRequestCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionStore) return;
    setError(null);
    try {
      await apiRequest(
        `/api/admin/stores/${encodeURIComponent(correctionStore.id)}/request-correction`,
        {
          method: 'POST',
          body: JSON.stringify({ note: correctionNote }),
        }
      );
      setStatusMsg(`Correction notice recorded for ${correctionStore.name}.`);
      setCorrectionStore(null);
      setCorrectionNote('');
      await loadStores();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send correction request.');
    }
  };

  const handleSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendStore) return;
    setError(null);
    try {
      await apiRequest(`/api/admin/stores/${encodeURIComponent(suspendStore.id)}/suspend`, {
        method: 'POST',
        body: JSON.stringify({ reason: suspendReason || 'Administrative suspension' }),
      });
      setStatusMsg(
        `Suspended ${suspendStore.name}. New mutations blocked and public listings hidden while ledger history remains retained.`
      );
      setSuspendStore(null);
      setSuspendReason('');
      await loadStores();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to suspend store.');
    }
  };

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Pharmacy verification
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Pending stores stay hidden from patient search until verified. Suspensions block new operations while retaining ledger history.
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="bg-success-container text-on-success-container rounded p-3 flex items-center justify-between gap-2"
        >
          <span className="font-body text-body-md">{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="font-label text-label-sm underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="bg-light-error-container text-light-on-error-container rounded p-3">
          <span className="font-body text-body-md">{error}</span>
        </div>
      )}

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        {loading ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-6">
            Loading participating pharmacy stores...
          </p>
        ) : (
          <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Store</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Owner</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Licence</span>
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
                {stores.map((store) => (
                  <tr key={store.id} className="hover:bg-light-surface-container-low">
                    <td className="py-3.5 px-3">
                      <div className="flex flex-col">
                        <span className="font-body text-body-md text-light-on-surface">
                          {store.name}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {store.city} • {store.address}
                        </span>
                        {store.correctionNote && (
                          <span className="font-body text-body-sm text-warning mt-0.5">
                            Correction note: {store.correctionNote}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="font-body text-body-md text-light-on-surface">
                        {store.ownerName}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {store.licenceNo}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      {store.status === 'pending' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                          <span className="font-label text-label-sm">Pending review</span>
                        </span>
                      )}
                      {store.status === 'active' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container">
                          <span className="font-label text-label-sm">Active</span>
                        </span>
                      )}
                      {store.status === 'suspended' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container">
                          <span className="font-label text-label-sm">Suspended</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="inline-flex items-center gap-3 justify-end">
                        {store.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setCorrectionStore(store);
                                setCorrectionNote(store.correctionNote ?? '');
                              }}
                              className="text-light-on-surface-variant hover:text-light-on-surface hover:underline"
                            >
                              <span className="font-label text-label-md">Request correction</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleVerify(store)}
                              className="px-3 py-1 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container"
                            >
                              <span className="font-label text-label-md">Verify &amp; activate</span>
                            </button>
                          </>
                        )}
                        {store.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSuspendStore(store);
                              setSuspendReason('');
                            }}
                            className="text-light-error hover:underline"
                          >
                            <span className="font-label text-label-md">Suspend</span>
                          </button>
                        )}
                        {store.status === 'suspended' && (
                          <button
                            type="button"
                            onClick={() => void handleReactivate(store)}
                            className="px-3 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-primary hover:bg-light-surface-variant"
                          >
                            <span className="font-label text-label-md">Reactivate</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(correctionStore)}
        onClose={() => setCorrectionStore(null)}
        title={`Request correction — ${correctionStore?.name ?? ''}`}
      >
        <form onSubmit={handleRequestCorrection} className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Specify licence or GSTIN corrections required before public verification.
          </p>
          <div>
            <label className="font-label text-label-md text-light-on-surface block mb-1">
              Correction note
            </label>
            <textarea
              required
              rows={3}
              value={correctionNote}
              onChange={(e) => setCorrectionNote(e.target.value)}
              placeholder="e.g., Please confirm Form 20/21 licence renewal number"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCorrectionStore(null)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Send correction request
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(suspendStore)}
        onClose={() => setSuspendStore(null)}
        title={`Suspend pharmacy — ${suspendStore?.name ?? ''}`}
      >
        <form onSubmit={handleSuspend} className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Suspending blocks new counter sales, stock mutations, and patient discovery listings while retaining all historical financial and audit records.
          </p>
          <div>
            <label className="font-label text-label-md text-light-on-surface block mb-1">
              Suspension reason
            </label>
            <input
              type="text"
              required
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="e.g., Pending drug inspector compliance audit"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSuspendStore(null)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-error text-light-on-error font-label text-label-md"
            >
              Confirm suspension
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
