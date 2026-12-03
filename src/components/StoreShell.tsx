import React, { useState } from 'react';
import type { Store, UserAccount } from '../shared/types.ts';

export type StoreRoute =
  | 'dashboard'
  | 'billing'
  | 'inventory'
  | 'purchases'
  | 'finance'
  | 'invoices'
  | 'staff'
  | 'forecast';

interface StoreShellProps {
  activeRoute: StoreRoute;
  onNavigate: (route: StoreRoute) => void;
  user: UserAccount;
  store: Store;
  alertCount: number;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  headerActions?: React.ReactNode;
  onSignOut: () => void;
  onOpenPatientSearch: () => void;
  children: React.ReactNode;
}

export function StoreShell({
  activeRoute,
  onNavigate,
  user,
  store,
  alertCount,
  searchPlaceholder = 'Scan barcode or search medicine, batch ID...',
  searchValue = '',
  onSearchChange,
  headerActions,
  onSignOut,
  onOpenPatientSearch,
  children,
}: StoreShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: StoreRoute;
    label: string;
    icon: string;
    badge?: number;
    ownerOnly?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'billing', label: 'Counter billing', icon: 'point_of_sale' },
    { id: 'inventory', label: 'Batch inventory', icon: 'inventory_2', badge: alertCount },
    { id: 'purchases', label: 'Purchase orders', icon: 'local_shipping' },
    { id: 'finance', label: 'Expenses & P&L', icon: 'account_balance_wallet' },
    { id: 'invoices', label: 'Invoices & returns', icon: 'receipt_long' },
  ];

  const renderRailContent = () => (
    <>
      <div className="flex flex-col gap-gutter-lg">
        {/* Brand Mark */}
        <div className="flex items-center gap-gutter-sm px-2 pt-1">
          <div className="w-8 h-8 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              medication
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface leading-none">
              MediStock
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant mt-1">
              Store Portal
            </span>
          </div>
        </div>

        {/* Store Identity */}
        <div className="bg-light-surface-container-low rounded p-3 border border-light-outline-variant flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-lg text-light-on-surface truncate">
              {store.shortName}
            </span>
          </div>
          {store.status === 'active' && (
            <span
              role="status"
              className="self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-container text-on-success-container"
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                verified
              </span>
              <span className="font-label text-label-sm">Verified store</span>
            </span>
          )}
          {store.status === 'pending' && (
            <span
              role="status"
              className="self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container"
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                schedule
              </span>
              <span className="font-label text-label-sm">Pending review</span>
            </span>
          )}
          {store.status === 'suspended' && (
            <span
              role="status"
              className="self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container"
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                block
              </span>
              <span className="font-label text-label-sm">Suspended</span>
            </span>
          )}
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Store navigation" className="flex flex-col gap-1">
          {navItems.map((item) => {
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left flex items-center justify-between gap-gutter-sm px-3 py-2.5 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                  active
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                <span className="flex items-center gap-gutter-sm min-w-0">
                  <span
                    className={`material-symbols-outlined text-[20px] ${
                      active ? 'material-symbols-filled' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="font-label text-label-lg truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    role="status"
                    className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full bg-warning-container text-on-warning-container tabular-nums"
                  >
                    <span className="font-label text-label-sm">{item.badge}</span>
                  </span>
                )}
              </button>
            );
          })}

          {user.role === 'owner' && (
            <div className="pt-2 mt-2 border-t border-light-outline-variant flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  onNavigate('forecast');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left flex items-center gap-gutter-sm px-3 py-2 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                  activeRoute === 'forecast'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  trending_up
                </span>
                <span className="font-label text-label-md">Demand forecast</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('staff');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left flex items-center gap-gutter-sm px-3 py-2 rounded-sm transition-colors duration-100 whitespace-nowrap ${
                  activeRoute === 'staff'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  group
                </span>
                <span className="font-label text-label-md">Staff access</span>
              </button>
            </div>
          )}
        </nav>
      </div>

      {/* Bottom Operator Info */}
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
      {/* Desktop Persistent Left Rail */}
      <aside className="hidden md:flex w-60 shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant flex-col justify-between p-gutter-md sticky top-0 h-screen overflow-y-auto">
        {renderRailContent()}
      </aside>

      {/* Mobile Drawer */}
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

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Bar */}
        <header className="h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-md sticky top-0 z-10">
          <div className="flex items-center gap-gutter-sm flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden w-9 h-9 rounded-sm border border-light-outline-variant text-light-on-surface inline-flex items-center justify-center shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>
            {onSearchChange ? (
              <div className="flex-1 relative">
                <span
                  className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  qr_code_scanner
                </span>
                <input
                  type="search"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full pl-9 pr-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>
            ) : (
              <span className="font-label text-label-lg text-light-on-surface truncate">
                {store.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <span className="hidden lg:inline-block font-mono text-mono-sm text-light-on-surface-variant px-2.5 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant tabular-nums">
              03 Dec 2026 • 11:42 IST
            </span>
            {headerActions}
          </div>
        </header>

        <main className="flex-1 p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-lg max-w-[1360px] w-full mx-auto">
          {store.status === 'pending' && (
            <aside className="bg-warning-container rounded p-3 flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-[18px] text-on-warning-container shrink-0 mt-0.5">
                schedule
              </span>
              <p className="font-body text-body-sm text-on-warning-container">
                Store status: Pending admin verification. Your store remains hidden from patient discovery until approved.
                {store.correctionNote ? ` Correction requested: ${store.correctionNote}` : ''}
              </p>
            </aside>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
