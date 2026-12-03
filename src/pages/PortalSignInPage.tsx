import React, { useState } from 'react';
import { Modal } from '../components/Modal.tsx';
import type { AuthSession, UserRole } from '../shared/types.ts';
import { apiRequest, setStoredToken } from '../utils/api.ts';

interface PortalSignInPageProps {
  onSignedIn: (session: AuthSession) => void;
  onBackToPatientSearch: () => void;
}

export function PortalSignInPage({
  onSignedIn,
  onBackToPatientSearch,
}: PortalSignInPageProps) {
  const [portalRole, setPortalRole] = useState<UserRole>('owner');
  const [email, setEmail] = useState('asha@arogyacare.in');
  const [password, setPassword] = useState('medistock123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Store Onboarding Modal
  const [registerOpen, setRegisterOpen] = useState(false);
  const [regForm, setRegForm] = useState({
    storeName: '',
    city: 'Bengaluru',
    address: '',
    phone: '',
    licenceNo: '',
    gstin: '',
    ownerName: '',
    email: '',
    password: '',
  });
  const [regMsg, setRegMsg] = useState<string | null>(null);
  const [regError, setRegError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const session = await apiRequest<AuthSession>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, portalRole }),
      });
      setStoredToken(session.token);
      onSignedIn(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemoPreset = (role: UserRole, presetEmail: string) => {
    setPortalRole(role);
    setEmail(presetEmail);
    setPassword('medistock123');
    setError(null);
  };

  const handleRegisterStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/register-store', {
        method: 'POST',
        body: JSON.stringify(regForm),
      });
      setRegMsg(res.message);
      setEmail(regForm.email);
      setPassword(regForm.password);
      setPortalRole('owner');
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-gutter-lg bg-light-surface">
      <section className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg">
        <header className="flex flex-col gap-2">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                medication
              </span>
            </div>
            <span className="font-headline text-headline-md text-light-on-surface">
              MediStock
            </span>
          </div>
          <h1 className="font-title text-title-lg text-light-on-surface mt-2">
            Sign in to your portal
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Access is scoped to your verified pharmacy tenant and assigned role.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="portalRole"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              Portal role
            </label>
            <select
              id="portalRole"
              value={portalRole}
              onChange={(e) => {
                const nextRole = e.target.value as UserRole;
                setPortalRole(nextRole);
                if (nextRole === 'owner') setEmail('asha@arogyacare.in');
                if (nextRole === 'pharmacist') setEmail('ravi@arogyacare.in');
                if (nextRole === 'admin') setEmail('dev@medistock.in');
              }}
              className="w-full px-3 py-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <option value="owner">Store Owner</option>
              <option value="pharmacist">Pharmacist / Counter Staff</option>
              <option value="admin">Platform Administrator</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="loginEmail"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              Email address
            </label>
            <input
              id="loginEmail"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="loginPassword"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              Password
            </label>
            <input
              id="loginPassword"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </div>

          {error && (
            <div className="bg-light-error-container text-light-on-error-container rounded-sm px-3 py-2 text-body-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full text-center py-2.5 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-100 disabled:opacity-60"
          >
            <span className="font-label text-label-lg">
              {submitting ? 'Signing in...' : 'Sign in to dashboard'}
            </span>
          </button>
        </form>

        {/* Quick Role Switch Presets */}
        <div className="bg-light-surface-container-low border border-light-outline-variant rounded-sm p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Quick role credentials
            </span>
            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              className="font-label text-label-md text-light-primary hover:underline"
            >
              Register new pharmacy
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => applyDemoPreset('owner', 'asha@arogyacare.in')}
              className="px-2 py-1.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-sm text-light-on-surface hover:border-light-primary truncate"
            >
              Owner (Asha)
            </button>
            <button
              type="button"
              onClick={() => applyDemoPreset('pharmacist', 'ravi@arogyacare.in')}
              className="px-2 py-1.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-sm text-light-on-surface hover:border-light-primary truncate"
            >
              Pharmacist (Ravi)
            </button>
            <button
              type="button"
              onClick={() => applyDemoPreset('admin', 'dev@medistock.in')}
              className="px-2 py-1.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-sm text-light-on-surface hover:border-light-primary truncate"
            >
              Admin (Dev)
            </button>
          </div>
        </div>

        <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Public patient search?
          </span>
          <button
            type="button"
            onClick={onBackToPatientSearch}
            className="text-light-primary hover:underline"
          >
            <span className="font-label text-label-md">Find medicines</span>
          </button>
        </footer>
      </section>

      {/* Register Store Onboarding Modal */}
      <Modal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="Register independent pharmacy"
        subtitle="New stores stay pending until verified by a Platform Administrator."
      >
        <form onSubmit={handleRegisterStore} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Pharmacy name
              </label>
              <input
                required
                value={regForm.storeName}
                onChange={(e) => setRegForm({ ...regForm, storeName: e.target.value })}
                placeholder="Shanti Medical Store"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                City
              </label>
              <input
                required
                value={regForm.city}
                onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Store address
            </label>
            <input
              required
              value={regForm.address}
              onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
              placeholder="Whitefield Main Road"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Phone
              </label>
              <input
                required
                value={regForm.phone}
                onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                placeholder="+918041230000"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Drug licence no.
              </label>
              <input
                required
                value={regForm.licenceNo}
                onChange={(e) => setRegForm({ ...regForm, licenceNo: e.target.value })}
                placeholder="LIC-KA-2026-14"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                GSTIN
              </label>
              <input
                required
                value={regForm.gstin}
                onChange={(e) => setRegForm({ ...regForm, gstin: e.target.value })}
                placeholder="29AABCS1122K1Z5"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Owner name
              </label>
              <input
                required
                value={regForm.ownerName}
                onChange={(e) => setRegForm({ ...regForm, ownerName: e.target.value })}
                placeholder="Meenakshi Iyer"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Owner email
              </label>
              <input
                type="email"
                required
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                placeholder="owner@shantimedical.in"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={regForm.password}
                onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                placeholder="Min 8 chars"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
          </div>

          {regError && (
            <div className="bg-light-error-container text-light-on-error-container rounded-sm px-3 py-2 text-body-sm">
              {regError}
            </div>
          )}
          {regMsg && (
            <div className="bg-success-container text-on-success-container rounded-sm px-3 py-2 text-body-sm">
              {regMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant text-label-lg font-label text-light-on-surface hover:bg-light-surface-container-low"
            >
              Close
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container text-label-lg font-label"
            >
              Submit for verification
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
