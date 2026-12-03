import React, { useEffect, useState } from 'react';
import type { Medicine, PatientMedicineMatch } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';

interface PatientSearchPageProps {
  onSelectMedicine: (medicine: Medicine) => void;
  onOpenPortalSignIn: () => void;
}

export function PatientSearchPage({
  onSelectMedicine,
  onOpenPortalSignIn,
}: PatientSearchPageProps) {
  const [query, setQuery] = useState('Metformin HCl 500 mg');
  const [matches, setMatches] = useState<PatientMedicineMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (searchText: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ results: PatientMedicineMatch[] }>(
        `/api/public/medicines?q=${encodeURIComponent(searchText)}&city=Bengaluru`
      );
      setMatches(res.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search medicines.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const quickQueries = ['Metformin HCl 500 mg', 'Amoxicillin 500 mg', 'Paracetamol 650 mg', 'Insulin Glargine'];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface max-w-md mx-auto">
      {/* Mobile App Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm sticky top-0 z-10">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-8 h-8 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              medication
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface leading-none">
              MediStock
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant mt-0.5">
              Local medicine finder
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant">
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            location_on
          </span>
          <span className="font-label text-label-sm">Bengaluru</span>
        </span>
      </header>

      {/* Main Search Content */}
      <main className="flex-1 p-gutter-md flex flex-col gap-gutter-md">
        <div>
          <h1 className="font-headline text-display-lg-mobile text-light-on-surface">
            Find exact medicine
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Search verified local pharmacies by exact name, strength, and dosage form.
          </p>
        </div>

        {/* Exact Search Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm"
        >
          <label
            htmlFor="medSearch"
            className="font-label text-label-md text-light-on-surface-variant"
          >
            Medicine name, strength &amp; form
          </label>
          <div className="relative">
            <span
              className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              id="medSearch"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Amoxicillin 500 mg Capsule"
              className="w-full pl-9 pr-3 py-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickQueries.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuery(q);
                  void runSearch(q);
                }}
                className="px-2 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface-variant hover:border-light-primary hover:text-light-primary transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-100 mt-1"
          >
            <span className="font-label text-label-lg">Check store availability</span>
          </button>
        </form>

        {/* Matching Active Catalogue Results */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-label text-label-lg text-light-on-surface">
              Exact matches ({matches.length})
            </h2>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              No substitutes shown
            </span>
          </div>

          {error && (
            <div className="bg-light-error-container text-light-on-error-container rounded p-3 text-body-sm">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col gap-gutter-sm">
              <div className="h-[76px] rounded bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
              <div className="h-[76px] rounded bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
            </div>
          ) : matches.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-2">
              <p className="font-title text-title-md text-light-on-surface">
                No exact catalogue match found
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                MediStock does not recommend clinical substitutes. Check spelling, strength, or contact a local pharmacy directly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  void runSearch('');
                }}
                className="self-start text-label-md font-label text-light-primary hover:underline mt-1"
              >
                Show all active medicines
              </button>
            </div>
          ) : (
            matches.map(({ medicine, verifiedStoreCount }) => (
              <button
                key={medicine.id}
                type="button"
                onClick={() => onSelectMedicine(medicine)}
                className="w-full text-left bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex items-center justify-between gap-gutter-sm hover:border-light-primary transition-colors duration-100"
              >
                <div className="flex flex-col gap-1">
                  <span className="font-body text-title-md text-light-on-surface">
                    {medicine.name}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {medicine.form} • {verifiedStoreCount} verified{' '}
                    {verifiedStoreCount === 1 ? 'store' : 'stores'} nearby
                  </span>
                </div>
                <span
                  className="material-symbols-outlined text-[20px] text-light-primary shrink-0"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </button>
            ))
          )}
        </section>

        {/* Info Notice */}
        <aside className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md flex items-start gap-gutter-sm">
          <span
            className="material-symbols-outlined text-[18px] text-light-primary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            MediStock shows exact catalogue matches only and does not recommend clinical substitutes or online ordering.
          </p>
        </aside>

        {/* Staff / Admin Portal Switcher */}
        <footer className="pt-gutter-sm pb-gutter-md border-t border-light-outline-variant flex items-center justify-between">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Pharmacy staff or admin?
          </span>
          <button
            type="button"
            onClick={onOpenPortalSignIn}
            className="font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1"
          >
            <span>Portal sign in</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </footer>
      </main>
    </div>
  );
}
