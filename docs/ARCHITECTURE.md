# System Architecture

Derived from [MediStock_System_Architecture_0a30c40a.pdf](file:///D:/Bhalchandra%20MCA/zip/public/assets/aistudio/MediStock_System_Architecture_0a30c40a.pdf).

## High-Level Topology

```text
React Portals (Store / Patient / Admin)
   │  HTTPS / REST JSON (Bearer JWT + HttpOnly Refresh Cookie)
   ▼
Express REST API (backend/app.ts)
   ├── Security Edge: Helmet, CORS, Rate Limiting, Cookie Parser, Request ID
   ├── Auth & RBAC: JWT verification, Refresh Rotation, Active Tenant & Role Guard
   ├── Validation: Zod request schemas
   │
   ▼
Domain Modules (Modular Monolith)
   ├── Public Discovery & Patient Alerts
   ├── Auth & Store Onboarding
   ├── Inventory, Batches, FEFO & Stock Ledger
   ├── Counter Sales (POS), Drafts & Returns
   ├── Suppliers & Purchase Orders
   ├── Expenses, P&L & Daily Reconciliation
   ├── Staff Access & Demand Forecasting
   └── Admin Governance, Audit & Backup/Restore
   │
   ▼
Tenant-Aware Repositories (Mandatory storeId Scope)
   │
   ▼
MongoDB Replica Set (Mongoose + Transactions + Outbox Collection)
   │
   ├──► Background Outbox Worker (backend/jobs/outboxWorker.ts) — bounded retry + lease
   └──► Backup Snapshot & Isolated Restore Verification Service
```

## Request Lifecycle

```text
HTTP Request
   ↓
requestId + structured request logger
   ↓
Helmet + CORS + Rate Limiter
   ↓
Route (/api/* and /api/v1/*)
   ↓
Auth Middleware (JWT + active user/store check)
   ↓
RBAC & Tenant Isolation Middleware (requireStoreAccess / requireAdmin / requirePermission)
   ↓
Zod Validation Middleware
   ↓
Controller (HTTP status, response envelope)
   ↓
Service (business rules, FEFO, atomic transactions, audit + outbox writes)
   ↓
Repository (tenant-scoped MongoDB queries & conditional atomic updates)
   ↓
MongoDB Replica Set
```

## Asynchronous Outbox Pattern
- Critical mutations (sale completed, batch received/quarantined, store verified/suspended, backup snapshot) enqueue an `OutboxEvent` inside the same MongoDB transaction.
- `OutboxWorker` polls/claims pending events using an atomic lease (`lockedUntil`, `attempts`, `maxAttempts`), processes alert/notification/telemetry side effects idempotently, and moves exhausted events to `failed` status for operator review.

## Multi-Tenant Isolation
- Shared MongoDB collections with logical `tenantId` (`storeId`) partitioning for pilot affordability.
- Every store-scoped repository method requires `storeId` as an explicit first parameter.
- `requireStoreAccess` rejects missing/mismatched `x-store-id`, query `storeId`, or body `storeId` and logs a `SECURITY_CROSS_TENANT` audit event.
- Public discovery routes read only `active` (verified) stores and non-expired, non-quarantined batches via an explicit allowlisted DTO projection (no cost prices, margins, or private store records).
