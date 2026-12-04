# Decisions Log (ADR)

## DEC-001
- **Decision:** Use MongoDB (Mongoose ODM) with replica-set transactions as the primary database, replacing the prototype JSON file (`data/medistock-db.json`).
- **Why:** Required by PRD §8/§16/§19 and Architecture Diagram §1/§3/§8 for atomic multi-document transactions (sale + stock decrement + movement + audit + outbox) and multi-tenant indexing.
- **Alternatives considered:** Keeping JSON-file persistence (`server/db.ts`), PostgreSQL. JSON file is not horizontally scalable or production-safe; PostgreSQL contradicts the confirmed MERN stack in the PRD.
- **Impact:** Requires MongoDB replica set (`rs0`) for transactions in local/test/prod. Seed bootstrap populates initial demo data when collections are empty.
- **Date:** 2026-12-04

## DEC-002
- **Decision:** Keep backend modular code under `server/` (`server/config`, `server/models`, `server/repositories`, `server/services`, `server/controllers`, `server/routes`, `server/middlewares`, `server/validators`, `server/jobs`, `server/utils`) with `server.ts` as entrypoint, instead of moving files into a new `backend/` root folder.
- **Why:** Master Prompt §18 states not to unnecessarily restructure an existing backend; `package.json`, `tsconfig.json`, and `vite.config.ts` already run `tsx server.ts` with integrated Vite middleware.
- **Alternatives considered:** Separate `backend/` directory with separate `package.json`. Would break existing root scripts and AI Studio single-server preview.
- **Impact:** Clean modular monolith compatible with all existing npm scripts and frontend dev/prod serving.
- **Date:** 2026-12-04

## DEC-003
- **Decision:** Mount API routes on both `/api` and `/api/v1`.
- **Why:** Existing React frontend calls `/api/...` directly (`src/utils/api.ts` and `src/pages/*.tsx`), while Master Prompt §20 recommends `/api/v1/` unless the frontend requires another convention. Aliasing both costs zero duplication and preserves 100% frontend compatibility.
- **Alternatives considered:** Changing all frontend calls to `/api/v1/` or omitting `/api/v1/`.
- **Impact:** Both `/api/*` and `/api/v1/*` resolve identically.
- **Date:** 2026-12-04

## DEC-004
- **Decision:** Implement short-lived JWT access tokens + rotating refresh tokens stored in MongoDB (`RefreshSession`) and sent via `HttpOnly` cookie (`medistock_refresh`), while still returning `{ token, user, store }` in `/api/auth/login` and accepting `Authorization: Bearer <token>`.
- **Why:** Architecture Diagram §2/§4 mandates JWT + rotating refresh sessions with revocation, while the existing frontend stores `session.token` in `localStorage` and checks `/api/auth/session`.
- **Alternatives considered:** Pure in-memory opaque session map (current prototype — lost on restart) or breaking `localStorage` token flow.
- **Impact:** Survives restarts, supports revocation on logout/staff disable/store suspension, and supports `/api/auth/refresh` transparently.
- **Date:** 2026-12-04

## DEC-005
- **Decision:** Standardize error responses as `{ success: false, code, message, error, errors }`, including `error` alongside `message`.
- **Why:** Master Prompt §12 specifies `{ success: false, message, code, errors }`, while existing frontend `src/utils/api.ts` reads `data.error`. Including `error` (mirrored from `message`) guarantees backwards compatibility while adhering to the standard contract.
- **Alternatives considered:** Breaking `src/utils/api.ts` or omitting `code`/`errors`.
- **Impact:** Consistent error envelope across all endpoints and centralized error middleware.
- **Date:** 2026-12-04

## DEC-006
- **Decision:** Make `REFERENCE_DATE` configurable via `env.REFERENCE_DATE` (defaulting to current IST date `YYYY-MM-DD`, with `2026-12-03` optional for static seed replay) and remove hardcoded `TENANT-01` `billCount = 30 + ...` and hardcoded forecast `MAPE = 8.4`.
- **Why:** Production code must derive KPIs, expiry checks, and forecast MAPE from real ledger data rather than magic numbers.
- **Alternatives considered:** Keeping hardcoded `2026-12-03` and `30 +` offset.
- **Impact:** Expiry checks, daily close, and forecasts compute dynamically from persisted records. Notice today in runtime is `2026-12-04` (1 day after `2026-12-03` seed), so seed dates remain valid and testable.
- **Date:** 2026-12-04

## DEC-007
- **Decision:** Implement a MongoDB-backed `OutboxEvent` collection + in-process `OutboxWorker` (startable standalone or inside server lifecycle) instead of adding Redis/BullMQ for MVP.
- **Why:** Architecture Diagram §8 explicitly states: "Persist jobs and outbox events in MongoDB initially; add Redis only when measured load justifies it."
- **Alternatives considered:** Redis + BullMQ. Unnecessary operational dependency for 5-store pilot.
- **Impact:** Reliable async execution with lease claiming and bounded retries using only MongoDB.
- **Date:** 2026-12-04
