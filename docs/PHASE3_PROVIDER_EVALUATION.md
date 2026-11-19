# Phase 3 Provider Evaluation

Date: 2026-11-09  
Status: Stage A complete — interfaces and test adapters may proceed; live paid integrations require credentials/approval.

## Host hardware (this development machine)

| Item | Observed | Classification |
|------|----------|----------------|
| CPU | 13th Gen Intel Core i5-13420H (8 cores / 12 threads) | Verified |
| RAM | ~16 GB | Verified |
| GPU | Intel UHD Graphics (shared memory) | Verified |
| NVIDIA CUDA | Not present | Verified |
| FFmpeg CLI | Not installed on PATH | Verified |
| Node | v22.23.4 | Verified |

**Implication:** Do not design Phase 3 around local GPU inference or large on-device models. Prefer cloud APIs. Local CPU FFmpeg rendering is optional when FFmpeg is installed later; until then use a cloud renderer or the deterministic test renderer.

## Evaluation method

- Prefer official documentation and pricing pages.
- Distinguish **Verified** (from official docs / local inspection), **Provider claim**, **Estimate**, and **Unknown**.
- No live paid calls or model downloads were performed for this evaluation.
- Pricing changes frequently — treat figures as snapshots and re-check before production launch.

---

## Voice (TTS + cloning)

### ElevenLabs (primary recommendation)

| Topic | Finding | Type |
|-------|---------|------|
| Instant Voice Cloning API | `voices.ivc.create` with audio file upload; returns `voice_id` | Verified (docs) |
| Sample length | IVC typically 1–5 minutes clean audio; PVC ≥30 minutes | Provider claim / docs |
| TTS | API TTS with cloned or library voices by ID | Verified (docs) |
| Languages | Broad multilingual TTS support advertised | Provider claim |
| Formats | Common downloadable audio formats via API | Verified / docs |
| Consent | Voice verification / captcha; ToS places authorised-use responsibility on creator | Verified (docs) |
| Commercial use | Starter+ for IVC commercial; Free plan limited / attribution rules | Verified (billing docs) |
| API pricing (TTS) | ~$0.08 / 1k chars multilingual; ~$0.04 Flash/Turbo (API pricing FAQ) | Verified snapshot |
| Subscription | Free / Starter / Creator / Pro / … credit quotas | Verified snapshot |
| Data retention / deletion | Account deletion & voice deletion available; exact retention windows need legal review | Unknown / needs ToS review |
| Credential dependency | `ELEVENLABS_API_KEY`; paid plan for commercial cloning | Verified |

**Pros:** Native cloning + TTS in one vendor; fits Voice Training Studio.  
**Cons:** Cost and plan gating; consent/verification UX must be mirrored in-app; retention policy still needs legal confirmation.

### OpenAI Speech API (fallback TTS — no cloning)

| Topic | Finding | Type |
|-------|---------|------|
| TTS endpoint | `POST /v1/audio/speech` with built-in voices | Verified |
| Custom voice cloning | Not offered on Speech API | Verified |
| Pricing | `tts-1` ~$15 / 1M characters; HD higher; newer models use token pricing | Verified snapshot |
| Deprecation note | Docs indicate migration pressure toward Realtime models by 2027 | Verified |
| Commercial | API outputs generally usable under OpenAI terms; disclose AI-generated audio | Provider claim / agreement |

**Use as:** Default narration when no trained voice exists, or fallback if ElevenLabs is unavailable.

### Local open-source TTS/cloning (rejected for Phase 3 primary path)

| Topic | Finding | Type |
|-------|---------|------|
| Practicality on this host | No CUDA; 16 GB RAM; large models risk OOM / slow CPU | Estimate |
| Licensing / consent tooling | Varies widely; often incomplete for SaaS multi-tenant | Unknown |
| Decision | Do not download or run large local voice models without explicit approval | Decision |

### Voice recommendation

| Role | Provider |
|------|----------|
| Primary | ElevenLabs (IVC + TTS) |
| Fallback TTS | OpenAI Speech |
| Dev/CI | Deterministic `test` speech + voice-training adapters (no network) |

**Approval required before live use:** ElevenLabs API key + commercial plan; OpenAI key already used for text (optional TTS).

---

## Images

### fal.ai FLUX (primary recommendation)

| Topic | Finding | Type |
|-------|---------|------|
| API | `fal.run` / queue APIs; e.g. `fal-ai/flux/dev` | Verified |
| Pricing | FLUX.1 [dev] ~$0.025 / megapixel; schnell ~$0.003 / MP | Verified snapshot |
| Aspect / size | `image_size` enums / custom sizes | Verified |
| Reference / img2img | Separate image-to-image endpoints exist | Verified |
| Commercial | FLUX.1 [dev] described as suitable for personal and commercial use on fal model page | Provider claim |
| Credential | `FAL_KEY` | Verified |

