# Phase 9.0 — Project Baseline Report

Date: 2026-11-11  
Project: `D:\MMM\AI Affiliate`

---

## Objective

Establish a verified baseline before Git safety work and staging preparation.

## Files inspected

- Root `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.gitignore`, `.env.example`
- `apps/api`, `apps/web`, `packages/shared`, `packages/config`
- Prisma schema + 4 migrations
- Playwright config + `e2e/*`
- Phase 8 closeout and readiness docs
- Local env file presence (values redacted)

## Git status (pre-init)

| Item | Finding |
|------|---------|
| Git initialized | **NO** (before Phase 9.1) |
| Branches / commits | None |
| Uncommitted changes | Entire tree was unversioned |

## Runtime requirements

| Requirement | Verified |
|-------------|----------|
| Node.js | **v22.23.4** (≥20) |
| pnpm | **10.22.0** (`packageManager` field) |
| PostgreSQL | Required via `DATABASE_URL` |
| FFmpeg | Present on PATH (`ffmpeg version 9.0.2…`) |

## Architecture

```text
pnpm monorepo
├── apps/web     React 19 + Vite 6 + Tailwind 4
├── apps/api     Express + Prisma + job worker (same process by default)
├── packages/shared
└── packages/config
```

Worker historically started inside API `index.ts` via `JOB_WORKER_ENABLED`.  
Storage: local default + S3 scaffold. Email: mock; live disabled. AI defaults in `.env.example`: stub.

## Database

Migrations (order):

1. `20261109151501_phase1_foundation`
2. `20261109163844_phase2_pages_writes`
3. `20261109173749_phase3_voice_video`
4. `20261110184951_phase7_email_marketing`

## Local env files (presence only)

| File | Status |
|------|--------|
| `.env` | Present (untracked; contains SET secrets — redacted) |
| `apps/api/.env` | Present; includes `OPENAI_API_KEY=SET_REDACTED` |
| `apps/web/.env` | Present; public `VITE_*` only |
| `.env.example` | Present; placeholders |

## Test / build baseline (from Phase 8; re-validated in 9.6)

Prior closeout: API 167/13 skip, web 15, shared 3, Playwright 3, builds PASS.

**Phase 9.6 re-validation:** shared/api/web builds PASS; typecheck PASS; API 167/13 skip; web 15; shared 3; Playwright 3 PASS under forced test providers; `/api/health` + `/api/ready` PASS; worker start PASS; FFmpeg 9.0.2.

## Limitations entering Phase 9

- No Git history  
- No remote  
- No staging host  
- Live email / paid AI not approved  
- Worker not yet a documented separate process (addressed in 9.5)

## Files changed

None in 9.0 (discovery only). Git init occurs in 9.1.
