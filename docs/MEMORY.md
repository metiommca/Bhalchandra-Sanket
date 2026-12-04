# PROJECT MEMORY

## Current State
- **Backend status:** Complete and verified (unit tests, integration tests against MongoDB 8.3.4 replica set, TypeScript check, Vite build, and live `server.ts` boot verified).
- **Current phase:** MVP P0 + implemented P1 backend complete; ready for pilot deployment with MongoDB replica set (`rs0`).

## Completed
- `/docs` AI context system (14 engineering specs + `MEMORY.md`).
- Core config (`env.ts`, `database.ts`, `logger.ts`), centralized error handling, Zod validation, Helmet/CORS/rate-limiting.
- JWT access + rotating `HttpOnly` refresh token auth with reuse detection, RBAC, and mandatory `storeId` tenant isolation.
- 17 Mongoose models & indexes (including atomic `Counter` sequences for concurrent `SaleInvoice`, `PurchaseOrder`, and `Store` IDs) + idempotent seed bootstrap.
- All domain modules: Public Discovery & Alerts, Store Onboarding, FEFO Batch Inventory & Ledger, Atomic POS Checkout & Returns Quarantine, Suppliers & POs, Expenses/P&L/Daily Close, Staff & Demand Forecasting, Admin Governance/Audit/Backup-Restore, and Transactional `OutboxWorker`.
- Unit & integration tests (`tests/unit/domain.test.ts`, `tests/integration/api.test.ts`).

## In Progress
- None (all known MVP + frontend-backed P1 backend requirements complete).

## Important Decisions
- Backend modularized under `backend/` with `server.ts` entrypoint to keep `tsx server.ts` & Vite middleware compatibility (`DEC-002`).
- Dual API mount `/api/*` and `/api/v1/*` (`DEC-003`).
- Error envelope includes both `message` and `error` for frontend compatibility (`DEC-005`).
- MongoDB `OutboxEvent` + in-process `OutboxWorker` used instead of Redis for pilot (`DEC-007`).
- Atomic `Counter` collection (`getNextSequence`) used for sequential invoice/PO/store IDs under concurrent transactions.

## Important Constraints
- MongoDB must run as a replica set (`rs0`) for multi-document ACID transactions.
- Never trust client-supplied `storeId`, `role`, or `userId`; enforce `requireStoreAccess` and `requireAdmin`.
- Never log passwords, tokens, or raw patient medicine search queries (`NFR-11`).
- Never auto-restock returned items; always quarantine in a separate batch.

## Known Issues
- None active. (Deferred P1/P2 without UI: `PAT-03` patient profiles, SMTP adapter in `OutboxWorker`, online payment gateway.)

## Next Actions
- Connect production MongoDB replica-set URI and strong `JWT_SECRET` in `.env` before deploying.

## Important Files
- [server.ts](file:///D:/Bhalchandra%20MCA/zip/server.ts) — Server bootstrap, DB connect, seed, Vite/static serving, worker lifecycle.
- [backend/app.ts](file:///D:/Bhalchandra%20MCA/zip/backend/app.ts) — Express app factory (`createApiApp`), security & API routing.
- [backend/config/database.ts](file:///D:/Bhalchandra%20MCA/zip/backend/config/database.ts) — Mongoose connection & `withDbTransaction` retry helper.
- [backend/models/Counter.model.ts](file:///D:/Bhalchandra%20MCA/zip/backend/models/Counter.model.ts) — Atomic sequence generator for concurrent invoice/PO/store creation.
- [backend/middlewares/auth.ts](file:///D:/Bhalchandra%20MCA/zip/backend/middlewares/auth.ts) & [authorize.ts](file:///D:/Bhalchandra%20MCA/zip/backend/middlewares/authorize.ts) — JWT + session checks, RBAC, tenant isolation.
- [backend/jobs/outboxWorker.ts](file:///D:/Bhalchandra%20MCA/zip/backend/jobs/outboxWorker.ts) — Lease-based transactional outbox processor.
