# Phase 5.5 — Post-Cutover Runtime Verification (Non-Paid)

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Prior: Phase 5.4 Speech default cutover (`AI_DEFAULT_SPEECH_PROVIDER=openai`)

**Scope:** Confirm restarted API + Voice/Video Studio operate after cutover **without** paid generation.  
**Not in scope:** Preview, scene audio, image/text generation, render, cloning, env changes, controlled-live.

---

## 1. Status summary

| Item | Status |
|------|--------|
| Operator API restart evidence | **PASS** |
| Configuration-file Speech default = `openai` | **PASS** |
| Running-process Speech env var inspection | **NOT VERIFIED** (no safe in-process diagnostic) |
| Registry resolution (code + unit tests) | **PASS** |
| Registry resolution observed inside live process | **NOT VERIFIED** |
| Safe API endpoints (health / voices / videos) | **PASS** |
| Voice Studio UI (catalog, empty saved list, no Preview click) | **PASS** |
| Video Studio UI (page + voice selector load; no create/generate) | **PASS** |
| Live UI built-in vs legacy option labels with real READY profiles | **NOT VERIFIED** (no READY `openai_builtin` rows in DB) |
| Background worker still running | **PASS** |
| No generative jobs created by verification | **PASS** |
| Focused + full `pnpm test` | **PASS** |
| Zero paid API calls | **PASS** |
| No configuration changes this phase | **PASS** |

---

## 2. API restart evidence (operator)

From terminal running `pnpm --filter @aas/api dev`:

```text
[api] AI Affiliate Suite listening on http://0.0.0.0:4000
[jobs] worker worker-bcb7e9ff polling every 1500ms
```

Process check during verification:

| Field | Value |
|-------|-------|
| Listen port | `4000` |
| PID | `133668` (`node`) |
| Process start | `2026-11-10 23:09:23` (local) |
| Worker log | polling every `1500ms` |

Classification: **PASS** (restart + listen + worker startup confirmed).

---

## 3. Configuration-file verification

`apps/api/.env` (secrets not printed):

| Variable | Required | Actual | Status |
|----------|----------|--------|--------|
| `AI_DEFAULT_SPEECH_PROVIDER` | `openai` | `openai` | **PASS** |
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` | `openai` | **PASS** |
| `AI_DEFAULT_IMAGE_PROVIDER` | `openai` | `openai` | **PASS** |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` | `test` | **PASS** |
| `VIDEO_RENDERER` | `ffmpeg` | `ffmpeg` | **PASS** |
| `OPENAI_TTS_MODEL` | unchanged | unset → schema default `tts-1` | **PASS** |
| `OPENAI_TTS_VOICE` | unchanged | unset → schema default `alloy` | **PASS** |
| `OPENAI_API_KEY` | present | present | **PASS** |
| `CREDIT_COST_VOICE_PREVIEW` | `1` | `1` | **PASS** |

No edits were made to `.env` or `.env.example` in Phase 5.5.

---

## 4. Running-process verification

| Check | Result | Status |
|-------|--------|--------|
| Process listens on `:4000` after operator restart | Yes | **PASS** |
| Command line contains Speech provider override | No (loads via dotenv at boot) | expected |
| Direct read of process env `AI_DEFAULT_SPEECH_PROVIDER` | Not available safely on Windows without invasive tooling / no public diagnostic endpoint | **NOT VERIFIED** |
| Infer from `.env` alone | Disallowed by milestone rules | not used |

**Distinction:** file value = **PASS**; running-process value = **NOT VERIFIED**.

---

## 5. Registry provider resolution

| Layer | Evidence | Status |
|-------|----------|--------|
| Code path | `resolveSpeechProvider()` → `createOpenAISpeechProvider()` when default=`openai` | **PASS** |
| Unit | `registry.selection.test.ts` (OpenAI speech selected + configured with key; missing key fail-closed in gated suite) | **PASS** |
| Boot | `index.ts` calls `createAIRegistry()` at startup (fails closed on misconfiguration) | **PASS** (code) |
| Live process registry instance keys | No safe read-only diagnostic | **NOT VERIFIED** |

Expected resolved set when `.env` is loaded as configured: text=`openai`, speech=`openai`, image=`openai`, voiceTraining=`test`, renderer=`ffmpeg`.

---

## 6. Safe API endpoint results

Non-generative only. Authenticated register used solely to exercise ownership-scoped GETs (no profile create, no preview).

| Call | Result | Status |
|------|--------|--------|
| `GET /api/health` | `200`, `status: ok` | **PASS** |
| `POST /api/auth/register` (verification user) | `201` | **PASS** |
| `GET /api/voices` | `200`, `items: []` for new user | **PASS** |
| `GET /api/videos` | `200`, `items: []` for new user | **PASS** |
| `GET /api/credits/balance` | `200`, balance `100` | **PASS** |
| DB: READY `openai_builtin` / `providerKey=openai` profiles | count `0` | **NOT VERIFIED** for “existing built-in profiles” display (none present) |
| `POST …/preview`, generate-audio/image, render, train | **not called** | **PASS** |

API access log during verification showed only health/auth/me/voices/videos/credits GETs (plus register) — no preview/train/generate/render routes.

