# Security — Phase 1

## Authentication

- Passwords hashed with **Argon2id** (`@node-rs/argon2`).
- Sessions are opaque random tokens; only SHA-256 hashes are stored.
- Cookie flags: `HttpOnly`, `SameSite=Lax` (Strict for CSRF cookie), `Secure` when `NODE_ENV=production`.
- Tokens are **not** stored in `localStorage`.

## CSRF

Mutating requests (`POST`/`PATCH`/`PUT`/`DELETE`) require header `X-CSRF-Token` matching the `aas_csrf` cookie (double-submit). Safe methods are exempt. Auth bootstrap endpoints that set cookies issue a fresh CSRF cookie on login/register.

## Authorisation

- `requireAuth` middleware attaches `req.user`.
- `requireRole('ADMIN')` for admin-only routes (none exposed in UI yet).
- Resource handlers verify `resource.userId === req.user.id` (or admin).

## Input & data

- All request bodies validated with Zod.
- Prisma parameterised queries (no raw string SQL for user input).
- API responses strip `passwordHash`, token hashes, and secrets.
- Production errors omit stack traces.

## Network controls

- Explicit CORS allowlist (`WEB_ORIGIN`).
- Helmet security headers.
- Rate limits on `/api/auth/*` and global API limiter.
- Body size limits for JSON.

## Secrets

- Validated at process start via Zod env schema.
- `.env` gitignored; `.env.example` documents placeholders only.
- AI/storage/payment credentials server-side only.

## Credits & payments (future)

- Client-reported balances are ignored; server ledger is authoritative.
- Payment success must be verified via webhook signature before credit allocation (stubbed).
- Credit allocation for purchases must be idempotent by payment reference.

## Remaining risks (accepted for Phase 1)

- Password reset delivery is console/log-only until email provider is wired.
- Local file storage is for development; production must use private object storage + signed URLs.
- No WAF / bot protection beyond rate limits.
