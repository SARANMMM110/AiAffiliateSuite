# Phase 9.6 — Local Staging Dry-Run Report

Date: 2026-11-11  
Project: `D:\MMM\AI Affiliate`

## Objective

Validate builds, typechecks, automated tests, Prisma, FFmpeg, API/worker health, and Playwright under **safe deterministic providers** without public deployment or paid AI.

## Files inspected

- Root `package.json`, `playwright.config.ts`, `e2e/*`
- `apps/api` / `apps/web` / `packages/shared` manifests and build outputs
- Local env key inventory (values redacted)
- Health/ready routes in `apps/api/src/routes/index.ts`

## Files changed (during 9.6)

| File | Change |
|------|--------|
| `playwright.config.ts` | Force `AI_DEFAULT_*=test`, mock email, `RUN_LIVE_AI_TESTS=false` for E2E API `webServer` so local paid OpenAI defaults are not inherited |

**Justification:** First Playwright run hung `BATCH_SCENE_ASSETS` at ~60% while local `apps/api/.env` had `AI_DEFAULT_*_PROVIDER=openai` and `OPENAI_API_KEY=SET`. Phase 9 safety forbids paid AI during validation. Overrides do not modify local development `.env` files.

## Runtime versions (verified)

| Tool | Result |
|------|--------|
| Node.js | v22.23.4 |
| pnpm | 10.22.0 |
| FFmpeg | 9.0.2-full_build |
| ffprobe | 9.0.2-full_build |

## Commands executed and results

### Builds

```text
pnpm --filter @aas/shared build  → exit 0
pnpm --filter @aas/api build     → exit 0
pnpm --filter @aas/web build     → exit 0 (chunk size warning only; ~541 kB JS)
```

### Typecheck

```text
pnpm -r --if-present typecheck
packages/shared Done
apps/api Done
apps/web Done
exit 0
```

### Prisma

```text
pnpm --filter @aas/api exec prisma validate  → schema valid, exit 0
pnpm --filter @aas/api exec prisma generate  → Client v6.19.3, exit 0
```

No `migrate reset`. No migrations applied against a new disposable DB in this phase (local DB already in use; see limitations).

### Unit / integration tests

| Suite | Result |
|-------|--------|
| `@aas/shared` vitest | **3 passed** / 0 failed |
| `@aas/api` vitest | **167 passed** / **13 skipped** (controlled-live + gated) / 0 failed |
| `@aas/web` vitest | **15 passed** / 0 failed |

Skipped tests: paid/controlled-live OpenAI/fal suites (expected; not executed).

### Playwright

| Run | Result |
|-----|--------|
| First (`pnpm test:e2e` with inherited OpenAI defaults) | phase2 **PASS**, phase3 **FAIL** (BATCH_SCENE_ASSETS stuck RUNNING 60% / 90s), phase7 **PASS** |
| Second (after forcing test/mock providers in `playwright.config.ts`) | **3 passed / 0 failed** in ~1.2m |

Evidence (second run):

- `e2e/phase2-hardening.spec.ts` — ok (~12.6s)
- `e2e/phase3-voice-video.spec.ts` — ok (~24.2s) with test adapters + FFmpeg
- `e2e/phase7-email-studio.spec.ts` — ok (~16.8s) mock email

### Runtime probes

| Check | Result |
|-------|--------|
| `GET /api/health` | **200** `status=ok` service AI Affiliate Suite version 0.3.0 |
| `GET /api/ready` | **200** `database=ok` latencyMs≈5 |
| `pnpm --filter @aas/api worker` | Started: `[worker] … job worker starting` / polling 1500ms |
| Frontend production artifacts | `apps/web/dist/index.html` present after build |
| Full interactive FE smoke outside Playwright | **NOT VERIFIED** as a separate long-lived staging compose (Playwright covered browser flows) |

API/worker started with process-env overrides: `AI_DEFAULT_*=test`, `EMAIL_LIVE_DELIVERY_ENABLED=false` (local `.env` left unchanged).

## Tests skipped / not claimed

| Item | Status |
|------|--------|
| Paid OpenAI / live image / live speech | **SKIPPED** (safety) |
| Live SMTP / ESP delivery | **SKIPPED** (`EMAIL_LIVE_DELIVERY_ENABLED=false`) |
| `prisma migrate deploy` on disposable empty DB | **NOT VERIFIED** (no separate disposable DB provisioned; would need approval/resources) |
| pg_dump / restore drill | **NOT VERIFIED** |
| Public staging URL HTTPS | **NOT VERIFIED** (no external deploy) |

## Remaining risks

1. Local developer `.env` still defaults AI to OpenAI — operators must not assume E2E safety without the Playwright overrides (now in config).
2. Disposable migration dry-run not executed.
3. Combined API+worker vs split topology not load-tested beyond smoke start.

## Approval requirements

- External staging host / DB / DNS: **pending**
- Initial git commit: **pending**
- Enabling live AI or live email on staging: **pending**
