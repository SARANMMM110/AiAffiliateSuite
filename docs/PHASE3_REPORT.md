# Phase 3 Completion Report — Voice Training & AI Video Generation

Date: 2026-11-09

## 1. Architecture implemented

Phase 3 extends the existing monorepo without rewriting Phase 1/2:

- **Voice Training Studio** — consent-gated profiles, sample upload, durable training jobs, preview jobs
- **Video Studio** — product URL projects, scenes, async script/image/audio/render pipeline
- **DB-backed job worker** — `BackgroundJob` table + claim/complete loop (survives API restart)
- **Provider registry expansion** — speech, image, voice-training selectable via env; renderers separate
- Frontend modules under `/app/voice` and `/app/videos` using the existing app shell

## 2. Provider evaluation and selected integrations

See `docs/PHASE3_PROVIDER_EVALUATION.md`.

| Capability | Primary (pending credentials) | Fallback | Active in this environment |
|------------|-------------------------------|----------|----------------------------|
| Voice training | ElevenLabs IVC | — | `test` adapter |
| Speech / narration | ElevenLabs | OpenAI TTS (shell) | `test` adapter |
| Scene images | fal.ai FLUX | OpenAI Images | `test` adapter |
| Video render | FFmpeg (CPU) | Creatomate (shell) | `test` renderer |
| Scripts / analysis text | OpenAI | — | `test` text provider |

**Host constraints verified:** Intel i5-13420H, 16 GB RAM, Intel UHD (no CUDA), FFmpeg not on PATH. No large models downloaded.

## 3. Voice functionality

- Create / list / rename / delete voice profiles
- Explicit consent capture (statement, timestamp, IP)
- Browser recording UI (permission, timer, playback, re-record) + upload
- Sample MIME/size validation
- Async training job states: `PENDING → UPLOADING → PROCESSING → COMPLETED|FAILED`
- Preview generation job for READY voices
- Ownership enforcement; soft delete

## 4. Video functionality

- Library: create, open, duplicate, delete
- Create form: product URL, type, style, aspect (16:9), scene count, optional voice
- Product analysis job with SSRF protections
- Script generation → scene narration / image prompts (editable)
- Scene list + editor (title, narration, prompt, asset previews)
- Batch generate-all (images + audio) with progress on job record
- Render to MP4 asset + download endpoint
- Job list with status/progress/errors (no fabricated completion)

## 5. Database changes

Migration: `apps/api/prisma/migrations/20261109173749_phase3_voice_video`

New enums: `VoiceProfileStatus`, `VoiceTrainingStatus`, `VideoType`, `ScriptStyle`, `VideoAspectRatio`, `VideoProjectStatus`, `BackgroundJobType`, `BackgroundJobStatus`

New models: `VoiceProfile`, `VoiceTrainingJob`, `VideoProject`, `VideoScene`, `VideoRender`, `BackgroundJob`

Reuses `GeneratedAsset` for samples, previews, scene media, and rendered video.

## 6. API endpoints

| Method | Path |
|--------|------|
| CRUD | `/api/voices`, `/api/voices/:id` |
| POST | `/api/voices/:id/train` (multipart sample) |
| GET | `/api/voices/:id/training-status` |
| POST | `/api/voices/:id/preview` |
| CRUD | `/api/videos`, `/api/videos/:id` |
| POST | `/api/videos/:id/duplicate` |
| POST | `/api/videos/:id/analyze` |
| POST | `/api/videos/:id/script` |
| POST/PATCH/DELETE | `/api/videos/:id/scenes`… |
| POST | `/api/videos/:id/scenes/reorder` |
| POST | `/api/videos/:id/scenes/:sceneId/generate-image\|audio` |
| POST | `/api/videos/:id/generate-all` |
| POST | `/api/videos/:id/render` |
| GET | `/api/videos/:id/jobs` |
| GET | `/api/videos/:id/download` |

## 7. Frontend implementation

