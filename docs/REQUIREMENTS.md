# Backend Requirements

Derived from [MediStock_PRD_MERN_be368a0f.pdf](file:///D:/Bhalchandra%20MCA/zip/public/assets/aistudio/MediStock_PRD_MERN_be368a0f.pdf) (v1.0).

## Functional Requirements

| ID | Description | Source | Priority | Backend Impact | Status |
|---|---|---|---|---|---|
| REQ-001 (FR-AUTH-01) | Users sign in to role-specific portals (`owner`, `pharmacist`, `admin`); invalid credentials return generic 401. | PRD §9 | P0 | `POST /api/auth/login`, User model, password verification | Implemented |
| REQ-002 (FR-AUTH-02) | System enforces session, role, and tenant isolation; expired session returns 401; wrong role/tenant returns 403. | PRD §9 | P0 | JWT + refresh token middleware, `requireStoreAccess`, `requireAdmin` | Implemented |
| REQ-003 (FR-AUTH-03) | Owner invites and disables staff; duplicate email rejected (409); disabled staff cannot sign in. | PRD §9 | P1 | `GET /api/store/staff`, `POST /api/store/staff/invite`, `POST /api/store/staff/:id/toggle` | Implemented |
| REQ-004 (FR-ADM-01) | Admin verifies and activates pending stores; pending stores hidden from patient search; approval records actor & time. | PRD §9 | P0 | `GET /api/admin/stores`, `POST /api/admin/stores/:id/verify`, `request-correction` | Implemented |
| REQ-005 (FR-ADM-02) | Admin suspends and reactivates stores; suspension blocks mutations & public listings while retaining history. | PRD §9 | P0 | `POST /api/admin/stores/:id/suspend`, `reactivate`, store status guard | Implemented |
| REQ-006 (FR-INV-01) | Owner creates medicine catalogue and batch records with validated name, strength, form, batch, expiry, cost; negative qty rejected. | PRD §9 | P0 | Medicine & Batch models, `GET/POST /api/store/medicines`, `POST /api/store/batches/receive` | Implemented |
| REQ-007 (FR-INV-02) | System maintains append-only stock movement ledger; receipt adds qty once; adjustments require reason; ledger equals balance. | PRD §9 | P0 | StockMovement model & repository, atomic updates | Implemented |
| REQ-008 (FR-INV-03) | Staff search catalogue by barcode or name. | PRD §9 | P1 | `GET /api/store/medicines` (supports `q` / `barcode` filter + full list) | Implemented |
| REQ-009 (FR-INV-04) | System selects eligible batches by FEFO (earliest non-expired, non-quarantined, qty > 0). | PRD §9 | P0 | FEFO sorting in medicine/batch queries and billing validation | Implemented |
| REQ-010 (FR-INV-05) | Owner or authorized staff records physical stock adjustment with reason, before/after, actor; negative result rejected. | PRD §9 | P0 | `POST /api/store/batches/:id/adjust`, `quarantine`, `dispose` | Implemented |
| REQ-011 (FR-SALE-01) | Pharmacist/owner creates and completes counter bill; expired or insufficient stock blocks completion. | PRD §9 | P0 | `POST /api/store/sales`, draft endpoints | Implemented |
| REQ-012 (FR-SALE-02) | System posts sale and stock decrement atomically; concurrent last-unit sales allow 1 success; retry with same idempotencyKey returns existing invoice. | PRD §9 | P0 | MongoDB transaction + conditional atomic stock decrement + unique `(storeId, idempotencyKey)` | Implemented |
| REQ-013 (FR-SALE-03) | Staff retrieve invoice data matching stored invoice number, items, totals, and GST fields for PDF export. | PRD §9 | P0 | `GET /api/store/invoices` | Implemented |
| REQ-014 (FR-SALE-04) | Owner or permitted staff processes approved returns; return cannot exceed sold qty; returned stock quarantined (never auto-restocked); refund recorded. | PRD §9 | P1 | `POST /api/store/invoices/:id/return` | Implemented |
| REQ-015 (FR-SALE-05) | Staff record in-store payment method (`Cash`/`UPI`); unconfirmed payment cannot finalize bill (kept as draft). | PRD §9 | P0 | `POST /api/store/sales` + `POST /api/store/sales/draft` | Implemented |
| REQ-016 (FR-FIN-01) | Owner/permitted staff records categorized expenses (positive amount, date, category); corrections logged. | PRD §9 | P0 | `POST /api/store/expenses`, `POST /api/store/expenses/:id/correct` | Implemented |
| REQ-017 (FR-FIN-02) | Owner/permitted staff views sales, COGS, expenses, and net profit reconciled to ledger. | PRD §9 | P0 | `GET /api/store/finance` | Implemented |
| REQ-018 (FR-FIN-03) | Owner exports date-filtered report data; empty period returns zero totals. | PRD §9 | P0 | `GET /api/store/finance?period=...` | Implemented |
| REQ-019 (FR-FIN-04) | Owner reconciles daily cash/UPI payments; variance computed; close action audited. | PRD §9 | P0 | `POST /api/store/finance/daily-close` | Implemented |
| REQ-020 (FR-PUR-01) | Owner manages suppliers and purchase orders (`draft`, `sent`, `partial`, `received`, `cancelled`). | PRD §9 | P0 | `GET /api/store/purchase-orders`, `POST /api/store/suppliers`, `POST /api/store/purchase-orders`, cancel support | Implemented |
| REQ-021 (FR-PUR-02) | Staff receive PO items by batch; partial receipt updates `receivedQty` and stock once; excess receipt blocked unless owner approval. | PRD §9 | P0 | `POST /api/store/purchase-orders/:id/receive` (with idempotency support) | Implemented |
| REQ-022 (FR-PUR-03) | Owner views store-scoped purchase history with date/supplier filters. | PRD §9 | P0 | `GET /api/store/purchase-orders` (optional `supplierId`, `from`, `to`) | Implemented |
| REQ-023 (FR-PAT-01) | Patient searches exact active medicine name, strength, and form; no clinical substitutes recommended. | PRD §9 | P0 | `GET /api/public/medicines` | Implemented |
| REQ-024 (FR-PAT-02) | Patient views verified active store availability with freshness timestamp; expired/quarantined excluded. | PRD §9 | P0 | `GET /api/public/medicines/:id/availability` | Implemented |
| REQ-025 (FR-PAT-03) | Patient manages own profile (opt-in account). | PRD §9 | P1 | Deferred in frontend MVP (`PatientProfile` model prepared; see TODO) | Deferred |
| REQ-026 (FR-ALT-01) | System alerts owner on low stock when eligible stock <= threshold; replenishment resolves it. | PRD §9 | P0 | Dynamic alert evaluation + Alert/Outbox sync | Implemented |
| REQ-027 (FR-ALT-02) | System alerts on upcoming expiry within configured window; expired stock flagged separately. | PRD §9 | P0 | Dashboard/Batch alert computation & worker | Implemented |
| REQ-028 (FR-ALT-03) | Patient subscribes/unsubscribes to availability notifications. | PRD §9 | P1 | `POST /api/public/alerts/subscribe`, `unsubscribe` | Implemented |
| REQ-029 (FR-AI-01) | Owner views 7-day historical demand forecast with horizon, data window, and MAPE error metric; <3 days suppresses forecast. | PRD §9 | P1 | `GET /api/store/forecast` | Implemented |
| REQ-030 (FR-AI-02) | System suggests reorder quantity using demand, stock, and lead time; owner must approve PO (no auto-order). | PRD §9 | P1 | `GET /api/store/forecast` | Implemented |
| REQ-031 (FR-REP-01) | Owner views dashboard analytics consistently filtered by date period. | PRD §9 | P0 | `GET /api/store/dashboard` | Implemented |
| REQ-032 (FR-AUD-01) | System logs sensitive actions in append-only audit log with actor, timestamp, entity, before/after, reason, requestId. | PRD §9 | P0 | AuditEvent model, `GET /api/admin/audit-logs` | Implemented |
| REQ-033 (FR-BAK-01) | Admin triggers backup snapshot and isolated restore verification reconciling batches & invoices. | PRD §9 | P0 | `GET /api/admin/backups`, `POST /api/admin/backups/snapshot`, `restore-test` | Implemented |

## Non-Functional & Assumption Requirements

| ID | Description | Source | Priority | Backend Impact | Status |
|---|---|---|---|---|---|
| REQ-034 (NFR-05/06) | Helmet headers, CORS allowlist, Zod input validation, login throttling, API rate limiting, no secret leakage. | PRD §12 | P0 | Security middleware stack | Implemented |
| REQ-035 (NFR-11/12) | Structured request/error logging with correlation IDs (redacting passwords & patient medicine queries), `/api/health` & `/api/ready`. | PRD §12 | P0 | Logger, health routes | Implemented |
| REQ-036 (ASSUMPTION) | Support dual route prefix (`/api/...` and `/api/v1/...`) to preserve frontend compatibility while honoring API versioning. | Master Prompt §20 + Frontend | P0 | Mount API router on both `/api` and `/api/v1` | Implemented |
| REQ-037 (ASSUMPTION) | Support configurable `REFERENCE_DATE` env override (defaults to real UTC/IST date; seed demo can set `2026-12-03` if needed, or seed dates align). | Existing `server.ts` | P0 | `env.ts` clock helper | Implemented |
