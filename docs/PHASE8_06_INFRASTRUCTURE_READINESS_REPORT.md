# Phase 8.6 — Infrastructure Readiness Report

Date: 2026-11-11

---

## 1. Environment variable classes (from `.env.example` + `env.ts`)

| Variable class | Examples | Local | Production |
|----------------|----------|-------|------------|
| Required core | `DATABASE_URL`, `SESSION_SECRET`, `WEB_ORIGIN`, `API_URL` | Required | Required |
| Cookie/security | `COOKIE_SECURE`, session/CSRF names, TTL | Optional defaults | `COOKIE_SECURE=true` |
| Rate limits | `RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`, `PUBLIC_EMAIL_*` | Optional | Tune per traffic |
| Storage | `STORAGE_PROVIDER`, local root / S3_* | local | Choose + harden |
| AI | `AI_DEFAULT_*`, provider keys, models | stub/test | Explicit live choices |
| Video | `VIDEO_RENDERER`, `FFMPEG_PATH`, `FFMPEG_RENDER_TIMEOUT_MS` | ffmpeg/stub | ffmpeg + binary |
| Email | `EMAIL_*_PROVIDER`, `EMAIL_LIVE_DELIVERY_ENABLED`, webhook secret | mock / false | Keep false until ESP approved |
| Credits | `CREDIT_COST_*`, `INITIAL_CREDITS` | Present | Preserve commercial review |
| Test-only | `RUN_LIVE_AI_TESTS` | false | **Must stay false** |
| Payments | `PAYMENT_PROVIDER`, Stripe | stub | **NOT IMPLEMENTED** |

Secrets must never be placed in `VITE_*` or frontend bundles.

---

## 2. Runtime topology (as built)

```text
Browser → Vite/static web → API (Express)
                              ├── Prisma → PostgreSQL
                              ├── Job worker (same process)
                              ├── Local/S3 storage
                              ├── FFmpeg (optional)
                              └── AI adapters (optional)
```

No separate worker service binary — worker starts with API when `JOB_WORKER_ENABLED=true`.

Health: `GET /api/health` (**PASS**). Dedicated readiness probe: **PARTIAL** (health only).

---

## 3. Gaps for production

| Gap | Status |
|-----|--------|
| Managed secrets store | **NOT IMPLEMENTED** |
| Horizontal worker scaling | **NOT IMPLEMENTED** (single-process worker) |
| Centralized logging/APM | **NOT IMPLEMENTED** |
| Automated backups | Ops procedure only (8.9) |
| CDN / object storage prod config | **PARTIAL** |
| Live email ESP | **BLOCKED** / disabled |

---

## 4. Status

**PARTIAL** — sufficient for controlled staging with documented operator setup; not turnkey production SaaS ops.
