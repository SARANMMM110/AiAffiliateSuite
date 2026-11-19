# Phase 9.5 — Deployment Configuration Report

Date: 2026-11-11

## Objective

Align startup/build scripts with staging topology without changing job business semantics.

## Changes implemented

| Change | Reason |
|--------|--------|
| `apps/api/src/worker.ts` | Standalone worker entry |
| `apps/api` scripts `worker`, `dev:worker` | Independent process |
| Graceful SIGTERM/SIGINT on API + worker | Clean shutdown |
| `GET /api/ready` | DB readiness (503 if DB down) |
| Staging `.env.*.example` | Safe templates |

## Build order

```bash
pnpm --filter @aas/shared build
pnpm --filter @aas/api build
pnpm --filter @aas/web build
```

## API vs worker

| Mode | API env | Worker |
|------|---------|--------|
| Combined (default) | `JOB_WORKER_ENABLED=true` | Inside API process |
| Split | `JOB_WORKER_ENABLED=false` | `pnpm --filter @aas/api worker` |

## Health

| Endpoint | Meaning |
|----------|---------|
| `/api/health` | Liveness |
| `/api/ready` | Database reachable |

Neither probes paid AI providers.

## Frontend

- `pnpm --filter @aas/web build` → `apps/web/dist`  
- SPA fallback to `index.html`  
- Proxy `/api` or set `VITE_API_URL`  

## FFmpeg

- `FFMPEG_PATH`, `FFMPEG_RENDER_TIMEOUT_MS`  
- Host must have ffmpeg/ffprobe when `VIDEO_RENDERER=ffmpeg`  
- Local machine has FFmpeg 9.0.2 (verified)

## Files changed

- `apps/api/src/index.ts`  
- `apps/api/src/worker.ts` (new)  
- `apps/api/src/routes/index.ts`  
- `apps/api/package.json`  
- `apps/api/.env.staging.example`  
- `apps/web/.env.staging.example`  
- `playwright.config.ts` (E2E forces test/mock AI + mock email; keeps FFmpeg renderer)
