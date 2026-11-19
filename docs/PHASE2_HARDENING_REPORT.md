# Phase 2 Hardening & Verification Report

Date: 2026-11-09  
Scope: verification and quality improvements only — no Phase 3 work, no architecture rewrite.

## Changes made

### AI provider (Task 1)

- Hardened `apps/api/src/services/ai/openai.provider.ts`: request timeout, rate-limit / invalid-response mapping, secret scrubbing in error messages, model selection via `OPENAI_MODEL`.
- Added `openai.provider.test.ts` covering not-configured state, rate-limit scrubbing, successful mocked completion, and a gated live call when `OPENAI_API_KEY` is present.
- Confirmed registry resolution: `AI_DEFAULT_TEXT_PROVIDER=openai|test|stub`; production blocks the test provider.
- Confirmed API keys are read only on the backend (`apps/api` env). Vite exposes only `VITE_*` values.

### Page Builder (Task 3)

- Canvas click-to-select with visible selection outline.
- Layer drag-and-drop reorder plus move up/down controls.
- Responsive preview widths (desktop / tablet / mobile).
- Expanded styling controls (align, font size, width %, margins, padding, colours, container max width).
- Save-state feedback (`Unsaved changes` / `Saving…` / `All changes saved`) and clearer empty / load-error states.
- Live countdown ticking in `PageRenderer` (and a fixed, non-user-controlled countdown script in HTML export).
- All nine element types preserved; custom HTML remains sanitised server-side.

### Public viewer / HTML export (Task 4)

- Export template: viewport meta, mobile CSS, sanitised custom HTML, fixed countdown helper (not user-authored JS).
- Public payload remains `{ title, publicId, document, publishedAt }` only — no email / userId.

### Storage (Task 5)

- Added `DELETE /api/uploads/:id` (owner/admin, soft-delete asset + storage delete).
- Added uploads integration tests for auth upload, retrieval, ownership rejection, MIME rejection, delete.

### Credits (Task 6)

- Added hardening tests for insufficient balance, refund on provider failure, successful single debit, concurrent generation without overdraft, and duplicate payloads billed separately.

### Playwright E2E (Task 2)

- Added root Playwright config + `e2e/phase2-hardening.spec.ts`.
- Scripts: `pnpm test:e2e`, `pnpm test:e2e:install`.
- Local auth rate limit raised for development (`AUTH_RATE_LIMIT_MAX=200`); rate limiters skipped when `NODE_ENV=test`.

## Real AI verification results

| Check | Result |
|-------|--------|
| Provider registry / OpenAI config path | Verified in code + unit tests |
| Backend-only API key handling | Verified (`OPENAI_API_KEY` is API env only) |
| Model via env (`OPENAI_MODEL`) | Verified |
| Mocked OpenAI success / rate-limit / secret scrubbing | Passed (`openai.provider.test.ts`) |
| Live OpenAI email / description / post generation | **Not performed** |
| Live credit debit + refund against real OpenAI | **Not performed** |

**Blocked live test:** no `OPENAI_API_KEY` is configured in the local API environment (`apps/api/.env` uses `AI_DEFAULT_TEXT_PROVIDER=test` and does not set a key).  

**Exact live test that remains:** with a development key set only in local env (never committed), set `AI_DEFAULT_TEXT_PROVIDER=openai`, then run:

```bash
pnpm --filter @aas/api exec vitest run src/services/ai/openai.provider.test.ts
```

and a manual or API call to `/api/writes/generate` for EMAIL, DESCRIPTION, and POST while asserting one debit on success and a `REFUND` on forced failure. Do not commit credentials.

Deterministic generation under the `test` provider was verified end-to-end (API + Playwright) and is not claimed as live OpenAI proof.

## Actual browser test results

Command: `pnpm test:e2e`  
Result: **1 passed** (`e2e/phase2-hardening.spec.ts` · chromium · ~15.6s)

Covered flow:

1. Registration  
2. Protected navigation (Pages / Write / Credits)  
3. Pages library empty state  
4. Create + edit page title  
5. Add/edit elements (text, countdown, button)  
6. Save draft + reload persistence  
7. Publish  
8. Open public page (content + countdown)  
9. Export HTML download (sanitised content, viewport present)  
10. Generate AI writing (`test` provider)  
11. Credit balance decrements by 1  
12. Logout + protected `/app/pages` redirects to `/login`

Notes:

- E2E uses isolated emails against the local Postgres database from `apps/api/.env` (not production).
- Auth rate limiting temporarily blocked early E2E retries; cleared by API restart + higher local `AUTH_RATE_LIMIT_MAX`.

