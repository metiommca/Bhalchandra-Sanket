import React, { useEffect, useState } from 'react';
import type { Medicine, PatientStoreAvailabilityItem } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';

interface StoreAvailabilityPageProps {
  medicine: Medicine;
  onBack: () => void;
  onOpenPortalSignIn: () => void;
}

export function StoreAvailabilityPage({
  medicine,
  onBack,
  onOpenPortalSignIn,
}: StoreAvailabilityPageProps) {
  const [stores, setStores] = useState<PatientStoreAvailabilityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alertEmail, setAlertEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [alertStatusMsg, setAlertStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ stores: PatientStoreAvailabilityItem[] }>(
          `/api/public/medicines/${encodeURIComponent(medicine.id)}/availability?city=Bengaluru`
        );
        if (active) setStores(res.stores);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to fetch availability.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [medicine.id]);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertStatusMsg(null);
    try {
      await apiRequest('/api/public/alerts/subscribe', {
        method: 'POST',
        body: JSON.stringify({ medicineId: medicine.id, email: alertEmail, city: 'Bengaluru' }),
      });
      setSubscribed(true);
      setAlertStatusMsg('Opt-in alert active for Bengaluru verified stores.');
    } catch (err) {
      setAlertStatusMsg(err instanceof Error ? err.message : 'Could not subscribe.');
    }
  };

  const handleUnsubscribe = async () => {
    try {
      await apiRequest('/api/public/alerts/unsubscribe', {
        method: 'POST',
        body: JSON.stringify({ medicineId: medicine.id, email: alertEmail }),
      });
      setSubscribed(false);
      setAlertStatusMsg('Unsubscribed from availability alerts.');
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface max-w-md mx-auto">
      {/* Contextual Mobile Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-3.5 flex items-center gap-gutter-sm sticky top-0 z-10">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to medicine search"
          className="inline-flex items-center justify-center w-9 h-9 rounded-sm border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low shrink-0"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            arrow_back
          </span>
        </button>
        <div className="flex flex-col min-w-0">
          <h1 className="font-headline text-title-md text-light-on-surface leading-tight truncate">
            {medicine.name}
          </h1>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {medicine.form} • Bengaluru verified stores
          </span>
        </div>
      </header>

      <main className="flex-1 p-gutter-md flex flex-col gap-gutter-md">
        {/* Availability Disclaimer Banner */}
        <aside className="bg-warning-container rounded p-3 flex items-start gap-gutter-sm">
          <span
            className="material-symbols-outlined text-[18px] text-on-warning-container shrink-0 mt-0.5"
            aria-hidden="true"
          >
            schedule
          </span>
          <p className="font-body text-body-sm text-on-warning-container">
            Stock counts reflect recent counter activity and are not a reservation or guarantee. Call the store before visiting.
          </p>
        </aside>

        {/* Participating Verified Stores */}
        <section className="flex flex-col gap-gutter-sm">
          {error && (
            <div className="bg-light-error-container text-light-on-error-container rounded p-3 text-body-sm">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col gap-gutter-sm">
              <div className="h-28 rounded bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
              <div className="h-28 rounded bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
            </div>
          ) : stores.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-2">
              <p className="font-title text-title-md text-light-on-surface">
                No verified stores currently report eligible stock
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Pending, suspended, expired, and quarantined stock are excluded. Contact nearby pharmacies directly to confirm incoming deliveries.
              </p>
            </div>
          ) : (
            stores.map((item) => (
              <article
                key={item.store.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-body text-title-md text-light-on-surface">
                      {item.store.name}
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {item.store.address} • {item.store.distanceKm} km
                    </p>
                  </div>
                  {item.availabilityStatus === 'in_stock' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-container text-on-success-container shrink-0">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        verified
                      </span>
                      <span className="font-label text-label-sm">In stock</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container shrink-0">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        inventory
                      </span>
                      <span className="font-label text-label-sm">Low stock</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    {item.updatedLabel}
                  </span>
                  <a
                    href={`tel:${item.store.phone}`}
                    className="inline-flex items-center gap-1 text-light-primary hover:underline"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      call
                    </span>
                    <span className="font-label text-label-md">Call store</span>
                  </a>
                </div>
              </article>
            ))
          )}
        </section>

        {/* Opt-in Availability Notification (FR-ALT-03) */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-2">
          <h3 className="font-label text-label-lg text-light-on-surface">
            Availability notification (optional)
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Opt in to receive an update when verified stores replenish {medicine.name}.
          </p>
          {subscribed ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-body text-body-sm text-success">{alertStatusMsg}</span>
              <button
                type="button"
                onClick={handleUnsubscribe}
                className="font-label text-label-md text-light-error hover:underline shrink-0"
              >
                Unsubscribe
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="flex gap-2 mt-1">
              <input
                type="email"
                required
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md shrink-0"
              >
                Notify me
              </button>
            </form>
          )}
          {!subscribed && alertStatusMsg && (
            <p className="font-body text-body-sm text-light-on-surface-variant">{alertStatusMsg}</p>
          )}
        </section>

        <footer className="pt-gutter-sm pb-gutter-md border-t border-light-outline-variant flex items-center justify-between">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Pharmacy staff or admin?
          </span>
          <button
            type="button"
            onClick={onOpenPortalSignIn}
            className="font-label text-label-md text-light-primary hover:underline"
          >
            Portal sign in
          </button>
        </footer>
      </main>
    </div>
  );
}
