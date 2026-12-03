import React, { useEffect, useState } from 'react';
import { Modal } from '../components/Modal.tsx';
import type { UserAccount } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';

interface StoreStaffPageProps {
  currentUser: UserAccount;
}

export function StoreStaffPage({ currentUser }: StoreStaffPageProps) {
  const [staff, setStaff] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    canViewExpenses: false,
    canApproveReturns: false,
    canAdjustStock: false,
  });

  const loadStaff = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ staff: UserAccount[] }>('/api/store/staff');
      setStaff(res.staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load store staff.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStaff();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{ staff: UserAccount }>('/api/store/staff/invite', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setStatusMsg(
        `Provisioned pharmacist account for ${res.staff.name} (${res.staff.email}). Default initial password: medistock123.`
      );
      setInviteOpen(false);
      setForm({
        name: '',
        email: '',
        canViewExpenses: false,
        canApproveReturns: false,
        canAdjustStock: false,
      });
      await loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to invite staff.');
    }
  };

  const handleToggle = async (member: UserAccount) => {
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{ staff: UserAccount }>(
        `/api/store/staff/${encodeURIComponent(member.id)}/toggle`,
        { method: 'POST' }
      );
      setStatusMsg(
        `${res.staff.name} account is now ${res.staff.status}. ${
          res.staff.status === 'disabled' ? 'Sign-in is blocked immediately.' : ''
        }`
      );
      await loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update staff status.');
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Staff access &amp; permissions
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Provision individual pharmacist credentials and enforce role-based access to financials, adjustments, and returns.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            person_add
          </span>
          <span className="font-label text-label-lg">Invite pharmacist</span>
        </button>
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

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg">
        {loading ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-6">
            Loading store accounts...
          </p>
        ) : (
          <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Staff member</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Email</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Role</span>
                  </th>
                  <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                    <span className="font-label text-label-md">Granted permissions</span>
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
                {staff.map((m) => (
                  <tr key={m.id} className="hover:bg-light-surface-container-low">
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                          <span className="font-label text-label-sm">{m.initials}</span>
                        </div>
                        <span className="font-body text-body-md text-light-on-surface">
                          {m.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {m.email}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 capitalize">
                      <span className="font-body text-body-md text-light-on-surface">{m.role}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      {m.role === 'owner' ? (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Full store owner access
                        </span>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Billing &amp; FEFO
                          {m.permissions.canAdjustStock ? ' • Stock adjust' : ''}
                          {m.permissions.canViewExpenses ? ' • Expenses' : ''}
                          {m.permissions.canApproveReturns ? ' • Approve returns' : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      {m.status === 'active' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container">
                          <span className="font-label text-label-sm">Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container">
                          <span className="font-label text-label-sm">Disabled</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      {m.id === currentUser.id ? (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Current user
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleToggle(m)}
                          className={`font-label text-label-md hover:underline ${
                            m.status === 'active' ? 'text-light-error' : 'text-light-primary'
                          }`}
                        >
                          {m.status === 'active' ? 'Disable' : 'Enable'}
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

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite pharmacist">
        <form onSubmit={handleInvite} className="flex flex-col gap-gutter-md">
          <div>
            <label className="font-label text-label-md text-light-on-surface block mb-1">
              Full name
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Sneha Nair"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </div>
          <div>
            <label className="font-label text-label-md text-light-on-surface block mb-1">
              Work email
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="sneha@arogyacare.in"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </div>
          <div className="bg-light-surface-container-low rounded p-3 border border-light-outline-variant flex flex-col gap-2">
            <span className="font-label text-label-md text-light-on-surface">
              Optional elevated permissions
            </span>
            <label className="flex items-center gap-2 font-body text-body-sm text-light-on-surface">
              <input
                type="checkbox"
                checked={form.canAdjustStock}
                onChange={(e) => setForm({ ...form, canAdjustStock: e.target.checked })}
                className="rounded border-light-outline-variant text-light-primary"
              />
              Allow physical stock adjustments
            </label>
            <label className="flex items-center gap-2 font-body text-body-sm text-light-on-surface">
              <input
                type="checkbox"
                checked={form.canViewExpenses}
                onChange={(e) => setForm({ ...form, canViewExpenses: e.target.checked })}
                className="rounded border-light-outline-variant text-light-primary"
              />
              Allow reading store expenses &amp; P&amp;L
            </label>
            <label className="flex items-center gap-2 font-body text-body-sm text-light-on-surface">
              <input
                type="checkbox"
                checked={form.canApproveReturns}
                onChange={(e) => setForm({ ...form, canApproveReturns: e.target.checked })}
                className="rounded border-light-outline-variant text-light-primary"
              />
              Allow approving counter returns
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Provision account
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