## Page Builder improvements

| Area | Status |
|------|--------|
| Element positioning (order) | Improved via DnD + ↑/↓ |
| Drag-and-drop | Layer list DnD reorder |
| Selection | Canvas + layers selection with outline |
| Responsive preview | Desktop / tablet / mobile frame widths |
| Styling controls | Expanded inspector style + page settings |
| Save-state feedback | Dirty / saving / saved indicator |
| Empty / error states | Canvas empty, layers empty, load error alert |
| Unsafe HTML / arbitrary JS | Not introduced for user content |

Remaining builder limitation: free-form absolute canvas positioning is still ordered-block layout (by design for Phase 2 schema).

## Security findings

| Finding | Severity | Notes |
|---------|----------|-------|
| Draft pages not publicly readable | OK | 404 until `PUBLISHED` |
| Public payload omits private user fields | OK | No email/userId |
| Custom HTML sanitised on save/export | OK | Scripts / onerror stripped |
| Export includes fixed countdown `<script>` | Info | App-controlled helper only; user HTML cannot inject scripts |
| Upload ownership enforced | OK | Cross-user GET → 403 |
| Invalid MIME rejected | OK | |
| CSRF on mutating routes | OK | Existing Phase 1 behaviour |
| Auth rate limiting | OK | Can block rapid local E2E; production should keep tight limits |

## Credit verification results

| Scenario | Result |
|----------|--------|
| Successful generation → single debit + persisted writing | Passed |
| Failed generation → refund restores balance | Passed |
| Insufficient balance → 402 before work | Passed |
| Concurrent writes without overdraft | Passed (3/8 succeed with 3 credits) |
| Duplicate identical payloads | Passed (two separate debits / records) |
| Concurrent ledger deductions (Phase 1) | Passed (regression) |

All credit mutations remain server-side via `applyCreditTransaction` atomic conditional updates.

## Storage verification results

| Scenario | Result |
|----------|--------|
| Authenticated upload | Passed |
| MIME validation | Passed |
| Owner retrieval | Passed |
| Unauthorised retrieval | 403 |
| Delete (where supported) | Passed |
| Post-delete retrieval | 404 |

### Moving from local storage to S3-compatible storage

Must change / complete:

1. Implement real `S3StorageProvider` methods (`putObject`, `getObject`, `deleteObject`, `exists`, `getSignedUrl`) — currently placeholders.
2. Set `STORAGE_PROVIDER=s3` plus `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, credentials, `S3_FORCE_PATH_STYLE` as needed.
3. Prefer short-lived signed URLs for browser asset access instead of streaming every file through `/api/uploads/:id` (keep auth checks / ownership mapping).
4. Ensure delete removes both DB `GeneratedAsset` row state and the remote object; handle eventual-consistency / retry.
5. Configure CORS on the bucket if the browser loads assets directly.
6. Keep MIME/size validation in the API before `putObject`.
7. Plan key prefixes (`users/{userId}/…`) and lifecycle rules for orphans.

## Regression test results

Executed after hardening changes:

| Suite | Result |
|-------|--------|
| `@aas/shared` | 3/3 passed |
| `@aas/api` | 25/25 passed |
| `@aas/web` | 3/3 passed |
| Playwright E2E | 1/1 passed |
| **Total** | **32/32 passed** |

Existing Phase 1/2 tests were not removed or weakened.

## Remaining issues

1. Live OpenAI verification still blocked until a non-committed development API key is available.
2. `S3StorageProvider` is still a stub — local storage only for real uploads.
3. Opt-in form submission remains deferred (email phase).
4. Builder positioning is ordered/stacked, not free-drag absolute layout.
5. Auth rate limiting can impede dense local browser automation unless limits are raised or the API process is restarted.
6. Public/export countdown script is fixed template JS (safe), but CSP policy for exports is not yet defined.

## Readiness recommendation for Phase 3

**Ready to start Phase 3** with the following caveats:

- Treat live OpenAI wiring as a staging gate: configure `OPENAI_API_KEY` + `AI_DEFAULT_TEXT_PROVIDER=openai` in a non-source-controlled environment and run the gated provider test before relying on production generation.
- Keep storage on local provider until the S3 adapter is implemented if Phase 3 needs durable assets.
- Phase 2 Pages + AI Writing features are functionally verified (API, credit ledger, public/export security, builder UX hardening, Playwright happy path) and the prior suite remains green.

Do not start Phase 3 work under this hardening task — recommendation only.
