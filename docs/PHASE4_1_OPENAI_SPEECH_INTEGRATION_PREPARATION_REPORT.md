# Phase 4.1 — OpenAI Speech Integration Audit & Preparation

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Prior milestone: `docs/PHASE3_9_OPENAI_WORKFLOW_EXPANSION_FINAL_REPORT.md`

## 1. Executive summary

| Area | Status |
|------|--------|
| OpenAI Speech adapter (`POST /v1/audio/speech`) | **TEST-VERIFIED** (mocked unit tests) — **NOT** live-verified |
| Registry selection (`AI_DEFAULT_SPEECH_PROVIDER=openai`) | **TEST-VERIFIED** (code path) — default remains **`test`** |
| Video scene audio pipeline wiring | **TEST-VERIFIED** with test speech adapter / FFmpeg MP3 path |
| Controlled live Speech smoke | **PREPARED** — not executed |
| App default speech provider | Unchanged: **`test`** |
| Five OpenAI text workflows | Preserved (**LIVE-VERIFIED** prior; not re-run live here) |
| Paid / live Speech calls this phase | **None** |

Phase 4.1 is **preparation only**. OpenAI Speech is **not** enabled by default. Wait for explicit approval before the controlled live smoke.

---

## 2. Existing speech implementation audit

### Present

| Component | Path | Notes |
|-----------|------|-------|
| Speech interface | `apps/api/src/services/ai/types.ts` | `SpeechGenerationProvider.generateSpeech({ text, voiceId? })` → `{ mimeType, bytes, usage }` |
| OpenAI TTS adapter | `apps/api/src/services/ai/openai.speech.provider.ts` | Real HTTP client to Speech API; mp3; scrubbed errors; 60s timeout; 4096 char guard |
| ElevenLabs adapter | `apps/api/src/services/ai/elevenlabs.provider.ts` | Separate; requires `voiceId` |
| Test / stub adapters | `test.media.provider.ts`, `stub.provider.ts` | Test returns silent WAV; stub throws |
| Registry | `apps/api/src/services/ai/registry.ts` | `test` \| `elevenlabs` \| `openai` |
| Env | `OPENAI_API_KEY`, `OPENAI_TTS_MODEL` (default `tts-1`), `OPENAI_TTS_VOICE` (default `alloy`) | TTS model/voice **not** set in `.env` → schema defaults apply |
| Scene audio enqueue | `POST /api/videos/:id/scenes/:sceneId/generate-audio` → `enqueueSceneAudio` | Debit then `SCENE_AUDIO` job |
| Scene audio processor | `processSceneAudio` in `video.service.ts` | Calls `registry.speech.generateSpeech`, stores asset, links `audioAssetId` |
| Batch assets | `processBatchSceneAssets` | Per-scene image + audio with separate debits |
| Worker | `jobs/worker.ts` `SCENE_AUDIO` case | |
| MIME → extension | `media-extensions.ts` | `audio/mpeg` → `mp3` (**TEST-VERIFIED**) |
| FFmpeg + MP3 | `ffmpeg.provider-formats.test.ts`, renderer `-shortest` | Accepts MP3 scene audio without paid calls |
| Voice preview UI | `apps/web/src/pages/voice-studio-page.tsx` | Preview uses speech registry + consent/training flows |
| Video UI | `apps/web/src/pages/video-studio-page.tsx` | Scene narration edit; audio playback via `/api/uploads/:assetId` |
| Unit tests | `openai.speech.provider.test.ts` | Config detection, mocked success, secret scrub (**TEST-VERIFIED**) |

### Missing / gaps (not production-complete merely because the adapter exists)

