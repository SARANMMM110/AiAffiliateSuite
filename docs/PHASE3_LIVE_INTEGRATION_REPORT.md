# Phase 3.1 — Live AI Integration & End-to-End Verification Report

Date: 2026-11-09

## Summary

Phase 3.1 hardened provider adapters, added OpenAI Speech, Creatomate signed-media support, FFmpeg validation, frontend polling/preview playback, and additional automated coverage.

**No live paid provider calls were executed in this environment** because required credentials and FFmpeg are not available. Test-adapter and mocked-unit verification passed. This report does **not** claim ElevenLabs, fal.ai, Creatomate, OpenAI Speech, or FFmpeg as live-verified.

## Credentials configured (values never printed)

| Variable | Status in `apps/api/.env` / process |
|----------|-------------------------------------|
| `ELEVENLABS_API_KEY` | Missing / empty |
| `FAL_KEY` | Missing / empty |
| `OPENAI_API_KEY` | Missing / empty |
| `CREATOMATE_API_KEY` | Missing / empty |
| `VIDEO_RENDERER` | Present (`test`) |

## Task results

### 1. FFmpeg

| Check | Result |
|-------|--------|
| Installed on PATH | **No** |
| System install performed | **No** (requires approval) |
| Renderer code | Verified + strengthened (ftyp check, `+faststart`, duration probe, missing-binary error) |
| Real MP4 from test images/audio | **Blocked** — gated test returns early when binary missing |

**Windows install procedure (document only — not executed):**

1. Prefer Winget: `winget install --id Gyan.FFmpeg -e`
2. Or Chocolatey: `choco install ffmpeg`
3. Or download a static build from https://www.gyan.dev/ffmpeg/builds/ and add `bin` to PATH
4. Confirm: `ffmpeg -version`
5. Set `FFMPEG_PATH=ffmpeg` (or full path) and `VIDEO_RENDERER=ffmpeg` in `apps/api/.env`
6. Re-run: `pnpm --filter @aas/api exec vitest run src/services/rendering/ffmpeg.renderer.test.ts`

### 2. ElevenLabs

| Item | Status |
|------|--------|
| Official API methods reviewed | Yes — TTS `POST /v1/text-to-speech/{voice_id}`; IVC `POST /v1/voices/add`; delete `DELETE /v1/voices/{id}` |
| Server-side key only | Yes |
| Consent + ownership | Enforced in voice module |
| Live upload/train/preview | **Blocked — no `ELEVENLABS_API_KEY`** |
| Timeouts / rate-limit mapping | Implemented |
| Remote delete on profile delete | Best-effort call added |

### 3. fal.ai

| Item | Status |
|------|--------|
| Sync `fal.run` + queue fallback | Implemented |
| Backend-only `FAL_KEY` | Yes |
| Live image generation | **Blocked — no `FAL_KEY`** |
| Asset storage/ownership path | Covered by existing upload/scene asset ownership tests |

### 4. OpenAI TTS

| Item | Status |
|------|--------|
| Real adapter | Implemented (`openai.speech.provider.ts`) |
| Endpoint | `POST /v1/audio/speech` |
| Cloning claimed | **No** — built-in voices only (`OPENAI_TTS_VOICE`) |
| Mocked unit tests | Passed (4/4 — success + secret scrubbing) |
| Live Speech call | **Blocked — no `OPENAI_API_KEY`** |
| Deprecation note | Speech models scheduled shutdown Jan 2027 (official docs); migrate plan later |

### 5. Creatomate

| Item | Status |
|------|--------|
| Submit + poll status | Implemented |
| Secure scene asset access | Short-lived HMAC signed URLs via `/api/public/media/:token` |
| Webhook | Not required for v1; polling implemented |
| Live MP4 | **Blocked — no `CREATOMATE_API_KEY`** and localhost `API_URL` is not reachable by Creatomate |

**Requirement for live Creatomate:** public HTTPS `API_URL` (or S3 signed URLs) + API key.

### 6. Voice / Video frontend

