# AI Affiliate Suite

Production-oriented monorepo foundation for an AI-powered affiliate marketing platform.

## Stack

- **Web:** React, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Hook Form, Zod
- **API:** Node.js, Express, TypeScript, Prisma, PostgreSQL
- **Auth:** Argon2id passwords, opaque HTTP-only session cookies, CSRF double-submit
- **Credits:** Transaction ledger with concurrent-safe deductions

## Quick start

Prerequisites: Node 20+, pnpm 10+, PostgreSQL 18.

```bash
# 1. Install
pnpm install

# 2. Configure
cp .env.example .env
# ensure apps/api/.env DATABASE_URL points at your Postgres

# 3. Migrate
pnpm db:migrate

# 4. Run API + web
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:4000/api/health

## Scripts

| Script | Purpose |
|--------|---------|
| `pnpm dev` | API + web in parallel |
| `pnpm test` | Shared + API + web tests |
| `pnpm db:migrate` | Prisma migrate dev |
| `pnpm build` | Build all packages |

## Docs

- `docs/ARCHITECTURE.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/API_DOCUMENTATION.md`
- `docs/SECURITY.md`
- `docs/DEVELOPMENT_PROGRESS.md`

## Phase 1 scope

Working: auth, sessions, RBAC foundation, credit ledger, project CRUD, storage/AI/payment abstractions, app shell with planned-module placeholders.

Not in Phase 1: page builder, video, voice, email automation, live Stripe charges, real AI providers.
