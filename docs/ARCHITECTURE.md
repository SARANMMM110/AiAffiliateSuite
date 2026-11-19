# Architecture — AI Affiliate Suite (Phase 1)

## Overview

AI Affiliate Suite is a monorepo SaaS foundation for AI-powered affiliate marketing tools. Phase 1 delivers authentication, credit ledger, project CRUD, shared abstractions (AI, storage, payments), and a professional application shell. Product modules (page builder, video, email, etc.) plug into this foundation without restructuring.

## Monorepo layout

| Path | Package | Role |
|------|---------|------|
| `apps/web` | `@aas/web` | React + Vite SPA |
| `apps/api` | `@aas/api` | Express REST API + Prisma |
| `packages/shared` | `@aas/shared` | Zod schemas, API contracts, enums |
| `packages/config` | `@aas/config` | Shared TypeScript base config |
| `infrastructure/` | — | DB notes, local storage directory |
| `docs/` | — | Architecture and progress docs |

## Runtime topology

```text
Browser (apps/web)
  └── HTTPS / Vite proxy → Express (apps/api)
        ├── Session cookie (HTTP-only, SameSite=Lax/Strict)
        ├── Prisma → PostgreSQL
        ├── StorageProvider (local or S3-compatible)
        ├── AIProvider registry (stubs in Phase 1)
        └── PaymentProvider (Stripe stub in Phase 1)
```

## Backend module map

```text
apps/api/src/
  config/          Env validation (Zod)
  database/        Prisma client singleton
  middleware/      Auth, CSRF, rate limit, errors, request id
  modules/
    auth/          Register, login, logout, me, password reset
    users/         Profile read/update
    credits/       Balance + ledger transactions (atomic)
    projects/      User-owned project CRUD
  services/
    storage/       File storage abstraction
    ai/            Provider-independent AI interfaces
    payments/      Payment provider abstraction
  validators/      Request schemas (re-export shared + local)
  routes/          Route mounting
  app.ts           Express composition
  index.ts         Process entry
```

## Frontend structure

```text
apps/web/src/
  app/             Providers (Query, Auth)
  components/ui/   Design-system primitives (shadcn-style)
  layouts/         Auth layout + App shell (sidebar/topbar)
  pages/           Login, register, forgot/reset, dashboard, placeholders
  routes/          Router + protected route guards
  hooks/           Auth and credits hooks
  services/        API client (credentials: include)
  lib/             Utilities, cn(), form helpers
```

## Session strategy

- Opaque session token stored in PostgreSQL (`UserSession`).
- Cookie name: `aas_session` — `HttpOnly`, `Secure` in production, `SameSite=Lax`.
- CSRF: double-submit cookie (`aas_csrf`) + `X-CSRF-Token` header on mutating requests.
- Sessions expire; logout revokes the row.

## Credit ledger

Credits are **never** a lone mutable integer without history. `CreditAccount.balance` is the current balance, updated only inside a Prisma interactive transaction that also inserts a `CreditTransaction` with `previousBalance`, `amount`, `resultingBalance`, and `type`. Concurrent deductions use `SELECT … FOR UPDATE` semantics via Prisma `$transaction` + conditional update (`balance >= amount`).

## Extensibility rules

1. Feature modules live under `apps/api/src/modules/<feature>` and `apps/web/src/pages/<feature>`.
2. Shared request/response contracts belong in `@aas/shared`.
3. AI/storage/payments are behind interfaces; swap providers via env without changing callers.
4. Do not put secrets in the frontend bundle.

## Assumptions (Phase 1)

- Single-tenant deployment per environment (multi-tenant org model deferred).
- Default registration role is `USER`; `ADMIN` is seeded for local development only.
- New users receive an initial credit grant configured by `INITIAL_CREDITS` (default `0` until product pricing is approved).
- Password reset emails are logged in development (no SMTP provider wired yet).