| Gap | Detail |
|-----|--------|
| Live verification | OpenAI Speech **NOT VERIFIED** live |
| Default enablement | Still `AI_DEFAULT_SPEECH_PROVIDER=test` (intentional) |
| `request.voiceId` ignored | Adapter always uses `OPENAI_TTS_VOICE`; video/voice preview may pass ElevenLabs-style IDs that OpenAI TTS will not honor |
| Scene `durationSec` | Hardcoded to **`2`** after audio success — not measured from MP3 (**gap** for metadata; FFmpeg render uses `-shortest` + probe of final MP4) |
| Voice preview storage key | Uses `.wav` suffix while OpenAI returns `audio/mpeg` — MIME is stored correctly, filename extension can disagree |
| No retries | Adapter has timeout abort only; no automatic retry (good for cost control) |
| Streaming TTS | Not implemented (docs support streaming; code buffers full body) |
| `gpt-4o-mini-tts` / `instructions` | Not wired; current defaults are `tts-1` + `alloy` |
| Deprecation horizon | Official Speech TTS models scheduled shutdown **2027-01-06** → Realtime API migration later |

---

## 3. Official provider capability findings

Sources consulted (documentation — **not** locally live-tested in this phase):

- https://developers.openai.com/api/docs/guides/text-to-speech  
- https://developers.openai.com/api/reference/resources/audio/subresources/speech/methods/create  
- https://developers.openai.com/api/docs/deprecations  
- https://developers.openai.com/api/docs/pricing  

| Topic | Documented | Implemented in code | Locally tested | Live-verified |
|-------|------------|---------------------|----------------|---------------|
| `POST /v1/audio/speech` | Yes | Yes | Mocked unit | **NOT VERIFIED** |
| Models `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts` (+ snapshots) | Yes | Env string (default `tts-1`) | Mocked | **NOT VERIFIED** |
| Voices (built-in set) | Yes | Env `OPENAI_TTS_VOICE` (default `alloy`) | Mocked | **NOT VERIFIED** |
| Formats mp3/opus/aac/flac/wav/pcm | Yes | **mp3 only** hardcoded | Mocked mp3 | **NOT VERIFIED** |
| Input max **4096** characters | Yes | Enforced | Unit validation path | **NOT VERIFIED** live |
| `instructions` (not for tts-1/hd) | Yes | **Not implemented** | — | — |
| Deprecation → Realtime `gpt-realtime-2.1-mini` by **2027-01-06** | Yes | Comment in adapter only | — | — |

**Distinction:** Documentation describes capability. Mocked tests prove adapter wiring. **No claim of live function** until the controlled smoke runs.

---

## 4. Supported models and voices

### Models (documented)

| Model | Notes |
|-------|-------|
| `tts-1` | Lower latency; **code default**; char-priced; deprecated → shutdown 2027-01-06 |
| `tts-1-hd` | Higher quality; deprecated |
| `gpt-4o-mini-tts` (+ dated snapshots) | Instructions support; token-priced audio out; deprecated |

**Recommended for first controlled smoke (prep):** keep **`tts-1` + `alloy`** — matches code defaults, documented for `/v1/audio/speech`, short sample, no config change required.

### Voices (documented)

Full built-in set includes: `alloy`, `ash`, `ballad`, `coral`, `echo`, `fable`, `nova`, `onyx`, `sage`, `shimmer`, `verse`, `marin`, `cedar`.  
`tts-1` / `tts-1-hd` support a **smaller** subset (includes `alloy`; excludes e.g. `marin`/`cedar`/`verse`/`ballad` per current guide).

---

## 5. Audio formats and MIME handling

| Layer | Behavior | Status |
|-------|----------|--------|
| OpenAI adapter output | `response_format: "mp3"` → `mimeType: "audio/mpeg"` | **TEST-VERIFIED** (mock) |
| `extensionForMime` | `audio/mpeg` → `mp3` | **TEST-VERIFIED** |
| Scene storage key | `…-audio.${audioExt}` | Uses extension helper |
| FFmpeg renderer | Writes scene audio bytes with MIME-derived ext; encodes AAC; `-shortest` | **TEST-VERIFIED** with MP3 fixtures |
| Provider duration | Speech API returns audio bytes only — **no duration field** | Documented limitation |

