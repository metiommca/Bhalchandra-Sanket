# Backend TODO

- [x] Inspect PRD, Architecture Diagram, Frontend, and existing prototype server
- [x] Create `/docs` AI Context System
- [x] Install backend & test dependencies (`mongoose`, `helmet`, `cors`, `zod`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`, `vitest`, `supertest`)
- [x] Configure MongoDB replica set & `.env.example`
- [x] Implement config, env, logger, error handling, and MongoDB connection + seed bootstrap
- [x] Implement Mongoose models & indexes
- [x] Implement security middlewares (Helmet, CORS, rate limit, JWT + rotating refresh auth, RBAC, tenant isolation, Zod validator)
- [x] Implement repositories, services, controllers, routes for:
  - [x] Public Discovery & Patient Subscriptions
  - [x] Auth & Store Onboarding
  - [x] Inventory, Medicines, Batches, FEFO, Stock Ledger
  - [x] Counter Sales (POS), Drafts, Atomic Checkout, Returns Quarantine
  - [x] Suppliers & Purchase Orders
  - [x] Expenses, P&L, Daily Close
  - [x] Staff Access & Demand Forecast
  - [x] Admin Governance, Audit Logs, Backup & Restore Drill
- [x] Implement Transactional Outbox & Background Worker + Health/Readiness endpoints
- [x] Write Unit & Integration Tests (auth, tenant isolation, atomic concurrency, returns, POs, finance, admin)
- [x] Run lint, build, and full test suite; update `TODO.md` and `README.md`

## Deferred (P1/P2 Scope Not Yet in Frontend)
- [ ] `PAT-03`: Patient user accounts & profile management endpoints (`PatientProfile` model deferred until frontend adds patient login/profile screen)
- [ ] `Email provider`: Real SMTP/transactional email adapter in `OutboxWorker` (currently records delivery intent and marks outbox complete)
- [ ] `Payment gateway`: Online payment processing (explicitly out of scope for MVP per PRD §8)
