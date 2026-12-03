import React, { useState } from 'react';
import type { UserAccount } from '../shared/types.ts';

export type AdminRoute = 'pharmacies' | 'audit';

interface AdminShellProps {
  activeRoute: AdminRoute;
  onNavigate: (route: AdminRoute) => void;
  user: UserAccount;
  headerTitle: string;
  headerRight?: React.ReactNode;
  onSignOut: () => void;
  onOpenPatientSearch: () => void;
  children: React.ReactNode;
}

export function AdminShell({
  activeRoute,
  onNavigate,
  user,
  headerTitle,
  headerRight,
  onSignOut,
  onOpenPatientSearch,
  children,
}: AdminShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const renderRailContent = () => (
    <>
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm px-2 pt-1">
          <div className="w-8 h-8 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              admin_panel_settings
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface leading-none">
              MediStock
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant mt-1">
              Admin Governance
            </span>
          </div>
        </div>

        <nav aria-label="Admin navigation" className="flex flex-col gap-1">
          <button
            type="button"
            aria-current={activeRoute === 'pharmacies' ? 'page' : undefined}
            onClick={() => {
              onNavigate('pharmacies');
              setMobileMenuOpen(false);
            }}
            className={`w-full text-left flex items-center gap-gutter-sm px-3 py-2.5 rounded-sm transition-colors duration-100 whitespace-nowrap ${
              activeRoute === 'pharmacies'
                ? 'bg-light-surface-variant text-light-primary'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                activeRoute === 'pharmacies' ? 'material-symbols-filled' : ''
              }`}
              aria-hidden="true"
            >
              local_pharmacy
            </span>
            <span className="font-label text-label-lg">Pharmacies</span>
          </button>
          <button
            type="button"
            aria-current={activeRoute === 'audit' ? 'page' : undefined}
            onClick={() => {
              onNavigate('audit');
              setMobileMenuOpen(false);
            }}
            className={`w-full text-left flex items-center gap-gutter-sm px-3 py-2.5 rounded-sm transition-colors duration-100 whitespace-nowrap ${
              activeRoute === 'audit'
                ? 'bg-light-surface-variant text-light-primary'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                activeRoute === 'audit' ? 'material-symbols-filled' : ''
              }`}
              aria-hidden="true"
            >
              policy
            </span>
            <span className="font-label text-label-lg">Audit &amp; backup</span>
          </button>
        </nav>
      </div>

      <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-2">
        <div className="flex items-center justify-between gap-gutter-sm px-2">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-8 h-8 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
              <span className="font-label text-label-md">{user.initials}</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-on-surface truncate">
                {user.name}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                {user.shiftLabel}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low inline-flex items-center justify-center shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              logout
            </span>
          </button>
        </div>
        <button
          type="button"
          onClick={onOpenPatientSearch}
          className="text-left px-2 py-1 text-body-sm text-light-primary hover:underline flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            public
          </span>
          <span>Patient medicine finder</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-light-surface">
      <aside className="hidden md:flex w-60 shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant flex-col justify-between p-gutter-md sticky top-0 h-screen overflow-y-auto">
        {renderRailContent()}
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden bg-black/40 flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-64 bg-light-surface-container-lowest border-r border-light-outline-variant flex flex-col justify-between p-gutter-md h-full overflow-y-auto">
            {renderRailContent()}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-md sticky top-0 z-10">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin menu"
              className="md:hidden w-9 h-9 rounded-sm border border-light-outline-variant text-light-on-surface inline-flex items-center justify-center shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>
            <span className="font-label text-label-lg text-light-on-surface">{headerTitle}</span>
          </div>
          <div className="flex items-center gap-gutter-sm shrink-0">{headerRight}</div>
        </header>

        <main className="flex-1 p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-lg max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