- `VoiceStudioPage` — library, consent create, MediaRecorder flow, train, preview, delete
- `VideoLibraryPage` / `VideoEditorPage` — create workflow, analysis/script/batch/render actions, scene editor, job progress, download
- Nav “Soon” badges removed for Voice and Videos

## 8. Job processing architecture

- Jobs persisted in `BackgroundJob` with idempotency keys, progress, attempts, lock metadata
- Worker started from API boot (`JOB_WORKER_ENABLED`, `JOB_WORKER_POLL_MS`)
- Handlers cover voice training/preview, product analysis, script, scene image/audio, batch assets, render
- Tests call `drainJobs()` to process the queue synchronously without the interval worker

Partial batch failures: per-scene errors are collected; successful scene assets are kept; incomplete projects stay `GENERATING_ASSETS` until retry; credits for failed scene ops are refunded individually.

## 9. Storage implementation

- Still **local** storage provider by default
- Private assets via authenticated `/api/uploads/:id`
- S3 provider remains a stub — **not** claimed complete
- Migration path unchanged from Phase 2 hardening report

## 10. Credit handling

Env placeholders (not commercial pricing):

- `CREDIT_COST_VOICE_TRAINING`
- `CREDIT_COST_VOICE_PREVIEW`
- `CREDIT_COST_VIDEO_SCRIPT`
- `CREDIT_COST_SCENE_IMAGE`
- `CREDIT_COST_SCENE_AUDIO`
- `CREDIT_COST_VIDEO_RENDER`

Debit before queueing billable work; refund on handler failure; existing atomic ledger reused.

## 11. Security measures

- Consent required for voice cloning profiles
- Ownership on all voice/video/media routes
- SSRF hardening for product URLs (protocol, localhost, private IP DNS, redirect validation, size limit)
- Credentials only in server env (`ELEVENLABS_API_KEY`, `FAL_KEY`, `CREATOMATE_API_KEY`, `OPENAI_API_KEY`)
- Upload MIME/size checks for voice samples
- No user-supplied executable JS in video pipeline

## 12. Actual test results

| Suite | Result |
|-------|--------|
| `@aas/shared` | 3/3 passed |
| `@aas/api` | 29/29 passed (includes new voice/video/SSRF tests) |
| `@aas/web` | 3/3 passed |
| **Total unit/integration** | **35/35 passed** |

Phase 1/2 tests retained. Playwright Phase 2 suite not re-executed in this Phase 3 pass (servers stopped for Prisma generate); re-run with `pnpm test:e2e` when desired.

## 13. Live provider verification status

| Integration | Status |
|-------------|--------|
| ElevenLabs train/TTS | **Pending credentials** — client shells present, not live-tested |
| fal.ai images | **Pending credentials** — client shell present, not live-tested |
| FFmpeg local render | **Not available** on PATH on this machine |
| Creatomate render | **Pending credentials** — shell only |
| Test adapters (speech/image/voice/render) | **Verified** in automated tests |

Do **not** treat Phase 3 as live-provider-complete.

## 14. Performance and hardware considerations

- Designed for cloud APIs + optional CPU FFmpeg
- Batch/render work is async; HTTP returns `202` with job ids
- Intel UHD / no CUDA: local diffusion/voice models intentionally avoided
- Install FFmpeg and set `VIDEO_RENDERER=ffmpeg` for local MP4 encoding when ready

## 15. Remaining limitations

1. Live vendor keys not configured
2. OpenAI TTS adapter still stubbed (env key reserved)
3. Creatomate needs signed/public scene URLs before production use
4. Voice preview UI does not yet auto-poll/play resulting asset URL
5. No Playwright coverage yet for Voice/Video flows
6. Opt-in/email and absolute canvas builder remain later-phase items

## 16. Recommendations for Phase 4

- Wire staging secrets for ElevenLabs + fal + chosen renderer; run gated live verification
- Add Playwright flows for voice train + video render happy path
- Implement OpenAI TTS adapter and Creatomate signed-URL render path
- Install FFmpeg in deployment images for CPU fallback renders
- Legal review of voice retention/deletion and commercial FLUX licensing
- Consider separate worker process/scale-out when job volume grows
