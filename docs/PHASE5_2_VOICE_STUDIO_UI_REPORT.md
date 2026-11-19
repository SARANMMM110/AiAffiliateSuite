# Phase 5.2 — OpenAI Built-in Voice Studio UI

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Basis: `docs/PHASE5_0_OPENAI_SPEECH_MIGRATION_PLAN.md`, `docs/PHASE5_1_OPENAI_SPEECH_BACKEND_REPORT.md`

**Scope:** Voice Studio frontend for OpenAI built-in voices (catalog, disclosure, create, preview UX, cloning deferral, video selector labels, tests).  
**Not in scope:** Speech provider cutover, paid API calls, voice cloning, backend contract changes, Prisma/env changes.

---

## 1. Status summary

| Item | Status |
|------|--------|
| Built-in voice catalog UI (shared `voicesForModel`) | **PASS** |
| Model-specific voice options (`tts-1` 9 / `gpt-4o-mini-tts` 13) | **PASS** |
| AI-generated disclosure + `aiGeneratedAcknowledged: true` | **PASS** |
| `POST /api/voices/built-in` client wiring | **PASS** |
| Create loading / duplicate-submit prevention / API errors | **PASS** |
| READY built-in + legacy profile display | **PASS** |
| Preview loading / success / failure (mocked client) | **PASS** |
| Cloning actions unavailable + deferred copy | **PASS** |
| Video Studio voice selector labels | **PASS** |
| Phase 5.2 frontend tests (12) | **PASS** |
| Full `pnpm test` | **PASS** |
| Provider defaults unchanged | **PASS** |
| Paid API calls | **PASS** (none) |
| Controlled-live / preview live-verified against OpenAI | **NOT VERIFIED** (intentionally not run) |
| `AI_DEFAULT_SPEECH_PROVIDER=openai` cutover | **BLOCKED** (separate approval; not Phase 5.2) |

---

## 2. Files created and modified

### Created

| File | Purpose |
|------|---------|
| `apps/web/src/lib/openai-builtin-voices.ts` | UI helpers: model-aware catalog via shared `voicesForModel`, labels, built-in detection, list subtitles |
| `apps/web/src/lib/openai-builtin-voices.test.ts` | Catalog / model / label / subtitle unit tests |
| `apps/web/src/pages/voice-studio-page.test.tsx` | Voice Studio built-in create, ack, preview, cloning-deferral tests |
| `apps/web/src/pages/video-voice-selector.test.tsx` | Video library selector shows built-in vs legacy labels |
| `docs/PHASE5_2_VOICE_STUDIO_UI_REPORT.md` | This report |

### Modified

| File | Change |
|------|--------|
| `apps/web/src/services/voices.ts` | `createBuiltInVoice` → `POST /api/voices/built-in` using `CreateBuiltInVoiceProfileInput` |
| `apps/web/src/pages/voice-studio-page.tsx` | Built-in picker, disclosure, create/list/preview UX; cloning UI removed/deferred |
| `apps/web/src/pages/video-studio-page.tsx` | Option labels distinguish OpenAI built-in vs legacy profiles |
| `apps/web/src/vite-env.d.ts` | Optional `VITE_OPENAI_TTS_MODEL` for catalog alignment |

### Not modified

- `apps/api/.env` (including `AI_DEFAULT_SPEECH_PROVIDER=test`)
- Speech / image / text provider defaults
- Credit costs or debit/refund behavior
- Backend speech providers, routes, or API contracts
- ElevenLabs / fal.ai adapters
- Prisma schema / migrations
- FFmpeg / video-rendering behavior
- Controlled-live test gates (`RUN_LIVE_AI_TESTS` not set)

---

## 3. UI changes implemented

### Voice Studio

- **OpenAI built-in voices panel** with radio catalog sourced from shared `voicesForModel` (default UI model `tts-1` → 9 voices; optional `VITE_OPENAI_TTS_MODEL` can surface the 13-voice `gpt-4o-mini-tts` set).
- **Disclosure** (exact product copy):  
  “These are built-in AI-generated voices provided by OpenAI. They are not cloned from your personal voice.”
- **Acknowledgement checkbox** required before Save; create body always sends `aiGeneratedAcknowledged: true` (not voice-cloning consent).
- Optional **display name** field mapped to schema `name`.
- **Create** calls `voicesApi.createBuiltInVoice`; button disabled while pending; success message + list refresh; API validation errors shown in `voice-error`.
- **Saved voices** empty / loading / list states; built-in badge vs legacy badge; soft-delete preserved via existing delete action.
- **Preview** for READY profiles via existing `POST /api/voices/:id/preview`; loading / queued success / error states; no automatic retries.
- **Cloning deferred** banner:  
  “Personal voice cloning is not available in this release. You can use the built-in AI voices for narration.”  
  No sample upload / train controls in the UI. Backend train routes and legacy profiles remain.

