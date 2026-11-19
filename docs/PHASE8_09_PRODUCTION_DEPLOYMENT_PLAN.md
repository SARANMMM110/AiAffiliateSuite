# Phase 8.9 — Production Deployment Plan

Date: 2026-11-11  
**Do not deploy from this document alone without operator approval.**

---

## 1. Infrastructure requirements

| Component | Requirement |
|-----------|-------------|
| API host | Node ≥20, long-running process |
| Web host | Static SPA (Nginx/CDN/object storage) + SPA fallback |
| PostgreSQL | Managed preferred; backups enabled |
| Worker | Same API process **or** future split with shared DB |
| Storage | Persistent disk (local) or S3-compatible |
| FFmpeg | Installed on API/worker hosts if `VIDEO_RENDERER=ffmpeg` |
| Network | HTTPS termination; `WEB_ORIGIN` / `API_URL` aligned |

**Not configured by this repo:** cloud account, DNS, TLS certs, secrets manager, APM.

---

## 2. Database

1. Snapshot/backup.  
2. `pnpm db:generate`  
3. `pnpm db:migrate:deploy` on target.  
4. Smoke: register user, credit balance, health.  
5. Rollback: restore backup (Prisma migrate down not assumed).

---

## 3. API process

Environment (minimum):

- `NODE_ENV=production`  
- `DATABASE_URL`  
- `SESSION_SECRET` (≥32 random)  
- `COOKIE_SECURE=true`  
- `WEB_ORIGIN=https://…`  
- `API_URL=https://…`  
- `JOB_WORKER_ENABLED=true`  
- AI defaults explicit (do not leave accidental stub if live intended)  
- `EMAIL_LIVE_DELIVERY_ENABLED=false` until ESP approved  
- `EMAIL_WEBHOOK_SECRET` set before enabling webhooks  
- `FFMPEG_PATH` / `FFMPEG_RENDER_TIMEOUT_MS` if rendering  

Start: `pnpm --filter @aas/api build && pnpm --filter @aas/api start`  
Health: `GET /api/health`

Graceful shutdown: ensure process manager sends SIGTERM; worker timer cleared via `stopJobWorker` if wired on signal (verify host setup).

---

## 4. Frontend

1. `pnpm --filter @aas/web build`  
2. Serve `apps/web/dist`  
3. Proxy `/api` to API **or** set public API URL without exposing secrets  
4. SPA fallback to `index.html`

---

## 5. Security checklist

- [ ] Secrets only in host secret store  
- [ ] HTTPS everywhere  
- [ ] CORS origin exact  
- [ ] Rate limits tuned  
- [ ] Upload size/MIME reviewed  
- [ ] Webhook secret set  
- [ ] No `RUN_LIVE_AI_TESTS` in prod  
- [ ] Live email remains off until DNS + ESP ready  

---

## 6. External services (decision pending)

| Service | Status |
|---------|--------|
| OpenAI / other AI | Optional; cost controls required |
| Email ESP/SMTP | **Disabled** by default |
| Stripe | Stub only |
| S3 | Optional |

SPF/DKIM/DMARC only when live email approved.

---

## 7. Operational checklists

**Deploy:** backup → migrate → API → web → health → smoke auth/credits/email mock.  
**Rollback:** previous artifact + DB restore if migration applied.  
**Incident:** disable worker / live providers via env; rotate session secret if compromise.

---

## 8. Status

Plan documented. Execution **not performed**.
