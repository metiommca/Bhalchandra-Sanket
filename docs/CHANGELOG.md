# Changelog

## [2026-12-04]
### Added
- Created `/docs` AI Context System (`CONTEXT.md`, `MEMORY.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Modularized backend under `backend/` with MongoDB (Mongoose) replica-set ACID transactions, atomic `Counter` sequences, JWT + rotating refresh sessions, Helmet, CORS, Zod validation, rate limiting, transactional `OutboxWorker`, and Vitest/Supertest test suite.

### Changed
- Renamed `server/` directory to `backend/` (bootstrapped by [server.ts](file:///D:/Bhalchandra%20MCA/zip/server.ts)).
- Replaced JSON-file prototype persistence (`server/db.ts`) with MongoDB models and tenant-scoped repositories.
- Replaced hardcoded `TENANT-01` dashboard bill count offset and static forecast MAPE with real ledger calculations.

### Fixed
- Secured draft sales payload by computing pricing server-side instead of trusting client totals.
- Added idempotency key support to PO batch receipts (`PUR-02`) and PO cancellation (`POST /api/store/purchase-orders/:id/cancel`).
- Fixed concurrent ID generation race by adding atomic MongoDB `Counter` sequences for invoices, POs, and stores.
