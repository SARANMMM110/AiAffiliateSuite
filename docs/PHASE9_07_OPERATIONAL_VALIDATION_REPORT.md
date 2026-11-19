# Phase 9.7 — Operational Validation Report

Date: 2026-11-11

## Objective

Confirm staging-oriented security and operational controls without disabling protections or introducing paid monitoring.

## Files inspected

- `apps/api/src/app.ts` (CORS, CSRF, morgan redaction)
- `apps/api/src/middleware/csrf.ts`, `apps/api/src/modules/auth/auth.service.ts`
- `apps/api/src/config/env.ts` (+ env validation failure probe)
- AI provider error redactors (`openai.*.ts`, `fal.image.provider.ts`, `elevenlabs.provider.ts`)
- Health/ready routes, worker entry, staging env examples
- `.gitignore` + secret scan (ripgrep high-entropy patterns)

## Files changed

None dedicated to 9.7 (relies on prior Phase 9.5 health/worker work and 9.6 Playwright safety override).

## Security checks

| Control | Status | Evidence |
|---------|--------|----------|
| Authentication | **PASS** | Session cookies + auth module tests + phase2 E2E |
| Authorization / ownership | **PASS** | Module tests (projects, media, videos, uploads) + Phase 8 audit carry-forward |
| CSRF | **PASS** | `csrfProtection` middleware; `X-CSRF-Token` in tests/E2E |
| CORS | **PASS** | `origin: WEB_ORIGIN` only |
| Cookie secure (staging) | **PASS** (config) | Template `COOKIE_SECURE=true`; local remain false for HTTP |
| Secret handling | **PASS** (repo) | `.env*` ignored; no `sk-`/PEM matches in source scan; local secrets SET untracked |
| Request validation | **PASS** | Zod schemas across modules (prior phases) |
| Upload validation | **PASS** | uploads tests present |
| SSRF | **PASS** | helper + Phase 8 report; public URL analyze blocked patterns |
| Webhook signature | **PASS** (fail-closed) | Phase 7/8 email webhook behavior |
| Email HTML sanitization | **PASS** | Email studio + phase7 XSS probes |
| Logging redaction | **PASS** | morgan `redacted-url`; AI providers strip keys/Bearer |
| Production error responses | **PARTIAL** | Generic 503 ready body; deeper inventory from Phase 8 |
| No private keys in FE bundle | **PASS** | Web env only `VITE_*`; staging web example has no API keys |

### Env validation probe (executed)

With invalid `SESSION_SECRET` / empty `DATABASE_URL`, boot fails with field messages only — **no secret values echoed**:

```text
FAIL_EXPECTED: Invalid environment configuration:
WEB_ORIGIN: Required
DATABASE_URL: String must contain at least 1 character(s)
SESSION_SECRET: String must contain at least 32 character(s)
```

### Secret scan

| Class | Result |
|-------|--------|
| Confirmed secret in tracked source | **None found** |
| Confirmed secret untracked local `.env` | `OPENAI_API_KEY`, `DATABASE_URL`, `SESSION_SECRET` **SET** (ignored) |
| Pattern search (`sk-…`, PEM, AKIA…) in non-env tree | **No matches** (rg exit 1) |
| Scan status | **PASS** for commit-ready tree; local secrets must stay ignored |

## Operational logging categories (recommended)

| Category | What to log |
|----------|-------------|
| API startup | APP_NAME, NODE_ENV, port, AI provider **names** (not keys), worker enabled |
| API requests | method, redacted URL, status, latency |
| Worker startup | worker id, poll interval |
| Job execution | job type/id, status, duration, failure **code/message** (redacted) |
| AI provider errors | provider name + redacted error text |
| Email delivery | mock/smtp mode flag, campaign/delivery ids (not SMTP passwords) |
| Video rendering | renderer name, timeouts, FFmpeg exit codes |
| Database errors | Prisma error codes; never connection string |

## Backup and recovery

Documented procedure in `PHASE9_04_DATABASE_DEPLOYMENT_REPORT.md`.  
**Restore test against disposable DB:** **NOT VERIFIED** (no disposable DB created this phase).

## Monitoring (minimum, vendor-neutral)

| Signal | Source idea |
|--------|-------------|
| API availability | `/api/health` probe |
| API readiness | `/api/ready` (DB) |
| API error rate | reverse-proxy / app status codes |
| Worker availability | process supervisor + job age metrics |
| Failed jobs / backlog | DB job table queries |
| Database availability | ready check + Postgres metrics |
| Storage failures | upload/render error logs |
| FFmpeg failures | render job errors |
| Resource usage | host CPU/RAM/disk |

Do **not** purchase monitoring SaaS without approval.

## Remaining risks

- Capability-URL unsubscribe residual (Phase 8)
- No secrets manager wired
- Local OpenAI defaults can reintroduce paid risk outside Playwright if operators run ad-hoc browsers against a live-key API
- S3 production path unproven

## Approval requirements

- Secrets manager choice
- Monitoring tooling choice
- Backup hosting / retention policy
- HTTPS staging certificate approach
