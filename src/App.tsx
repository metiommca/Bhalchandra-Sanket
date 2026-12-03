/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AdminShell, type AdminRoute } from './components/AdminShell.tsx';
import { StoreShell, type StoreRoute } from './components/StoreShell.tsx';
import { AdminAuditBackupPage } from './pages/AdminAuditBackupPage.tsx';
import { AdminPharmaciesPage } from './pages/AdminPharmaciesPage.tsx';
import { BatchInventoryPage } from './pages/BatchInventoryPage.tsx';
import { CounterBillingPage } from './pages/CounterBillingPage.tsx';
import { ExpensesPnlPage } from './pages/ExpensesPnlPage.tsx';
import { InvoicesReturnsPage } from './pages/InvoicesReturnsPage.tsx';
import { PatientSearchPage } from './pages/PatientSearchPage.tsx';
import { PortalSignInPage } from './pages/PortalSignInPage.tsx';
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage.tsx';
import { StoreAvailabilityPage } from './pages/StoreAvailabilityPage.tsx';
import { StoreDashboardPage } from './pages/StoreDashboardPage.tsx';
import { StoreForecastPage } from './pages/StoreForecastPage.tsx';
import { StoreStaffPage } from './pages/StoreStaffPage.tsx';
import type { AuthSession, Medicine, StoreDashboardData } from './shared/types.ts';
import { apiRequest, fetchSession, setStoredToken } from './utils/api.ts';

type AppView =
  | 'patient-search'
  | 'patient-availability'
  | 'signin'
  | 'store'
  | 'admin';

