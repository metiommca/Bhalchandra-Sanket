# Error Handling

## Standard Error Response Shape
All API error responses flow through the centralized error handler (`backend/middlewares/errorHandler.ts`) and return:

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Human-readable description",
  "error": "Human-readable description",
  "requestId": "req-1234abcd",
  "errors": [
    { "field": "amount", "message": "Must be a positive number" }
  ]
}
```

> Note: `error` mirrors `message` for compatibility with existing frontend clients (`src/utils/api.ts`).

## Standard Error Codes & HTTP Statuses
- `BAD_REQUEST` (`400`) — Malformed payload or invalid business input
- `VALIDATION_ERROR` (`400` / `422`) — Zod schema validation failure (`errors[]` populated)
- `UNAUTHORIZED` (`401`) — Missing, invalid, or expired JWT/session
- `FORBIDDEN` (`403`) — Role mismatch, missing staff permission, suspended store, or cross-tenant violation
- `NOT_FOUND` (`404`) — Resource not found within caller's tenant scope
- `CONFLICT` (`409`) — Duplicate email, insufficient stock on atomic checkout, excess PO receipt, or duplicate state transition
- `RATE_LIMITED` (`429`) — Login throttle or API rate limit exceeded
- `INTERNAL_ERROR` (`500`) — Unexpected failure (stack trace logged internally with `requestId`, never returned in production)