### Video Studio

- Voice `<select>` options for READY profiles show `(OpenAI built-in)` for `source === openai_builtin`; legacy/other keep subtitle-style labels.
- No scene-audio or render jobs triggered for UI verification.

---

## 4. API integration details

| Action | Endpoint / client | Contract used |
|--------|-------------------|---------------|
| List | `GET /api/voices` via `listVoices()` | Existing `VoiceProfileSummary` (`source`, `providerVoiceId`, `status`, …) |
| Create built-in | `POST /api/voices/built-in` via `createBuiltInVoice()` | `CreateBuiltInVoiceProfileInput`: `builtInVoiceId`, `aiGeneratedAcknowledged: true`, optional `name` |
| Detail | `GET /api/voices/:id` via `getVoice()` | Existing detail + `previewUrl` |
| Preview | `POST /api/voices/:id/preview` via `previewVoice(id, text)` | Existing `{ jobId, status }`; backend uses profile `providerVoiceId` |
| Delete | `DELETE /api/voices/:id` via `deleteVoice()` | Existing soft-delete |

No frontend training-job or sample-asset creation for built-in profiles. Catalog is not hard-duplicated: UI reuses `@aas/shared` `voicesForModel`.

---

## 5. Test cases and actual results

### Helper tests — `openai-builtin-voices.test.ts`

| Case | Result |
|------|--------|
| `tts-1` / `tts-1-hd` → 9 voices | **PASS** |
| `gpt-4o-mini-tts` → 13 voices | **PASS** |
| Label formatting + `isBuiltinVoiceProfile` | **PASS** |
| Built-in / legacy subtitles | **PASS** |

### Voice Studio — `voice-studio-page.test.tsx`

| Case | Result |
|------|--------|
| Catalog render + acknowledgement required | **PASS** |
| Successful create + list refresh + payload fields | **PASS** |
| Duplicate-submit prevention while pending | **PASS** |
| API validation error surfacing | **PASS** |
| READY built-in + legacy display; preview queued | **PASS** |
| Preview failure error | **PASS** |
| Cloning actions unavailable | **PASS** |

### Video selector — `video-voice-selector.test.tsx`

| Case | Result |
|------|--------|
| READY built-in and legacy options with distinguishing labels | **PASS** |

**Phase 5.2 focused run:** 3 files, **12 passed**.

---

## 6. Full regression results

Command: `pnpm test` (project root)

| Package | Result |
|---------|--------|
| `@aas/shared` | **PASS** — 1 file, 3 tests |
| `@aas/api` | **PASS** — 28 files passed, 10 skipped (gated live); **149 passed**, **12 skipped** |
| `@aas/web` | **PASS** — 6 files, **15 passed** (includes Phase 5.2 + existing UI tests) |

Controlled-live suites remained skipped (no `RUN_LIVE_AI_TESTS=1`). No paid OpenAI network calls from this milestone’s verification.

---

## 7. Confirmation: no paid API calls

| Check | Status |
|-------|--------|
| No controlled-live suites executed | **PASS** |
| Frontend tests mock `voices` service | **PASS** |
| API regression uses test/mocked providers for speech paths exercised here | **PASS** |
| Preview/create not live-verified against OpenAI in this phase | **NOT VERIFIED** (by design) |

---

## 8. Confirmation: provider defaults unchanged

Verified in `apps/api/.env` after Phase 5.2:

| Variable | Value | Status |
|----------|-------|--------|
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` | **PASS** (unchanged) |
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` | **PASS** (unchanged) |
| `AI_DEFAULT_IMAGE_PROVIDER` | `openai` | **PASS** (unchanged) |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` | **PASS** (unchanged) |

Speech cutover to `openai` was **not** performed.

---

## 9. Remaining issues / unverified behavior

| Item | Classification | Notes |
|------|----------------|-------|
| Live OpenAI preview audio for a built-in profile | **NOT VERIFIED** | Requires gated live approval + spend |
| End-to-end Voice Studio against running API with real speech debit | **NOT VERIFIED** | UI tests mock the client; backend preview path covered in Phase 5.1 with mocks |
| `VITE_OPENAI_TTS_MODEL=gpt-4o-mini-tts` in a browser session | **NOT VERIFIED** | Unit-tested via `voicesForModel`; no manual browser QA recorded |
| Speech default cutover | **BLOCKED** | Explicitly out of Phase 5.2 |
| Voice cloning product path | **BLOCKED** / deferred | UX explains unavailability; backend legacy left intact |

---

## 10. Final recommendation

**Phase 5.2 complete.** Voice Studio can create, list, identify, and preview-queue OpenAI built-in READY profiles using the Phase 5.1 contract, with cloning deferred and video selection labels updated.

**Next (not started):** separate approval for gated live preview, then separate approval for `AI_DEFAULT_SPEECH_PROVIDER=openai` cutover.