export default function App() {
  const [view, setView] = useState<AppView>('patient-search');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  // Patient Discovery state
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);

  // Store Portal state
  const [storeRoute, setStoreRoute] = useState<StoreRoute>('dashboard');
  const [storeSearch, setStoreSearch] = useState('');
  const [alertCount, setAlertCount] = useState(6);
  const [billingPrefill, setBillingPrefill] = useState<{ medicineId?: string; batchId?: string } | null>(null);
  const [poPrefillMedId, setPoPrefillMedId] = useState<string | undefined>(undefined);

  // Header action triggers into Store sub-pages
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [newBillTrigger, setNewBillTrigger] = useState(0);
  const [adjustModalTrigger, setAdjustModalTrigger] = useState(0);
  const [addMedModalTrigger, setAddMedModalTrigger] = useState(0);
  const [addSupplierTrigger, setAddSupplierTrigger] = useState(0);
  const [createPoTrigger, setCreatePoTrigger] = useState(0);
  const [financePeriod, setFinancePeriod] = useState<'dec1_3' | 'today' | '7d' | 'month'>('dec1_3');
  const [recordExpenseTrigger, setRecordExpenseTrigger] = useState(0);
  const [exportPdfTrigger, setExportPdfTrigger] = useState(0);

  // Admin Portal state
  const [adminRoute, setAdminRoute] = useState<AdminRoute>('pharmacies');
  const [adminStoreCount, setAdminStoreCount] = useState(5);
  const [snapshotTrigger, setSnapshotTrigger] = useState(0);

  const refreshAlertCount = async () => {
    try {
      const dash = await apiRequest<StoreDashboardData>('/api/store/dashboard?period=today');
      setAlertCount(dash.alerts.length);
    } catch {
      // Ignore if session not store-scoped
    }
  };

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const restored = await fetchSession();
        if (!active) return;
        if (restored) {
          setSession(restored);
          if (restored.user.role === 'admin') {
            setView('admin');
            setAdminRoute('pharmacies');
          } else {
            setView('store');
            setStoreRoute(restored.user.role === 'pharmacist' ? 'billing' : 'dashboard');
            void refreshAlertCount();
          }
        }
      } finally {
        if (active) setBootstrapping(false);
      }
    };
    void restore();
    return () => {
      active = false;
    };
  }, []);

  const handleSignedIn = (newSession: AuthSession) => {
    setSession(newSession);
    setStoreSearch('');
    if (newSession.user.role === 'admin') {
      setView('admin');
      setAdminRoute('pharmacies');
    } else {
      setView('store');
      setStoreRoute(newSession.user.role === 'pharmacist' ? 'billing' : 'dashboard');
      void refreshAlertCount();
    }
  };

  const handleSignOut = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setStoredToken(null);
    setSession(null);
    setView('signin');
  };

  const handleStoreNavigate = (
    route: StoreRoute,
    prefill?: { medicineId?: string; batchId?: string }
  ) => {
    setStoreSearch('');
    if (route === 'billing') {
      setBillingPrefill(prefill ?? null);
    } else {
      setBillingPrefill(null);
    }
    if (route === 'purchases' && prefill?.medicineId) {
      setPoPrefillMedId(prefill.medicineId);
      setCreatePoTrigger((c) => c + 1);
    } else if (route !== 'purchases') {
      setPoPrefillMedId(undefined);
    }
    setStoreRoute(route);
  };

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-light-surface flex items-center justify-center p-gutter-lg">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-6 py-4 flex items-center gap-3">
          <span className="material-symbols-outlined text-[20px] text-light-primary">
            medication
          </span>
          <span className="font-label text-label-lg text-light-on-surface">
            Loading MediStock...
          </span>
        </div>
      </div>
    );
  }

  if (view === 'patient-availability' && selectedMedicine) {
    return (
      <StoreAvailabilityPage
        medicine={selectedMedicine}
        onBack={() => setView('patient-search')}
        onOpenPortalSignIn={() => setView('signin')}
      />
    );
  }

  if (view === 'signin') {
    return (
      <PortalSignInPage
        onSignedIn={handleSignedIn}
        onBackToPatientSearch={() => setView('patient-search')}
      />
    );
  }

  if (view === 'store' && session && session.store) {
    const isOwner = session.user.role === 'owner';

    const getSearchConfig = (): { placeholder?: string; showSearch: boolean } => {
      if (storeRoute === 'dashboard') {
        return {
          showSearch: true,
          placeholder: 'Scan barcode or search medicine, batch ID...',
        };
      }
      if (storeRoute === 'billing') {
        return {
          showSearch: true,
          placeholder: 'Scan barcode or type medicine name...',
        };
      }
      if (storeRoute === 'inventory') {
        return {
          showSearch: true,
          placeholder: 'Search medicine, batch code...',
        };
      }
      if (storeRoute === 'purchases') {
        return {
          showSearch: true,
          placeholder: 'Search PO ID, supplier, medicine...',
        };
      }
      if (storeRoute === 'invoices') {
        return {
          showSearch: true,
          placeholder: 'Search invoice ID, customer, medicine...',
        };
      }
      return { showSearch: false };
    };

    const renderHeaderActions = () => {
      if (storeRoute === 'dashboard') {
        return (
          <>
            <button
              type="button"
              onClick={() => setReceiveModalOpen(true)}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_box
              </span>
              <span className="font-label text-label-lg">Receive batch</span>
            </button>
            <button
              type="button"
              onClick={() => handleStoreNavigate('billing')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                point_of_sale
              </span>
              <span className="font-label text-label-lg">Start counter bill</span>
            </button>
          </>
        );
      }

      if (storeRoute === 'billing') {
        return (
          <>
            <button
              type="button"
              onClick={() => {
                handleStoreNavigate('dashboard');
                setReceiveModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_box
              </span>
              <span className="font-label text-label-lg">Receive batch</span>
            </button>
            <button
              type="button"
              onClick={() => setNewBillTrigger((c) => c + 1)}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                receipt
              </span>
              <span className="font-label text-label-lg">New bill</span>
            </button>
          </>
        );
      }

      if (storeRoute === 'inventory') {
        const canAdjust = isOwner || session.user.permissions.canAdjustStock;
        return (
          <>
            {canAdjust && (
              <button
                type="button"
                onClick={() => setAdjustModalTrigger((c) => c + 1)}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  tune
                </span>
                <span className="font-label text-label-lg">Stock adjustment</span>
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={() => setAddMedModalTrigger((c) => c + 1)}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                <span className="font-label text-label-lg">Add medicine</span>
              </button>
            )}
          </>
        );
      }

      if (storeRoute === 'purchases' && isOwner) {
        return (
          <>
            <button
              type="button"
              onClick={() => setAddSupplierTrigger((c) => c + 1)}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                store
              </span>
              <span className="font-label text-label-lg">Add supplier</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatePoTrigger((c) => c + 1)}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_shopping_cart
              </span>
              <span className="font-label text-label-lg">Create purchase order</span>
            </button>
          </>
        );
      }

      if (storeRoute === 'finance') {
        const canAccessFinance = isOwner || session.user.permissions.canViewExpenses;
        if (!canAccessFinance) return null;
        return (
          <>
            <select
              aria-label="Financial period"
              value={financePeriod}
              onChange={(e) =>
                setFinancePeriod(e.target.value as 'dec1_3' | 'today' | '7d' | 'month')
              }
              className="px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface"
            >
              <option value="dec1_3">Period: 01 Dec – 03 Dec 2026</option>
              <option value="today">Period: Today (03 Dec 2026)</option>
              <option value="7d">Period: Last 7 days</option>
              <option value="month">Period: December 2026</option>
            </select>
            <button
              type="button"
              onClick={() => setExportPdfTrigger((c) => c + 1)}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                download
              </span>
              <span className="font-label text-label-lg">Export P&amp;L PDF</span>
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setRecordExpenseTrigger((c) => c + 1)}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add_card
                </span>
                <span className="font-label text-label-lg">Record expense</span>
              </button>
            )}
          </>
        );
      }

      return null;
    };

    const searchCfg = getSearchConfig();

    return (
      <StoreShell
        activeRoute={storeRoute}
        onNavigate={(r) => handleStoreNavigate(r)}
        user={session.user}
        store={session.store}
        alertCount={alertCount}
        searchPlaceholder={searchCfg.placeholder}
        searchValue={storeSearch}
        onSearchChange={searchCfg.showSearch ? setStoreSearch : undefined}
        headerActions={renderHeaderActions()}
        onSignOut={() => void handleSignOut()}
        onOpenPatientSearch={() => setView('patient-search')}
      >
        {storeRoute === 'dashboard' && (
          <StoreDashboardPage
            user={session.user}
            searchQuery={storeSearch}
            onNavigate={handleStoreNavigate}
            onAlertsCountChange={setAlertCount}
            receiveModalOpen={receiveModalOpen}
            onCloseReceiveModal={() => setReceiveModalOpen(false)}
          />
        )}
        {storeRoute === 'billing' && (
          <CounterBillingPage
            store={session.store}
            searchQuery={storeSearch}
            prefill={billingPrefill}
            newBillTrigger={newBillTrigger}
            onBillCompleted={() => void refreshAlertCount()}
          />
        )}
        {storeRoute === 'inventory' && (
          <BatchInventoryPage
            user={session.user}
            searchQuery={storeSearch}
            onNavigate={handleStoreNavigate}
            onAlertsCountChange={setAlertCount}
            adjustModalTrigger={adjustModalTrigger}
            addMedModalTrigger={addMedModalTrigger}
          />
        )}
        {storeRoute === 'purchases' && (
          <PurchaseOrdersPage
            user={session.user}
            searchQuery={storeSearch}
            prefillMedicineId={poPrefillMedId}
            addSupplierTrigger={addSupplierTrigger}
            createPoTrigger={createPoTrigger}
            onStockChanged={() => void refreshAlertCount()}
          />
        )}
        {storeRoute === 'finance' && (
          <ExpensesPnlPage
            user={session.user}
            store={session.store}
            period={financePeriod}
            recordExpenseTrigger={recordExpenseTrigger}
            exportPdfTrigger={exportPdfTrigger}
          />
        )}
        {storeRoute === 'invoices' && (
          <InvoicesReturnsPage
            user={session.user}
            store={session.store}
            searchQuery={storeSearch}
            onReturnProcessed={() => void refreshAlertCount()}
          />
        )}
        {storeRoute === 'forecast' && isOwner && (
          <StoreForecastPage onCreatePoForMedicine={handleStoreNavigate} />
        )}
        {storeRoute === 'staff' && isOwner && <StoreStaffPage currentUser={session.user} />}
      </StoreShell>
    );
  }

  if (view === 'admin' && session && session.user.role === 'admin') {
    return (
      <AdminShell
        activeRoute={adminRoute}
        onNavigate={setAdminRoute}
        user={session.user}
        headerTitle={
          adminRoute === 'pharmacies'
            ? 'Tenant isolation & verification'
            : 'Audit trail & disaster recovery'
        }
        headerRight={
          adminRoute === 'pharmacies' ? (
            <span className="font-mono text-mono-sm text-light-on-surface-variant px-2.5 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant tabular-nums">
              {adminStoreCount} Pilot Stores • 03 Dec 2026
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setSnapshotTrigger((c) => c + 1)}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                backup
              </span>
              <span className="font-label text-label-lg">Run backup snapshot</span>
            </button>
          )
        }
        onSignOut={() => void handleSignOut()}
        onOpenPatientSearch={() => setView('patient-search')}
      >
        {adminRoute === 'pharmacies' ? (
          <AdminPharmaciesPage onStoreCountChange={setAdminStoreCount} />
        ) : (
          <AdminAuditBackupPage snapshotTrigger={snapshotTrigger} />
        )}
      </AdminShell>
    );
  }

  return (
    <PatientSearchPage
      onSelectMedicine={(med) => {
        setSelectedMedicine(med);
        setView('patient-availability');
      }}
      onOpenPortalSignIn={() => {
        if (session) {
          setView(session.user.role === 'admin' ? 'admin' : 'store');
        } else {
          setView('signin');
        }
      }}
    />
  );
}
