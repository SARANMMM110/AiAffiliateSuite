# Phase 8.0 — Whole-Product Baseline Audit

Date: 2026-11-11  
Project: `D:\MMM\AI Affiliate`  
Nature: Inspection against the live monorepo. Claims from prior phase reports verified only where stated.

---

## 1. Repository / Git

| Item | Finding |
|------|---------|
| Git repository | **NOT PRESENT** (`fatal: not a git repository`) |
| Auto-init | **Not performed** (per Phase 8 rules) |
| Working tree | On-disk project preserved; no discard/clean |

---

## 2. Architecture (as implemented)

```text
pnpm monorepo
├── apps/api          Express + Prisma + PostgreSQL + job worker
├── apps/web          React 19 + Vite 6 + Tailwind 4
├── packages/shared   Zod schemas / shared types
├── packages/config   Shared TS base config
├── e2e/              Playwright (phase2, phase3, phase7)
├── infrastructure/   DB + storage READMEs
└── docs/             Phase 1–7 reports
```

**API modules:** auth, users, credits, projects, pages, writes, uploads, media, voices, videos, email  

**Background job types:** `VOICE_TRAINING`, `VOICE_PREVIEW`, `PRODUCT_ANALYSIS`, `SCRIPT_GENERATION`, `SCENE_IMAGE`, `SCENE_AUDIO`, `BATCH_SCENE_ASSETS`, `VIDEO_RENDER`, `EMAIL_SEND`, `EMAIL_CAMPAIGN_DISPATCH`, `EMAIL_AUTOMATION_STEP`

**Prisma migrations (4):** phase1 foundation → phase2 pages/writes → phase3 voice/video → phase7 email marketing  

**AI registry:** text / image / speech / voice-training adapters; defaults in `.env.example` are **stub** (fail-closed). Test adapters for CI. OpenAI / fal / ElevenLabs retained as optional adapters.

**Email delivery:** mock providers; `EMAIL_LIVE_DELIVERY_ENABLED=false`.

---

## 3. Implemented modules (code-verified)

| Module | Frontend | Backend | Classification |
|--------|----------|---------|----------------|
| Authentication | Login/register/forgot/reset | Sessions, argon2id, CSRF | **PASS** (prior + routes exist; re-verify in 8.1) |
| Dashboard | `/app` | Aggregates via credits/user | **PARTIAL** — UI present; depth TBD in regression |
| Credits | `/app/credits` | Ledger + debit/refund | **PASS** structure; costs from env |
| Projects | API | CRUD | **PASS** API; limited dedicated FE surface |
| Pages / builder | Library + builder + public `/p/:id` | CRUD, publish, sanitize | **PASS** with opt-in wiring |
| AI Writing | `/app/write` | Writes module + credits | **PASS** with test providers |
| Voice Studio | `/app/voice` | Built-in OpenAI voices, preview jobs | **PASS** built-in path; cloning **PARTIAL**/deferred |
| Video Studio | Library + editor | Analyze→script→assets→FFmpeg | **PARTIAL** — implemented; live multi-scene **NOT VERIFIED** (Phase 6) |
| Email Studio | `/app/email` | Full marketing stack + mock delivery | **PASS** mock mode (Phases 7.1–7.12) |
| Background jobs | — | Polling worker in API process | **PASS** structure; recovery limits documented |
| Storage | Local / S3 scaffold | Uploads + GeneratedAsset | **PARTIAL** — local default; S3 optional unproven in prod |
| Bonuses / Thumbnails / Campaigns (nav) | Placeholder pages | Schema `Campaign` exists; not product UI | **NOT IMPLEMENTED** (correctly labelled Soon) |

Note: Email **campaigns** live under Email Studio. Nav item **Campaigns Soon** refers to the generic `Campaign` entity UI — not a false “Soon” for Email.

---

## 4. Known defects / gaps (from code + prior verified reports)