---

## 7. Voice Studio UI results

Browser: `http://127.0.0.1:5173/app/voice` (authenticated).

| Check | Observation | Status |
|-------|-------------|--------|
| Page loads | “Voice studio” heading | **PASS** |
| Built-in catalog | 9 radios: alloy, ash, coral, echo, fable, onyx, nova, sage, shimmer | **PASS** |
| Model consistency | Matches `tts-1` allowlist (no marin/cedar/ballad/verse) | **PASS** |
| Disclosure copy | OpenAI AI-generated / not cloned | **PASS** |
| Save disabled until ack | “Save built-in voice” disabled | **PASS** |
| Cloning deferred | “Personal voice cloning is not available in this release” | **PASS** |
| Saved voices empty state | “No voices yet…” | **PASS** |
| Preview controls | Not shown without a selected READY profile; **Preview not clicked** | **PASS** |
| Existing built-in/legacy list rendering | No READY owned profiles for this user; DB has no `openai_builtin` | **NOT VERIFIED** (live); covered by unit tests |

---

## 8. Video Studio UI results

Browser: `http://127.0.0.1:5173/app/videos`.

| Check | Observation | Status |
|-------|-------------|--------|
| Page loads | “Promotional videos” | **PASS** |
| Voice selector present | `<select>` “Voice (optional)” with default option | **PASS** |
| Built-in “(OpenAI built-in)” labels | No READY profiles in selector for this user | **NOT VERIFIED** (live) |
| Legacy distinction | Same | **NOT VERIFIED** (live) |
| Label logic | `video-voice-selector.test.tsx` | **PASS** (unit) |
| Create / generate / render | **not clicked** | **PASS** |

---

## 9. Background worker status

| Check | Status |
|-------|--------|
| Worker started with API (`worker-bcb7e9ff`, 1500 ms) | **PASS** |
| Still associated with listening API during verification | **PASS** |
| Unexpected Speech/image/training/render jobs from this milestone | **PASS** (none) |

---

## 10. Job creation check

Prisma snapshot during/after verification:

| Metric | Value | Status |
|--------|-------|--------|
| Jobs created in last 30 minutes | `0` | **PASS** |
| Generative jobs in last 30 minutes (`VOICE_PREVIEW`, `SCENE_AUDIO`, `SCENE_IMAGE`, `VIDEO_RENDER`, `VOICE_TRAINING`, `BATCH_SCENE_ASSETS`) | `0` | **PASS** |

Historical job totals from prior phases/tests remain in DB; none were created by Phase 5.5 actions.

---

## 11. Focused and full regression results

### Focused

```powershell
pnpm --filter @aas/api exec vitest run src/services/ai/registry.selection.test.ts src/services/ai/openai.speech.provider.test.ts src/modules/voices/voices.builtin.test.ts
pnpm --filter @aas/web exec vitest run src/lib/openai-builtin-voices.test.ts src/pages/voice-studio-page.test.tsx src/pages/video-voice-selector.test.tsx
```

| Suite | Result |
|-------|--------|
| API focused | **PASS** — 60 tests |
| Web focused | **PASS** — 12 tests |

### Full

```powershell
pnpm test
```

| Package | Result |
|---------|--------|
| `@aas/shared` | **PASS** — 3 |
| `@aas/api` | **PASS** — 149 passed, 13 gated skipped |
| `@aas/web` | **PASS** — 15 |

`RUN_LIVE_AI_TESTS` was **not** set. Controlled-live suites remained skipped.

---

## 12. Confirmation: zero paid API calls

| Check | Status |
|-------|--------|
| No preview / scene-audio / image / text / render / train invocations | **PASS** |
| No controlled-live execution | **PASS** |
| Generative job count during window = 0 | **PASS** |

---

## 13. Confirmation: no configuration changes

| File / setting | Modified in 5.5? | Status |
|----------------|------------------|--------|
| `apps/api/.env` | No | **PASS** |
| `.env.example` | No | **PASS** |
| Provider defaults / credit costs / adapters / Prisma | No | **PASS** |

Temporary local verification scripts under `apps/api/scripts/phase55-*.mjs` were removed after use and are not part of the product.

---

## 14. Remaining limitations / unverified

| Item | Classification |
|------|----------------|
| Exact in-memory `AI_DEFAULT_SPEECH_PROVIDER` of PID 133668 | **NOT VERIFIED** |
| Live registry keys inside the running process | **NOT VERIFIED** |
| Live UI display of existing READY built-in / legacy profiles | **NOT VERIFIED** (no such profiles in DB) |
| Paid preview / scene narration after cutover | Out of scope (Phase 5.3 already live-verified preview once) |
| Production/staging cutover | **BLOCKED** / out of scope |

---

## 15. Final recommendation

Phase 5.5 non-paid verification is **complete** within its constraints: config file shows Speech=`openai`, API health and read-only voice/video endpoints work, Voice/Video Studio load correctly with the built-in catalog, worker is idle with no new generative jobs, and full regressions pass.

Treat running-process env as **NOT VERIFIED** without a safe diagnostic; operator restart after Phase 5.4 plus dotenv boot remains the operational assumption.
