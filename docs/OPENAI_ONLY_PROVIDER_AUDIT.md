# OpenAI-Only Provider Architecture — Audit

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Scope: Inspection only — **no code changes**, **no paid API calls**.

Related history: Phase 3.x OpenAI text **LIVE-VERIFIED**; Phase 4.x Speech adapter/app path **LIVE-VERIFIED**; fal Phase 4.5 **PREPARED** only (not live).

---

## 1. Executive answer

**Can one `OPENAI_API_KEY` support the intended product?**

| Capability | Verdict |
|------------|---------|
| Text (Write, Instant Page, Video Script) | **Yes** — already implemented and live-verified |
| Scene / promotional images | **Yes, with new adapter work** — OpenAI Images API can replace fal for `generateImage` → bytes; **not implemented** today (registry stub only) |
| Narration / TTS (built-in voices) | **Yes** — OpenAI Speech adapter exists; app path live-verified |
| Voice preview with built-in voices | **Yes** — same Speech adapter; ignore ElevenLabs-style `voiceId` or map to built-in names |
| True voice cloning from user recordings (current Voice Studio intent) | **Limited / often redesign** — OpenAI recording-based custom voices require **eligible/approved** org access; prompt-to-voice is **GPT-Live only** (not `/v1/audio/speech`) |
| Video rendering | **Yes** — local FFmpeg (not an AI provider) |
| fal.ai / ElevenLabs | **Not required** if OpenAI image + speech paths are completed and Voice Studio is scoped to supported OpenAI modes |

**Bottom line:** One OpenAI key can power **text + images + built-in-voice speech + FFmpeg video**. **Personal voice cloning as currently designed around ElevenLabs Instant Voice Clone is not a drop-in OpenAI replacement** without eligibility confirmation and/or product redesign.

---

## 2. Current provider architecture

### Registry (`apps/api/src/services/ai/registry.ts`)

| Slot | Env selector | Implemented backends |
|------|--------------|----------------------|
| `text` | `AI_DEFAULT_TEXT_PROVIDER` | `test`, `openai`, stub |
| `speech` | `AI_DEFAULT_SPEECH_PROVIDER` | `test`, `openai`, `elevenlabs`, stub |
| `image` | `AI_DEFAULT_IMAGE_PROVIDER` | `test`, `fal`, **`openai` stub (throws NOT_CONFIGURED)**, stub |
| `voiceTraining` | `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test`, **`elevenlabs` only**, stub |
| `video` | (unused for render) | always stub; real MP4 via `VIDEO_RENDERER=ffmpeg` |

### Interfaces (`types.ts`) — preserve these

- `TextGenerationProvider.generateText` → `{ text, usage }`
- `ImageGenerationProvider.generateImage` → `{ mimeType, bytes, storageKeyHint, usage }` (+ optional `width`/`height`/`referenceImageKey` on request)
- `SpeechGenerationProvider.generateSpeech` → `{ mimeType, bytes, usage }` (+ optional `voiceId`)
- `VoiceTrainingProvider.trainVoice` → `{ voiceId, usage }`

Downstream storage and scene association depend on **bytes + MIME**, not on fal/ElevenLabs specifics.

### Current defaults (preserved; do not flip without migration approval)