### OpenAI Images (fallback)

| Topic | Finding | Type |
|-------|---------|------|
| Current models | `gpt-image-1` shut down (docs); newer GPT-Image variants on pricing page | Verified |
| Pricing | Token / quality tier based; historical gpt-image-1 high quality 1024² ~$0.167 | Verified snapshot (legacy) / check live |
| Reference edits | Image edit endpoints available on current image models | Provider claim / docs |
| Credential | `OPENAI_API_KEY` | Verified |

### Image recommendation

| Role | Provider |
|------|----------|
| Primary | fal.ai FLUX (`fal-ai/flux/dev` or cheaper schnell for drafts) |
| Fallback | OpenAI Images (current available model) |
| Dev/CI | Deterministic tiny PNG `test` image provider |

**Approval required:** `FAL_KEY` (and confirm commercial license for chosen FLUX variant).

---

## Video rendering

### Local FFmpeg (CPU path — preferred when installed)

| Topic | Finding | Type |
|-------|---------|------|
| Fit | Compose still images + AAC/MP3 narration → H.264 MP4 | Verified industry practice |
| This machine | FFmpeg **not** on PATH today | Verified |
| Hardware | CPU-only encoding on i5 is feasible for short promo clips; slow for long/high-res | Estimate |
| Cost | Free software; electricity/CPU time only | Estimate |
| Formats | MP4 / H.264 / AAC widely supported | Verified |

### Creatomate (cloud fallback)

| Topic | Finding | Type |
|-------|---------|------|
| API | `POST https://api.creatomate.com/v2/renders` with RenderScript scenes | Verified |
| Scenes | Composition-per-scene with image + audio on a track | Verified |
| Output | MP4 URL via webhook or poll | Verified |
| Credits | Resolution × FPS × duration formula; images 1 credit | Verified |
| Plans | Essential ~$45/mo 2k credits; Growth ~$108/mo 10k (snapshot) | Verified snapshot |
| Credential | API bearer key | Verified |

### End-to-end generative video APIs (e.g. Runway / similar)

| Topic | Finding | Type |
|-------|---------|------|
| Fit | Less aligned with explicit scene image + narration composition | Estimate |
| Cost / rights | Often higher; licensing varies | Unknown without account |
| Decision | Not primary for “images + audio → MP4” workflow | Decision |

### Video rendering recommendation

| Role | Provider |
|------|----------|
| Primary (when FFmpeg installed) | Local FFmpeg CPU renderer |
| Primary cloud / no FFmpeg | Creatomate RenderScript |
| Dev/CI | Deterministic `test` renderer writing a minimal valid MP4 or placeholder bytes tagged as test |

**Approval required:** Creatomate account/key if cloud path enabled; install FFmpeg for local path.

---

## Script / product analysis text

Reuse existing Phase 2 text registry:

| Role | Provider |
|------|----------|
| Primary | OpenAI Chat Completions (`OPENAI_API_KEY`) |
| Dev/CI | `test` text provider |
| Fail-closed | `stub` |

Product URL fetch reuses / extends Phase 2 extraction with hardened SSRF controls.

---

## Architecture decisions (approved for implementation)

1. **Provider-independent interfaces** already exist in `apps/api/src/services/ai/types.ts` — extend with job polling helpers where needed; do not hard-code one vendor in domain services.
2. **No large model downloads** in Phase 3.
3. **No live paid generation** until keys are supplied; ship `test` adapters + real client shells gated by env.
4. **Durable DB-backed jobs** (not in-memory only) for training, batch scene generation, and render.
5. **Credits** stay on the existing ledger with env-configurable placeholder costs.
6. **Storage** remains local provider by default; S3 still stub — document migration (unchanged from Phase 2 hardening).

## Decisions requiring user / business approval

| Decision | Why |
|----------|-----|
| Purchase/configure ElevenLabs (Starter+) | Commercial IVC |
| Purchase/configure fal.ai credits | Scene images |
| Purchase/configure Creatomate **or** install FFmpeg | Video render path |
| Confirm legal retention/deletion language for voice samples | Compliance |
| Confirm commercial use of FLUX variant chosen | Licensing |

## Selected integration matrix for code

| Capability | Interface key | Live adapter (pending credentials) | Active now |
|------------|---------------|--------------------------------------|------------|
| Voice training | `VOICE_TRAINING` | `elevenlabs` | `test` / `stub` |
| Speech | `SPEECH` | `elevenlabs` → `openai` | `test` / `stub` |
| Image | `IMAGE` | `fal` → `openai` | `test` / `stub` |
| Video render | renderer service | `ffmpeg` → `creatomate` | `test` |
| Text/script | `TEXT` | `openai` | `test` / `stub` |

Live integration status for all paid providers: **Pending credentials — not claimed as working.**