| ID | Area | Finding | Severity | Status entering Phase 8 |
|----|------|---------|----------|-------------------------|
| G1 | Git | No repository for branch/diff discipline | Ops | **BLOCKED** tooling — do not auto-init |
| G2 | Video | Live multi-scene OpenAI image+speech+FFmpeg E2E | Product | **NOT VERIFIED** (Phase 6) |
| G3 | Video | Phase 6 risks: idempotency, timeout, cancel, ownership edge cases | Reliability | Re-check in 8.1/8.2/8.4 |
| G4 | Email UI | No subscriber edit/search; no list membership UI; no segment preview UI | UX | **PARTIAL** — API exists |
| G5 | Email | Incremental blocks ≠ full DnD canvas | UX | **PARTIAL** (accepted incremental) |
| G6 | Email | Segment-enter continuous automation | Feature | **PARTIAL** |
| G7 | Email | Live ESP/SMTP | Ops | **BLOCKED** intentionally |
| G8 | Voice | Cloning / training real providers | Feature | **PARTIAL** / deferred; built-in path primary |
| G9 | Payments | Stripe stub only | Monetization | **NOT IMPLEMENTED** |
| G10 | Unsubscribe | Bearer token in URL | Security residual | **PARTIAL** mitigated (7.12) |
| G11 | Playwright | phase2+phase3 not re-run in 7.10–7.12 closeout | Test debt | **NOT VERIFIED** until 8.1 |
| G12 | Nav naming | “Voice Training” vs built-in Voice Studio | UX clarity | Low |

---

## 5. Build & test baseline (pre–Phase 8 execution)

From Phase 7.10–7.12 closeout (to be re-executed in 8.1/8.8):

| Check | Last reported |
|-------|---------------|
| Shared / API / Web build | **PASS** |
| Typecheck all | **PASS** |
| API vitest | 167 passed / 13 skipped |
| Web vitest | 15 passed |
| Shared vitest | 3 passed |
| Email module | 18 passed |
| Playwright phase7 | 1 passed |
| Playwright phase2+3 | Not run in that closeout |

API test files under `apps/api/src`: **43** `*.test.ts`. Web: **6** test files.

---

## 6. Credit costs (from `env.ts` / `.env.example` — not invented)

| Operation | Env key | Default |
|-----------|---------|--------:|
| Write email | `CREDIT_COST_WRITE_EMAIL` | 1 |
| Write description | `CREDIT_COST_WRITE_DESCRIPTION` | 1 |
| Write post | `CREDIT_COST_WRITE_POST` | 1 |
| Instant page | `CREDIT_COST_INSTANT_PAGE` | 1 |
| Voice training | `CREDIT_COST_VOICE_TRAINING` | 10 |
| Voice preview | `CREDIT_COST_VOICE_PREVIEW` | 1 |
| Video script | `CREDIT_COST_VIDEO_SCRIPT` | 2 |
| Scene image | `CREDIT_COST_SCENE_IMAGE` | 2 |
| Scene audio | `CREDIT_COST_SCENE_AUDIO` | 1 |
| Video render | `CREDIT_COST_VIDEO_RENDER` | 5 |
| Email AI assist | `CREDIT_COST_EMAIL_AI_ASSIST` | 1 |

---

## 7. Integration dependencies

- Auth session cookie → all protected APIs + CSRF header  
- Credits ledger → writes, voice, video, email AI  
- AI registry → writes / voice / video / email assist  
- Storage → uploads, voice samples, scene assets, renders  
- Job worker (same API process) → voice, video, email  
- Shared Zod schemas → API validation + web forms  
- FFmpeg binary → video render when `VIDEO_RENDERER=ffmpeg`  
- Email mock → campaigns/automations without ESP  

---

## 8. Security concerns (baseline)

- Ownership helpers on videos/voices/email (**PASS** pattern; re-verify IDOR in 8.4)  
- Public pages / public email / tracking / webhooks (**PASS** with fail-closed webhook)  
- Product URL fetch SSRF controls (**PASS** pattern in video analyze — re-verify)  
- Upload MIME/size (**PARTIAL** — inspect in 8.4)  
- No production secret management documented beyond `.env.example`  

---

## 9. Production blockers (preliminary)

1. No Git remote/process for release discipline.  
2. Live AI keys / FFmpeg / Postgres ops not proven in a staging environment in this audit.  
3. Live email ESP decision + DNS explicitly out of scope.  
4. Payments not implemented.  
5. Video live multi-scene pipeline **NOT VERIFIED**.  
6. Worker colocated with API — scaling/ops model needs documentation (8.6/8.9).  
7. `COOKIE_SECURE=false` default — must flip for HTTPS production.

---

## 10. Recommended Phase 8 order (confirmed)

1. Regression (8.1) including **all** Playwright specs  
2. Cross-module integration (8.2)  
3. UX/nav (8.3)  
4. Security (8.4) — fix only safe high-severity  
5. Database (8.5)  
6. Infrastructure (8.6)  
7. Performance (8.7)  
8. Release verification (8.8)  
9. Deployment plan (8.9)  
10. Closeout (8.10)

---

## 11. Baseline status

**PARTIAL** product: strong foundation through Email mock-mode; Voice built-in path present; Video pipeline implemented but not live-E2E proven; placeholders for bonuses/thumbnails/generic campaigns; no Git; ready for evidence-based Phase 8 verification.