| Setting | Current |
|---------|---------|
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` |
| `AI_DEFAULT_IMAGE_PROVIDER` | `test` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `VIDEO_RENDERER` | `ffmpeg` |
| `OPENAI_API_KEY` | present (server-side) |
| `FAL_KEY` | **absent** |
| `ELEVENLABS_API_KEY` | not required for verified text/speech paths |

---

## 3. fal.ai dependency inventory

| Location | Role |
|----------|------|
| `fal.image.provider.ts` | Live fal sync/queue client; SSRF-hardened download |
| `fal.image.provider.test.ts` | Unit/safety tests |
| `fal.image.controlled-live.test.ts` | Gated live smoke (**PREPARED**, not run) |
| `registry.ts` | `AI_DEFAULT_IMAGE_PROVIDER=fal` |
| `env.ts` | `FAL_KEY`, `FAL_IMAGE_MODEL` (default `fal-ai/flux/schnell`) |
| `video.service.ts` `processSceneImage` | Error copy mentions fal |
| `provider-messages.ts` | Mentions fal |
| `live-providers.gated.test.ts` | Config/MIME checks |
| `docs/PHASE4_5_*.md` | Preparation report |

**Runtime usage today:** none (image default = `test`). fal is optional code path only.

---

## 4. ElevenLabs dependency inventory

| Location | Role |
|----------|------|
| `elevenlabs.provider.ts` | TTS (`/v1/text-to-speech/{id}`) + Instant Voice Clone (`/v1/voices/add`) + delete voice |
| `registry.ts` | speech=`elevenlabs`, voiceTraining=`elevenlabs` |
| `voice.service.ts` | Training uses `registry.voiceTraining`; delete path special-cases `providerKey === "elevenlabs"` |
| `env.ts` | `ELEVENLABS_API_KEY`, `ELEVENLABS_TTS_MODEL` |
| Voice Studio UI | Consent + sample upload + train + preview (provider-agnostic API, ElevenLabs-shaped backend) |
| Tests | `voices.test.ts` uses **test** training provider |

**Runtime usage today:** none for defaults (`speech`/`voiceTraining` = `test`).

---

## 5. OpenAI Image API vs fal (contract fit)

### Existing scene image contract

`processSceneImage` calls:

```text
registry.image.generateImage({ prompt, width: 1280, height: 720 })
→ mimeType + bytes → extensionForMime → storage → generatedAsset → scene.imageAssetId
```

### OpenAI Images (documented)

- Endpoint: `POST /v1/images/generations` (and `/v1/images/edits` for edits)
- Auth: same `OPENAI_API_KEY` (Bearer)
- Models (current docs): GPT Image family e.g. `gpt-image-2.5-flare` / `gpt-image-2.5-sunburst` (prefer current docs at implement time; `gpt-image-1` shut down Oct 23, 2026; DALL·E 2/3 removed May 12, 2026)
- Output: URL or `b64_json` → decode to `Buffer` (**compatible** with storage contract)
- MIME: png/jpeg/webp align with `UPLOAD_LIMITS` / `extensionForMime`

### Fit assessment

| Concern | Assessment |
|---------|------------|
| Replace fal without changing storage/scene association | **Yes** — implement real `createOpenAIImageProvider()` returning same `ImageGenerationResult` |
| Exact 1280×720 | **May need mapping** to nearest supported GPT Image size enum (document at implement time) |
| `referenceImageKey` edits | Possible via Images **edits** API — **not wired** in fal path today either |
| SSRF download | Prefer `b64_json` to avoid external URL fetch entirely (simpler than fal) |

**Status:** Replaceable with **new implementation** (registry currently stubs OpenAI image as not implemented).

---

## 6. OpenAI Speech vs current narration / preview

### Implemented today

- `openai.speech.provider.ts`: `POST /v1/audio/speech`, mp3, `OPENAI_TTS_MODEL`/`OPENAI_TTS_VOICE`, 4096 char limit
- Scene audio + duration measurement + credits: app-level **LIVE-VERIFIED** (Phase 4.4)
- Ignores `request.voiceId` (uses env built-in voice)

### Workflows

| Workflow | OpenAI support |
|----------|----------------|
| Video scene narration TTS | **Supported** with built-in voices |
| Voice Studio preview | **Supported** if speech provider = openai and voice maps to built-in / approved custom id |
| Voice Studio “clone my recording then TTS” | **Not equivalent** to ElevenLabs IVC without approved OpenAI custom-voice access + adapter redesign |

### Deprecation risk (Speech)

Official docs: `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts` scheduled shutdown **2027-01-06**; migration path is Realtime (`gpt-realtime-2.1-mini`), **not** a drop-in `/v1/audio/speech` model swap. Near-term Speech API remains usable; long-term plan must budget Realtime TTS redesign.

---

## 7. OpenAI custom voice capabilities (must not over-claim)

| Mode | Documented | Usable with current AAS Speech path (`/v1/audio/speech`) | Eligibility |
|------|------------|----------------------------------------------------------|-------------|
| Built-in voices (`alloy`, `marin`, …) | Yes | **Yes** (adapter already) | All API customers with Speech access |
| Prompt-to-voice | Yes | **No** — GPT-Live only; **not** Speech / Realtime / Chat Completions audio | Generally available for creation; playback is GPT-Live |
| Recording-based custom voice (consent + sample) | Yes | Docs emphasize Realtime/`gpt-realtime-2.1-mini` for generation; TTS usage is restricted/eligibility-dependent | **Eligible/approved customers only** (Sales); ≤20 voices/org; consent phrase exact; sample ≤60s |

**Distinction vs ElevenLabs Instant Voice Clone:** ElevenLabs path today is “upload sample → get `voice_id` → TTS with that id” for any configured key. OpenAI recording-based custom voices are **gated**, consent-scripted, and generation may require **Realtime**, not the existing Speech adapter.

**Product implications:**

1. **Keep Voice Studio** for consent UX, but redefine “train” as OpenAI custom-voice (if eligible) **or**  
2. **Simplify** Voice Studio to **built-in voice picker** for narration (no cloning) **or**  
3. **Defer cloning** until Realtime + eligibility are approved.

Do **not** claim OpenAI currently provides unrestricted consumer voice cloning equivalent to ElevenLabs IVC.

---

## 8. Model / deprecation risks (documentation)

| Area | Current code default | Documented risk |
|------|----------------------|-----------------|
| Text | `gpt-4o-mini` | Keep monitoring; currently fine for chat completions |
| Speech | `tts-1` / `alloy` | Speech TTS models → shutdown **2027-01-06** |
| Image | *(unimplemented)* | Prefer current GPT Image models; avoid retired `gpt-image-1` / DALL·E |
| Video AI | stub | N/A — FFmpeg local |

---

## 9. Credit, security, tests (must preserve)

- Credits: per-feature env costs; debit-at-enqueue / refund-on-fail — **do not change pricing in migration without approval**
- Ownership / uploads / signed media — unchanged by provider swap
- Test providers (`test`/`stub`) — keep for CI
- Controlled-live gates (`RUN_LIVE_AI_TESTS=1`) — extend for OpenAI image; retire fal live plan once OpenAI image is verified
- Never enable live speech/image globally without approved cutover

---

## 10. Complexity estimate

| Workstream | Complexity | Notes |
|------------|------------|-------|
| OpenAI Images adapter + tests + gated live | **Medium** | Greenfield but interface exists |
| Point registry/defaults/docs away from fal | **Low** | After image LIVE-VERIFIED |
| Speech default → openai | **Low** | Adapter + app path already proven |
| Voice training → OpenAI | **High / uncertain** | Eligibility + possible Realtime redesign |
| Remove fal/ElevenLabs code | **Low–Medium** | Only after cutover + regression |
| Speech Realtime migration (2027) | **High** | Separate milestone |

**Overall migration to “OpenAI-only for text+image+built-in speech+FFmpeg”:** **Medium**.  
**Overall migration including full Voice Studio cloning parity:** **High / possibly partial**.

---

## 11. Recommended stance

Proceed with OpenAI-only for **text, images, built-in speech, FFmpeg**. Treat **voice cloning** as a separate product decision (built-in voices vs gated OpenAI custom voices vs feature deferral). Do not add fal.ai or ElevenLabs keys going forward.
