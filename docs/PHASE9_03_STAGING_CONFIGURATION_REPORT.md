# Phase 9.3 — Staging Configuration Report

Date: 2026-11-11

## Objective

Provide safe staging environment templates without changing local defaults.

## Files created

- `apps/api/.env.staging.example`  
- `apps/web/.env.staging.example`  

## Safe staging defaults (templates)

| Setting | Staging template |
|---------|------------------|
| `NODE_ENV` | `production` |
| `COOKIE_SECURE` | `true` |
| `EMAIL_LIVE_DELIVERY_ENABLED` | `false` |
| Email providers | `mock` |
| AI defaults | `test` |
| `RUN_LIVE_AI_TESTS` | `false` |
| Credit costs | Unchanged from product defaults |
| `JOB_WORKER_ENABLED` | `true` (or false + dedicated worker) |

## Frontend

- Only `VITE_API_URL`, `VITE_APP_NAME` (optional TTS model hint)  
- No private API keys in web env  

## Validation behavior

API `loadEnv()` uses Zod; missing `DATABASE_URL` / short `SESSION_SECRET` / invalid `WEB_ORIGIN` fail at boot. Error objects should not echo secret values (standard Zod field errors).

### Probe executed (Phase 9.6/9.7)

Intentional invalid env produced field errors only (no secret values):

```text
Invalid environment configuration:
WEB_ORIGIN: Required
DATABASE_URL: String must contain at least 1 character(s)
SESSION_SECRET: String must contain at least 32 character(s)
```

## Local defaults

`.env.example` and local development defaults were **not** rewritten for commercial provider changes.

**Note:** Local `apps/api/.env` currently sets `AI_DEFAULT_*_PROVIDER=openai` with `OPENAI_API_KEY=SET` (untracked). Playwright E2E now overrides to `test`/mock so automated validation does not inherit paid providers. Staging templates remain `test` + mock email.

## Remaining risks

Operators must supply real staging secrets outside Git. Mis-pointing `DATABASE_URL` at production remains a human risk.
