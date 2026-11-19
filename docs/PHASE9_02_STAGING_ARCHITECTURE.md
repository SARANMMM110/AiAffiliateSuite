# Phase 9.2 — Staging Architecture

Date: 2026-11-11

## Objective

Design a vendor-neutral staging topology matching the existing monorepo.

## Environment separation

| Environment | Database | Secrets | Email | AI |
|-------------|----------|---------|-------|-----|
| Local | Local Postgres | Local `.env` | mock / false | stub/test/openai as configured |
| Automated test | Test DB / vitest setup | Test env | mock | test |
| Staging | **Dedicated** staging DB | Staging secrets | mock / false | test preferred |
| Production | Production DB | Prod secrets | Off until ESP approved | Explicit |

Staging must never share production DB, users, storage buckets, session secrets, or webhook secrets.

## Recommended topology

```text
[Browser] → [Web static SPA]
                │ /api reverse-proxy (optional)
                ▼
            [API process] ── PostgreSQL
                │
                ├── optional: JOB_WORKER_ENABLED=true (combined)
                └── or separate [Worker process] with JOB_WORKER_ENABLED=true
                        API has JOB_WORKER_ENABLED=false

            [Persistent storage] local disk or staging S3
            [FFmpeg] on API/worker host if video enabled
```

## Components

| Component | Role | Notes |
|-----------|------|-------|
| Web | Vite production static assets | SPA fallback required |
| API | Express HTTP | `/api/health`, `/api/ready` |
| Worker | Background jobs | New `apps/api` `worker` script |
| PostgreSQL | System of record | migrate deploy |
| Storage | Assets | Separate staging root/bucket |
| FFmpeg | Video render | Required if `VIDEO_RENDERER=ffmpeg` |
| Email | Mock only | `EMAIL_LIVE_DELIVERY_ENABLED=false` |
| AI | test/stub for automation | Paid calls not part of staging CI |

## Startup order

1. PostgreSQL available  
2. `prisma migrate deploy` + generate  
3. API (and/or worker)  
4. Web static host  

## Shutdown

API and worker handle SIGTERM/SIGINT: stop job poller, close HTTP server.

## Redis

**Not required** by current architecture. Do not introduce unless job locking needs change (future).

## Approval gates

Hosting vendor, domain, managed Postgres, storage, secrets manager — **pending operator choice**.