---

## 6. Video pipeline integration analysis

```text
Video Script (OpenAI text — LIVE-VERIFIED)
  → Scene narration text
  → enqueueSceneAudio / batch SCENE_AUDIO
  → registry.speech.generateSpeech   ← OpenAI Speech connects HERE when AI_DEFAULT_SPEECH_PROVIDER=openai
  → storage.putObject + generatedAsset (AUDIO)
  → videoScene.audioAssetId (+ durationSec:=2 today)
  → enqueueRender (requires image+audio per scene)
  → FFmpeg (VIDEO_RENDERER=ffmpeg) → MP4
```

| Check | Finding |
|-------|---------|
| Per-scene audio | Yes — `generate-audio` per scene or batch loop |
| Association | Asset linked via `audioAssetId` on scene |
| MIME / extension | mp3 path aligned with FFmpeg tests |
| Duration for render | FFmpeg uses actual audio length via `-shortest`; DB `durationSec=2` is approximate metadata only |
| Failed speech | Job throws; refund if debit id present |
| Test adapter | Remains available when speech default is `test` |
| Do not run full pipeline in 4.1 | Honored |

**Voice training:** OpenAI Speech adapter is **TTS only** (no cloning). ElevenLabs remains the cloning path. Enabling OpenAI speech does **not** replace voice training.

---

## 7. Credit and refund analysis

| Item | Value |
|------|-------|
| Env var | `CREDIT_COST_SCENE_AUDIO` |
| Configured default / `.env` | **1** |
| Debit timing | At enqueue (single scene) or inside batch before `processSceneAudio` |
| Refund timing | On `processSceneAudio` failure (`Refund: scene audio failed`) |
| Unit | **Per scene audio generation** (not per project) |
| Partial batch failures | Supported — failures collected; other scenes continue; project status depends on all scenes ready |
| Duplicate jobs | New `referenceId` with UUID per enqueue → **separate billable** debits if user re-triggers |
| Voice preview | Separate credit path (`CREDIT_COST_VOICE_PREVIEW`) — out of scope for Speech smoke |
| Controlled live prep test | **No** credit / ledger transactions (direct adapter call) |

### Provider charges vs app credits (documentation only)

| Model | Official list pricing (OpenAI docs) | App credits |
|-------|-------------------------------------|-------------|
| `tts-1` | **$15 / 1M characters** | Unrelated app ledger: `CREDIT_COST_SCENE_AUDIO=1` |
| `tts-1-hd` | **$30 / 1M characters** | unchanged |
| `gpt-4o-mini-tts` | Text in **$0.60 / 1M tokens**; audio out **$12 / 1M tokens** | unchanged |

No credit prices were changed. No invented measured USD spend for this project.

---

## 8. Security review

| Check | Status |
|-------|--------|
| API key server-side only | **TEST-VERIFIED** / code-reviewed |
| Error scrub of `sk-…` / Bearer | **TEST-VERIFIED** (`openai.speech.provider.test.ts`) |
| Scene/video ownership on enqueue | `requireOwnedVideo` |
| Generated assets scoped by `userId` | Yes |
| Upload/media access controls | Existing signed/owned upload routes (**TEST-VERIFIED** elsewhere) |
| Voice consent | Enforced on voice training path (separate from OpenAI TTS) |
| Live test prints credentials | No — asserts leak absence |
| Temp FFmpeg dirs | Renderer `rm` in `finally` |
| No executable user code injection in TTS path | Text-only input |

Controls were not weakened.

---

## 9. Prepared live test

| Field | Detail |
|-------|--------|
| File | `apps/api/src/services/ai/openai.speech.controlled-live.test.ts` |
| Gate | `RUN_LIVE_AI_TESTS=1` + `OPENAI_API_KEY` |
| Max live Speech calls | **1** (guarded wrapper) |
| Sentence | `NovaDesk helps teams organize daily work.` |
| Model / voice | `tts-1` / `alloy` (env overrides allowed) |
| Captures | model, voice, mimeType, byteSize, usage outputUnits; **durationSec=null** (not provided by API) |
| Credits | None |
| Render / ElevenLabs / fal / Gemini | Not invoked |
| Auto-retry | None |