| Improvement | Status |
|-------------|--------|
| Auto-poll training / preview | Yes |
| Real job status on video editor | Yes (interval + retry failed assets) |
| Playable voice preview | Yes (`previewUrl` audio player) |
| Sample file upload fallback | Yes (for CI / non-mic environments) |
| VIDEO_RENDER job visibility | Fixed — render jobs now use `resourceType=VideoProject` so they appear in `/jobs` |

### 7. Playwright E2E

`e2e/phase3-voice-video.spec.ts` covers voice consent/create/upload/train/status/preview and video create/script/batch/render/download against **test adapters**.

**Result (this session):** 2 passed (phase2-hardening + phase3-voice-video), 28.8s.

### 8. Credit and security

| Area | Coverage |
|------|----------|
| Existing Phase 3 credit debit/refund paths | Retained |
| Signed media token validation | Passed (`signed-media.test.ts`) |
| Cross-user voice/video ownership | Existing tests retained |
| Provider secret scrubbing | OpenAI Speech + prior OpenAI/ElevenLabs scrubbing |
| Duplicate jobs / concurrent credits | Phase 2 hardening tests retained |

### 9. Regression

Existing Phase 1–3 tests were not removed or weakened. Full suite re-run after Phase 3.1 changes.

## Providers actually connected

| Provider | Connected live? | Evidence |
|----------|-----------------|----------|
| Test speech/image/voice/render | Yes (dev/CI) | API tests + Playwright E2E |
| OpenAI Speech | Adapter ready, **not live** | Missing key |
| ElevenLabs | Adapter ready, **not live** | Missing key |
| fal.ai | Adapter ready, **not live** | Missing key |
| FFmpeg | Code ready, **not live** | Binary missing |
| Creatomate | Adapter ready, **not live** | Missing key + public URL requirement |

## Actual generated outputs (this run)

| Output | Result |
|--------|--------|
| Real ElevenLabs voice | Not generated |
| Real fal image | Not generated |
| Real OpenAI MP3 | Not generated (mock only) |
| Real FFmpeg MP4 | Not generated |
| Real Creatomate MP4 | Not generated |
| Test-adapter audio/image/video pipeline | Verified — API videos/voices tests + Playwright E2E download link present |

## Blockers / pending integrations

1. Obtain and set server-only keys: `ELEVENLABS_API_KEY`, `FAL_KEY`, `OPENAI_API_KEY`, optional `CREATOMATE_API_KEY`
2. Install FFmpeg with approval; set `VIDEO_RENDERER=ffmpeg`
3. For Creatomate: expose a public API base URL or move assets to S3 signed URLs
4. Re-run gated live tests after credentials are present
5. Do **not** start Phase 4 until at least one production speech + image + render path is live-verified in staging

## Actual automated test results (Phase 3.1 session)

Commands:

```bash
pnpm --filter @aas/shared test
pnpm --filter @aas/api test
pnpm --filter @aas/web test
pnpm test:e2e
```

| Suite | Result |
|-------|--------|
| `@aas/shared` | **3 passed** (1 file) |
| `@aas/api` | **38 passed** (16 files), including OpenAI Speech, signed media, live-provider gates, FFmpeg gated skip |
| `@aas/web` | **3 passed** (3 files) |
| Playwright E2E | **2 passed** (phase2-hardening + phase3-voice-video) |

**Failures this session (fixed before final green):**

1. E2E waited for `VIDEO_RENDER · SUCCEEDED` but render jobs were stored as `resourceType=VideoRender`, so `/api/videos/:id/jobs` (which queries `VideoProject`) never listed them — even when status was `COMPLETED` and Download was available. Fixed by enqueueing `VIDEO_RENDER` under `VideoProject`.
2. Download assertion hit Playwright strict-mode (link wrapping button). Fixed to assert the download link only.

Live paid-provider and real-FFmpeg paths remain **pending**, not skipped-as-pass claims of live success.

## Readiness for Phase 4

**Not ready to claim live AI production readiness.**

Ready to proceed with Phase 4 product features **only if** stakeholders accept that voice/image/render still run on test adapters until staging credentials and FFmpeg/Creatomate are verified.
