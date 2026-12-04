# MediStock — Project Context

## Overview
- **Project name:** MediStock (Smart Pharmacy Management System)
- **Purpose:** City-level multi-tenant SaaS platform enabling independent pharmacies to manage batch-level inventory (FEFO), atomic counter billing (POS), procurement, categorized expenses & P&L, daily cash/UPI reconciliation, staff permissions, and demand forecasting, while enabling patients to search verified local medicine availability.
- **Target users:**
  - **Store Owner:** Manages store catalogue, batches, suppliers, purchase orders, expenses, P&L, daily close, returns approval, staff access, and demand forecasts.
  - **Pharmacist / Staff:** Performs counter billing (POS), batch receipt, and permission-gated stock adjustments, expenses, or returns.
  - **Patient (Public / Optional Account):** Searches exact active medicines and verified store availability; opts in/out of availability alerts.
  - **Platform Admin:** Verifies/activates/suspends stores, requests onboarding corrections, reviews append-only audit logs, and triggers/tests backup snapshots.

## Core Modules
1. **Auth & Onboarding:** JWT access + rotating HttpOnly refresh sessions, role/tenant authorization, login throttling, store registration, staff invitation/toggle.
2. **Public Patient Discovery & Alerts:** Exact active medicine search, verified store availability with freshness timestamp, opt-in/out availability subscriptions.
3. **Catalogue & Batch Inventory:** Shared medicine catalogue, tenant-scoped batches, FEFO ordering, stock movement ledger, physical stock adjustment, quarantine & disposal.
4. **Counter Billing (POS) & Returns:** Atomic multi-line checkout with idempotency key, expiry/prescription/stock guards, draft persistence, PDF invoice data, return-to-quarantine workflow.
5. **Suppliers & Procurement:** Managed suppliers, purchase orders (`draft`/`sent`/`partial`/`received`/`cancelled`), partial/full batch receipt with excess-receipt guard.
6. **Expenses, P&L & Daily Close:** Categorized expenses with correction log, net sales/COGS/margin summary, daily cash & UPI reconciliation.
7. **Forecasting & Outbox Worker:** 7-day demand baseline & reorder suggestions (suppressed if <3 sales days), MongoDB transactional outbox + background worker for alerts/tasks.
8. **Admin Governance, Audit & Recovery:** Store verification/suspension, append-only audit log, backup snapshot & isolated restore verification.

## Technology Stack
- **Runtime & Language:** Node.js v22, TypeScript (ESM via `tsx`), Express 4
- **Database:** MongoDB 8.x (Mongoose ODM, replica-set transactions, shared collections with `tenantId`)
- **Frontend:** React 19, Vite, Tailwind CSS v4, jsPDF
- **Security & Validation:** Helmet, CORS, Zod, JWT (`jsonwebtoken`), `scrypt` password hashing, `express-rate-limit`, `cookie-parser`
- **Testing:** Vitest + Supertest (unit & integration)

## Backend Architecture
- Modular monolith inside `backend/` (`config`, `constants`, `models`, `repositories`, `services`, `controllers`, `routes`, `middlewares`, `validators`, `jobs`, `utils`) bootstrapped by `server.ts`.
- Strict layer boundaries: Routes -> Middlewares -> Controllers -> Services -> Repositories -> MongoDB Models.

## Current Implementation Status & Phase
- **Phase:** Transitioning from AI Studio JSON-file prototype (`server.ts` + `server/db.ts`) to production-ready modular MERN backend (MVP P0 + implemented P1 features).
- **Important Constraints:**
  - Must remain 100% compatible with existing frontend endpoints (`/api/public/*`, `/api/auth/*`, `/api/store/*`, `/api/admin/*`) and TypeScript types (`src/shared/types.ts`).
  - Currency: INR; Display timezone: `Asia/Kolkata` (IST); Storage timestamps: UTC ISO-8601.
  - Non-goals (out of scope): online medicine ordering/payment gateway, home delivery, prescription file uploads, clinical diagnosis/substitutes, wholesaler portal.