Duplicate gated live Speech cases were removed from:

- `openai.speech.provider.test.ts` (redirect comment)
- `live-providers.gated.test.ts` (OpenAI Speech live `it` removed)

so an opted-in full suite does not fire multiple Speech payments for the same smoke intent.

---

## 10. Provider configuration status

**Unchanged** (verified):

| Setting | Value |
|---------|-------|
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` |
| `AI_DEFAULT_IMAGE_PROVIDER` | `test` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `VIDEO_RENDERER` | `ffmpeg` |
| `FFMPEG_PATH` | existing |
| `OPENAI_MODEL` | `gpt-4o-mini` |
| `OPENAI_TTS_MODEL` / `VOICE` | schema defaults (`tts-1` / `alloy`) — not forced in `.env` |

OpenAI Speech is **not** enabled for the running application.

---

## 11. Regression test results

```text
RUN_LIVE_AI_TESTS=unset
pnpm test
```

| Package | Result |
|---------|--------|
| `@aas/shared` | **3 passed** |
| `@aas/api` | **59 passed**, **9 skipped** (21 files passed, **6** skipped) |
| `@aas/web` | **3 passed** |
| **Total** | **65 passed**, **9 skipped**, **0 failed** |

Skipped API controlled-live files include Phase 3.7 text smoke, Phase 3.9 text workflows, and **new** `openai.speech.controlled-live.test.ts`.  
FFmpeg app-level tests passed. Paid API calls: **none**.

---

## 12. Files changed

| Path | Change |
|------|--------|
| `docs/PHASE4_1_OPENAI_SPEECH_INTEGRATION_PREPARATION_REPORT.md` | **Added** |
| `apps/api/src/services/ai/openai.speech.controlled-live.test.ts` | **Added** (**PREPARED**) |
| `apps/api/src/services/ai/openai.speech.provider.test.ts` | Removed duplicate live suite; pointer to controlled file |
| `apps/api/src/services/ai/live-providers.gated.test.ts` | Removed duplicate OpenAI Speech live `it` |

No `.env` changes. No credit-cost changes. No FFmpeg changes. No Phase 4.2 enablement.

---

## 13. Remaining blockers

| Item | Status |
|------|--------|
| Explicit approval before live Speech smoke | **Required** |
| OpenAI Speech live proof | **NOT VERIFIED** / **PREPARED** |
| Hardcoded scene `durationSec = 2` | Functional gap for metadata (render still uses audio length) — optional fix later |
| OpenAI ignores `voiceId` / custom clone IDs | By design for TTS; document UX if switching default to openai |
| Speech API deprecation (2027-01-06) | Planning blocker for long-term; not blocking smoke |
| App-level scene audio with `AI_DEFAULT_SPEECH_PROVIDER=openai` | **NOT VERIFIED** (separate from adapter smoke) |

---

## 14. Exact next command for controlled live smoke

After **explicit approval** only:

```powershell
$env:RUN_LIVE_AI_TESTS="1"
pnpm --filter @aas/api exec vitest run src/services/ai/openai.speech.controlled-live.test.ts
Remove-Item Env:RUN_LIVE_AI_TESTS -ErrorAction SilentlyContinue
```

Do **not** set `AI_DEFAULT_SPEECH_PROVIDER=openai` until a later enablement milestone after smoke success.

---

## Status legend

- **LIVE-VERIFIED** — prior paid proof (text workflows only; not Speech)
- **TEST-VERIFIED** — mocked / non-live automated coverage
- **PREPARED** — gated live entry ready; not executed
- **NOT VERIFIED** — no live Speech proof yet
- **BLOCKED** — live execution blocked on approval only
