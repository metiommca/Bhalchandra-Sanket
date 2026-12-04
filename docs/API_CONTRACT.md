# API Contract

All endpoints are mounted under `/api` (and aliased at `/api/v1`). Error responses use the centralized format in [ERROR_HANDLING.md](file:///D:/Bhalchandra%20MCA/zip/docs/ERROR_HANDLING.md).

## Health
- `GET /api/health` (Public) -> `200 { status: "ok", uptimeSec, timestamp }`
- `GET /api/ready` (Public) -> `200 { status: "ready", db: "connected" }` or `503`

## Public Discovery & Patient Alerts
- `GET /api/public/medicines?q=&city=` (Public, rate-limited) -> `200 { query, city, results: [{ medicine, verifiedStoreCount }], disclaimer }`
- `GET /api/public/medicines/:id/availability?city=` (Public, rate-limited) -> `200 { medicine, stores: [{ store, availableUnits, availabilityStatus, updatedLabel }] }` | `404`
- `POST /api/public/alerts/subscribe` (Public) -> Body `{ medicineId, email, city? }` -> `200 { subscription }`
- `POST /api/public/alerts/unsubscribe` (Public) -> Body `{ medicineId, email }` -> `200 { unsubscribed: true }`

## Authentication & Store Onboarding
- `POST /api/auth/login` (Public, throttled) -> Body `{ email, password, portalRole? }` -> `200 { token, user, store }` + HttpOnly `medistock_refresh` cookie | `401` | `403` | `429`
- `POST /api/auth/refresh` (Public via cookie) -> `200 { token, user, store }` (rotates refresh cookie) | `401`
- `POST /api/auth/logout` (Public/Authed) -> revokes refresh session, clears cookies -> `200 { ok: true }`
- `GET /api/auth/session` (Auth) -> `200 { token, user, store }` | `401`
- `POST /api/auth/register-store` (Public) -> Body `{ storeName, city?, address, phone, licenceNo, gstin, ownerName, email, password }` -> `201 { store, user, message }` | `409`

## Store Portal (Auth + Store Role + Tenant Isolation)
- `GET /api/store/dashboard?period=today|7d|month` -> `200 StoreDashboardData`
- `GET /api/store/medicines?q=&barcode=` -> `200 { medicines }` (includes FEFO-sorted `eligibleBatches` & `totalEligibleStock`)
- `POST /api/store/medicines` (Owner) -> Body `{ name, strength, form, packSize?, barcode?, mrp, gstRate?, reorderThreshold?, requiresPrescription?, initialBatch? }` -> `201 { medicine, batch }`
- `GET /api/store/batches` -> `200 { batches, movements, alerts }`
- `POST /api/store/batches/receive` -> Body `{ medicineId, batchCode, expiryDate, costPrice, sellingPrice?, quantity }` -> `201 { batch }`
- `POST /api/store/batches/:id/adjust` (Owner or `canAdjustStock`) -> Body `{ delta, reason }` -> `200 { batch }` | `400` | `404`
- `POST /api/store/batches/:id/quarantine` -> Body `{ reason? }` -> `200 { batch }` | `404`
- `POST /api/store/batches/:id/dispose` -> Body `{ reason? }` -> `200 { batch }` | `404`
- `POST /api/store/sales` -> Body `{ idempotencyKey, customerName?, prescriptionVerified?, paymentMethod, paymentConfirmed, items: [{ batchId, qty }] }` -> `201 { invoice }` (or `200` idempotent replay) | `400` | `409`
- `POST /api/store/sales/draft` -> Body `{ idempotencyKey, customerName?, paymentMethod?, items }` -> `200 { draft }`
- `GET /api/store/sales/drafts` -> `200 { drafts }`
- `GET /api/store/invoices` -> `200 { invoices }`
- `POST /api/store/invoices/:id/return` (Owner or `canApproveReturns`) -> Body `{ batchId, qty, reason }` -> `200 { invoice }`
- `GET /api/store/purchase-orders?supplierId=&from=&to=` -> `200 { purchaseOrders, suppliers }`
- `POST /api/store/suppliers` (Owner) -> Body `{ name, gstin, leadDays, phone? }` -> `201 { supplier }`
- `POST /api/store/purchase-orders` (Owner) -> Body `{ supplierId, status?, items: [{ medicineId, orderedQty, unitCost }] }` -> `201 { purchaseOrder }`
- `POST /api/store/purchase-orders/:id/receive` -> Body `{ medicineId, batchCode, expiryDate, receiveQty, unitCost?, allowExcessCorrection?, idempotencyKey? }` -> `200 { purchaseOrder, batch }`
- `POST /api/store/purchase-orders/:id/cancel` (Owner) -> `200 { purchaseOrder }`
- `GET /api/store/finance?period=dec1_3|today|7d|month` (Owner or `canViewExpenses`) -> `200 { period, summary, expenses, dailyCloses }`
- `POST /api/store/expenses` (Owner or `canViewExpenses`) -> Body `{ date, category, description, amount }` -> `201 { expense }`
- `POST /api/store/expenses/:id/correct` (Owner) -> Body `{ newAmount, reason }` -> `200 { expense }`
- `POST /api/store/finance/daily-close` (Owner) -> Body `{ countedCash }` -> `200 { dailyClose }`
- `GET /api/store/staff` (Owner) -> `200 { staff }`
- `POST /api/store/staff/invite` (Owner) -> Body `{ name, email, canViewExpenses?, canApproveReturns?, canAdjustStock? }` -> `201 { staff }` | `409`
- `POST /api/store/staff/:id/toggle` (Owner) -> `200 { staff }` | `404`
- `GET /api/store/forecast` -> `200 { horizonDays, windowDays, forecasts }`

## Platform Admin (Auth + Admin Role)
- `GET /api/admin/stores` -> `200 { stores }`
- `POST /api/admin/stores/:id/verify` -> `200 { store }`
- `POST /api/admin/stores/:id/suspend` -> Body `{ reason? }` -> `200 { store }`
- `POST /api/admin/stores/:id/reactivate` -> `200 { store }`
- `POST /api/admin/stores/:id/request-correction` -> Body `{ note }` -> `200 { store }`
- `GET /api/admin/audit-logs?q=` -> `200 { logs }`
- `GET /api/admin/backups` -> `200 { backups }`
- `POST /api/admin/backups/snapshot` -> `201 { snapshot }`
- `POST /api/admin/backups/:id/restore-test` -> `200 { snapshot }`
