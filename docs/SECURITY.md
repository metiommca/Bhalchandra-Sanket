# Security Policy

## Authentication & Sessions
- **Password Hashing:** `crypto.scryptSync` with 16-byte random salt (`salt:derivedHex`) verified via `crypto.timingSafeEqual`.
- **JWT Access Token:** Signed with HS256 using `JWT_SECRET` (env variable; never hardcoded in production), short-lived (`JWT_ACCESS_TTL`, default `15m` or `12h` compatible with session flow; paired with rotating refresh token).
- **Rotating Refresh Session:** Opaque random token hashed with SHA-256 and stored in `RefreshSession` collection (`expiresAt`, `revokedAt`), transmitted in `HttpOnly; SameSite=Lax; Path=/` cookie (`Secure` in production). Refresh rotates token and revokes prior session; logout/disable/suspend revokes active sessions.
- **Disabled / Suspended Enforcement:** `requireAuth` checks `user.status === 'active'` on every request; `requireStoreAccess` checks `store.status !== 'suspended'` on mutations and rejects login for suspended stores.

## Authorization
- **RBAC:** `owner`, `pharmacist`, `admin`.
- **Fine-grained Staff Permissions:** `canViewExpenses`, `canApproveReturns`, `canAdjustStock` evaluated server-side from the authenticated database user record.
- **Object & Tenant-Level Authorization:** Every query/update on tenant-owned collections filters by `req.authStore.id`. Client-supplied `userId`, `role`, `storeId` are never trusted to elevate scope.

## HTTP & Input Security
- **Helmet:** Security headers applied globally (with CSP tuned only if needed for Vite dev mode).
- **CORS:** Configured via `CORS_ORIGINS` env allowlist with `credentials: true`.
- **Rate Limiting:**
  - Global API rate limit (`express-rate-limit`).
  - Public discovery rate limit.
  - Per-email + IP login throttling (`429 Retry-After`) blocking brute-force attempts (5 failures -> 5 min lockout).
- **Body Size & Injection Prevention:** `express.json({ limit: '1mb' })`, strict Zod schema validation, Mongoose parameterized queries (no raw `$where` or unvalidated operator objects from `req.body`/`req.query`).

## Sensitive Data & Logging Redaction
- Never expose `passwordHash`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `MONGODB_URI`, or `GEMINI_API_KEY` in responses or logs.
- User DTOs always pass through `sanitizeUser` stripping `passwordHash`.
- Request logs record `requestId`, `method`, `path` (without raw patient search query strings), `statusCode`, `durationMs`, and `userId`/`storeId` when authenticated.
