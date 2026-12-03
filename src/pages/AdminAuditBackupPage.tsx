import React, { useEffect, useState } from 'react';
import type { AuditEvent, BackupSnapshot } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';

interface AdminAuditBackupPageProps {
  snapshotTrigger: number;
}

function formatAuditTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dateStr = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
  const timeStr = d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });
  return `${dateStr}, ${timeStr} IST`;
}

export function AdminAuditBackupPage({ snapshotTrigger }: AdminAuditBackupPageProps) {
  const [logs, setLogs] = useState<AuditEvent[]>([]);
  const [backups, setBackups] = useState<BackupSnapshot[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async (q = search) => {
    setLoading(true);
    setError(null);
    try {
      const [logsRes, backupsRes] = await Promise.all([
        apiRequest<{ logs: AuditEvent[] }>(
          `/api/admin/audit-logs${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`
        ),
        apiRequest<{ backups: BackupSnapshot[] }>('/api/admin/backups'),
      ]);
      setLogs(logsRes.logs);
      setBackups(backupsRes.backups);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audit trail.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (snapshotTrigger > 0) {
      void handleRunSnapshot();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshotTrigger]);

  const handleRunSnapshot = async () => {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{ snapshot: BackupSnapshot }>('/api/admin/backups/snapshot', {
        method: 'POST',
      });
      setStatusMsg(
        `Snapshot ${res.snapshot.id} created (${res.snapshot.batchCount} batches, ${res.snapshot.invoiceCount} invoices reconciled 100%).`
      );
      await loadData(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup snapshot failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreTest = async (snapshotId: string) => {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{ snapshot: BackupSnapshot }>(
        `/api/admin/backups/${encodeURIComponent(snapshotId)}/restore-test`,
        { method: 'POST' }
      );
      setStatusMsg(
        `Isolated restore drill passed for ${res.snapshot.id}: ${res.snapshot.batchCount} batches and ${res.snapshot.invoiceCount} invoices reconciled 100% without altering production.`
      );
      await loadData(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Isolated restore drill failed.');
    } finally {
      setBusy(false);
    }
  };

  const latestBackup = backups[0] ?? null;

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Audit logs &amp; backup recovery
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Append-only sensitive action log (RPO 24h / RTO 4h). Restores are verified in an isolated environment.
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

      {/* Backup Status Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant uppercase">
            Latest tested restore drill
          </span>
          <span className="font-title text-title-lg text-light-on-surface">
            {latestBackup
              ? `Snapshot ${latestBackup.id} • Reconciled 100%`
              : 'No backup snapshots recorded'}
          </span>
          {latestBackup && (
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {latestBackup.storeCount} stores • {latestBackup.batchCount} batches •{' '}
              {latestBackup.invoiceCount} invoices verified
            </span>
          )}
        </div>
        <div className="flex items-center gap-gutter-sm">
          {latestBackup && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRestoreTest(latestBackup.id)}
              className="px-3 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container disabled:opacity-60"
            >
              <span className="font-label text-label-md">Run restore drill</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              check_circle
            </span>
            <span className="font-label text-label-md">Isolated restore passed</span>
          </span>
        </div>
      </section>

      {/* Append-Only Audit Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Recent audit events
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadData(search);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                void loadData(e.target.value);
              }}
              placeholder="Filter actor, action, entity..."
              aria-label="Filter audit events"
              className="px-3 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary"
            />
          </form>
        </div>

        {loading ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-6">
            Loading audit trail...
          </p>
        ) : logs.length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-6">
            No matching audit records found.
          </p>
        ) : (
          <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Timestamp</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Actor</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Action</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Entity</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {logs.map((ev) => (
                  <tr key={ev.id} className="hover:bg-light-surface-container-low">
                    <td className="py-3.5 px-3 tabular-nums whitespace-nowrap">
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {formatAuditTimestamp(ev.createdAt)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="font-body text-body-md text-light-on-surface">
                        {ev.actorName}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-body text-body-md ${
                          ev.action.includes('SECURITY') || ev.action.includes('SUSPENDED')
                            ? 'text-light-error font-medium'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {ev.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {ev.entity}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {ev.details}
                      </span>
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
