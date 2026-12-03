# Authentication, private reports, and 4NF

## Relational design

```mermaid
erDiagram
  USER ||--o{ SESSION : owns
  SESSION ||--o{ SESSION_REFRESH_TOKEN : rotates
  USER ||--o{ REPORT : owns
  USER {
    string id PK
    string email UK
    string passwordHash
    datetime createdAt
    datetime updatedAt
  }
  SESSION {
    string id PK
    string userId FK
    datetime createdAt
    datetime expiresAt
    datetime revokedAt
  }
  SESSION_REFRESH_TOKEN {
    string id PK
    string sessionId FK
    string tokenHash UK
    datetime createdAt
    datetime expiresAt
    datetime usedAt
  }
  REPORT {
    string id PK
    string userId FK
    string companySymbol
    int fiscalYear
    string reportingBasis
    enum pdfTheme
    string filename
    bytes pdf
    datetime savedAt
    datetime createdAt
  }
```

### Keys and dependencies

- `User`: candidate keys are `id` and normalized unique `email`. `id → email, passwordHash, createdAt, updatedAt`; `email → id, passwordHash, createdAt, updatedAt`.
- `Session`: candidate key is `id`. `id → userId, createdAt, expiresAt, revokedAt`.
- `SessionRefreshToken`: candidate keys are `id` and unique `tokenHash`. `id → sessionId, tokenHash, createdAt, expiresAt, usedAt`; `tokenHash → id, sessionId, createdAt, expiresAt, usedAt`.
- `Report`: candidate key is `id`. `id → userId, companySymbol, fiscalYear, reportingBasis, pdfTheme, filename, pdf, savedAt, createdAt`.

A user can independently have multiple sessions and multiple reports. In a hypothetical combined `UserSessionReport` relation, `userId →→ sessionId` and `userId →→ reportId` would be nontrivial multivalued dependencies. Combining both collections would create every session/report pair for that user, duplicating unrelated data. The final schema separates sessions and reports into their own relations, so those independent multi-valued facts do not share a table. Refresh-token history is also separated into one row per token, allowing reuse detection without a repeating token array. `savedAt` belongs to its report and needs no separate saved-report relation.

Each relation's non-key attributes depend on a candidate key, the whole key, and nothing but the key. The nontrivial multivalued dependencies are decomposed into their own relations, so this design satisfies 4NF. Audited filing fixtures remain the financial source of truth; PostgreSQL stores account data and generated private PDFs only.

## JWT and refresh flow

1. Signup normalizes email and bcrypt-hashes the password; PostgreSQL's unique index handles concurrent duplicate signups. Login uses the same generic error for unknown email and incorrect password.
2. The server creates a session and a cryptographically random refresh token. Only its SHA-256 hash is stored. The raw token is sent in an HttpOnly, SameSite=Lax cookie scoped to `/api/auth`; production also sets `Secure`.
3. The response includes a 10-minute HS256 access JWT with `sub`, `sid`, `iss`, `aud`, and `exp`. React keeps it in module memory and sends it as a Bearer token; it is not put in local storage.
4. On reload or access-token expiry, the client calls `/api/auth/refresh` with credentials. The server atomically marks the old token used and stores a new token hash. Concurrent refresh is serialized by conditional update. Reuse of any previously used token revokes that device session. Other device sessions remain active.
5. Protected requests verify JWT signature, algorithm, issuer, audience, and expiry, then check that `sid` still identifies an unrevoked, unexpired session for `sub`. Logout revokes only that session and clears its cookie.

The refresh/logout cookie endpoints require an allowed `Origin`. Express applies an explicit origin allow-list, credentialed CORS headers, and JSON-only requests. Signup, login, and refresh are rate-limited per client IP. `JWT_ACCESS_SECRET` must be set to at least 32 random bytes.

## Ownership and persistence

Only filing-backed research generation requires authentication; the public `DEMO` sample is not saved. Report persistence happens after workflow verification, document checking, and PDF rendering succeed. A persistence failure returns an error without sending the PDF. The owner comes from the checked JWT session, never a request body. Every metadata, PDF, and saved-state query includes both report ID and authenticated user ID; missing and foreign IDs both return 404.

## Local test database

`npm run test:integration` uses `server/.env` only to derive a local PostgreSQL connection. It refuses non-loopback hosts and database names other than `makesense_dev`/`makesense_test`, then creates or uses only `makesense_test` and runs `prisma migrate deploy`. It never resets or migrates `makesense_dev` in that test path and never accepts a hosted database URL.

The integration test exercises signup, duplicate email, generic login failure, cookie/session restoration, token rotation and reuse, simultaneous refresh attempts, invalid/expired/revoked access tokens, report persistence and reload, saved history, cross-user read/download/update denial, public catalog access, anonymous report denial, and workflow failure with no history entry.

## Current limitations

- Refresh sessions are stored per device, but there is no UI to list or revoke other devices yet.
- Rate limiting is in-memory per Express process. A multi-instance deployment needs shared rate-limit storage.
- The server stores PDF bytes in PostgreSQL for this initial implementation; storage quotas and retention controls are not implemented.
- Production must set `CLIENT_ORIGIN`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, and HTTPS so the refresh cookie is `Secure`.
