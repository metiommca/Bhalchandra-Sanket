import React, { useEffect, useState } from 'react';
import type { StoreRoute } from '../components/StoreShell.tsx';
import type { DemandForecastRow } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';

interface ForecastResponse {
  horizonDays: number;
  windowDays: number;
  forecasts: DemandForecastRow[];
}

interface StoreForecastPageProps {
  onCreatePoForMedicine: (route: StoreRoute, prefill?: { medicineId?: string }) => void;
}

export function StoreForecastPage({ onCreatePoForMedicine }: StoreForecastPageProps) {
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<ForecastResponse>('/api/store/forecast');
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load forecast.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Demand forecasting &amp; reorder suggestions
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          7-day baseline forecast from historical store sales. Suggestions require explicit owner purchase order approval (no auto-ordering).
        </p>
      </div>

      {error && (
        <div role="alert" className="bg-light-error-container text-light-on-error-container rounded p-3">
          <span className="font-body text-body-md">{error}</span>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Forecast horizon
            </span>
            <p className="font-headline text-headline-md text-light-on-surface mt-1 tabular-nums">
              {data.horizonDays} days
            </p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Observed sales window
            </span>
            <p className="font-headline text-headline-md text-light-on-surface mt-1 tabular-nums">
              {data.windowDays} days
            </p>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Minimum history rule
            </span>
            <p className="font-body text-body-md text-light-on-surface mt-1">
              Unsupported SKUs suppressed (&lt;3 days sales)
            </p>
          </div>
        </div>
      )}

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg">
        {loading ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-6">
            Evaluating historical sales velocity...
          </p>
        ) : !data ? null : (
          <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Medicine</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                    <span className="font-label text-label-md">On-hand stock</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                    <span className="font-label text-label-md">7d forecast</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                    <span className="font-label text-label-md">Model error</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                    <span className="font-label text-label-md">Suggested reorder</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                    <span className="font-label text-label-md">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {data.forecasts.map((row) => (
                  <tr key={row.medicineId} className="hover:bg-light-surface-container-low">
                    <td className="py-3.5 px-3">
                      <div className="flex flex-col">
                        <span className="font-body text-body-md text-light-on-surface">
                          {row.medicineName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {row.note}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {row.currentStock}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      {row.sufficientData ? (
                        <span className="font-mono text-mono-sm text-light-on-surface">
                          {row.forecast7d} units
                        </span>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Unavailable
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      {row.errorMape !== null ? (
                        <span className="font-mono text-mono-sm text-light-on-surface">
                          {row.errorMape}% MAPE
                        </span>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          —
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      {row.sufficientData && row.suggestedReorderQty > 0 ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                          <span className="font-mono text-mono-sm">
                            +{row.suggestedReorderQty} units
                          </span>
                        </span>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {row.sufficientData ? 'Stock sufficient' : 'Suppressed'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      {row.sufficientData && row.suggestedReorderQty > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            onCreatePoForMedicine('purchases', { medicineId: row.medicineId })
                          }
                          className="px-3 py-1 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container"
                        >
                          <span className="font-label text-label-md">Create PO</span>
                        </button>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          No action
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
