# Phase 9.8 — Staging Acceptance Checklist

Date: 2026-11-11

## Objective

Feature-level acceptance for **controlled staging preparation** using evidence from Phase 9.6 dry-run, unit/API tests, and prior Phase 7–8 audits. Statuses are not based on build success alone.

## Status legend

- **PASS** — exercised with evidence under safe/test/mock conditions  
- **PARTIAL** — core path works; known gaps  
- **BLOCKED** — cannot proceed without external/provider approval  
- **NOT VERIFIED** — not executed in this phase  
- **FAIL** — broken under expected conditions  

## Module table

| Module | Status | Evidence |
|--------|--------|----------|
| Authentication | **PASS** | API auth tests; phase2 register/login/session/protected routes |
| Credits | **PASS** | Ledger + deduction in writes/video tests; phase2 credit decrement |
| Projects | **PASS** | `projects` API ownership CRUD tests |
| Landing Pages | **PASS** | phase2 create/edit/publish/public; public security tests |
| AI Writing | **PASS** | writes tests + phase2 with **test** provider (Playwright forced) |
| AI Images | **PASS** | Image provider unit tests + batch scene assets via **test** adapter in phase3 |
| Voice Studio | **PASS** | Built-in profile + preview path in phase3; cloning deferred (expected) |
| Video Studio | **PASS** (test+FFmpeg) | phase3 script→batch→render→download with test AI + local FFmpeg; live multi-scene OpenAI **NOT VERIFIED** |
| Subscribers | **PASS** | Email module API tests (Phase 7 suite within API vitest) + phase7 journey |
| Lists and Tags | **PASS** | Email module tests + Phase 7/8 carry-forward |
| Segments | **PASS** | Email module segment evaluation tests (API suite) |
| Email Templates | **PASS** | Sanitize/preview paths in email tests + phase7 |
| Email Campaigns | **PASS** | Campaign schedule/pause paths in API email tests + phase7 |
| Email Delivery | **PASS** (mock only) | Mock provider; live ESP **BLOCKED** |
| Automations | **PASS** | Automation step jobs in email module tests; consent checks covered in Phase 7 |
| Analytics | **PASS** | Persisted email analytics events in module tests |
| Background Jobs | **PASS** | Worker start smoke; job processing in API tests + E2E; idempotency/timeout fixes from prior phases |
| Admin | **PARTIAL** | Access-control patterns exist; dedicated admin E2E **NOT VERIFIED** in Phase 9 |

## Explicit non-claims

- Real SMTP/ESP delivery was **not** tested and remains **BLOCKED**.  
- Paid OpenAI image/speech/video generation was **not** executed.  
- Production HTTPS cookie behavior was config-reviewed, not live-hosted.  
- S3 storage provider end-to-end on staging hardware **NOT VERIFIED**.

## Remaining risks

- UI placeholders (bonuses/thumbnails/generic campaigns) still “Soon”.  
- Admin depth limited.  
- Live video with commercial providers unpaid/**NOT VERIFIED**.

## Approval requirements

- Live email ESP  
- Live AI cost-capped staging keys (if desired)  
- Admin acceptance expansion  
