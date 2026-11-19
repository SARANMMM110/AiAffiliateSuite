# Phase 3.4 — Application-Level FFmpeg Rendering Verification

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`

## Verdict

**Application-level FFmpeg rendering is verified.**

The Video Studio API path (create → script → generate scene assets → `VIDEO_RENDER` job → download) produced a real MP4 via `VIDEO_RENDERER=ffmpeg`. The downloaded file was probed with `ffprobe` (h264 + aac, positive duration, size > 0). Credit debit, failed-render refund, and cross-user download denial were verified in automated tests.

**Asset distinction (important):**

| Stage | Source |
|-------|--------|
| Script / scene text | **Test** text adapter (not live OpenAI) |
| Scene images | **Test** image adapter (deterministic PNG — not fal.ai) |
| Scene audio | **Test** speech adapter (silent WAV — not ElevenLabs/OpenAI Speech) |
| Final MP4 mux | **Real FFmpeg 9.0.2** (`rendererKey=ffmpeg`) |

No paid provider calls were made. Phase 4 was not started.

---

## Configuration changes

File: `apps/api/.env` (local only; not committed)

| Variable | Before | After |
|----------|--------|-------|
| `VIDEO_RENDERER` | `test` | **`ffmpeg`** |
| `FFMPEG_PATH` | Full WinGet `ffmpeg.exe` path | Unchanged (verified path retained) |
| `AI_DEFAULT_*_PROVIDER` | `test` | Unchanged (`test`) |

API restarted after the change. Health: `GET /api/health` → ok. Job worker polling enabled.

---

## Workflow performed

### A. Automated app-level API workflow  
`apps/api/src/modules/videos/videos.ffmpeg-app.test.ts` (new)

1. Force `VIDEO_RENDERER=ffmpeg` + verified `FFMPEG_PATH` (test AI adapters kept).  
2. Register user; record credit balance.  
3. `POST /api/videos` — create project (3 scenes).  
4. `PATCH` product summary (avoid live URL fetch).  
5. `POST .../script` → drain jobs → script + scenes from **test** text provider.  
6. `POST .../generate-all` → drain jobs → image/audio from **test** adapters.  
7. `POST .../render` → drain jobs → **FFmpeg** encode.  
8. Assert project `COMPLETED`, jobs list includes `VIDEO_RENDER · SUCCEEDED`.  
9. `GET .../download` → binary MP4 with `ftyp`; write artifact; `probeMediaFile` / ffprobe.  
10. Assert credit ledger includes Video render debit; stranger gets **403** on download.  
11. Second test: break `FFMPEG_PATH`, re-render → job **FAILED**, balance restored (refund).

### B. Browser E2E (live API with `VIDEO_RENDERER=ffmpeg`)

`pnpm test:e2e` — phase2 + phase3 voice/video studio flows **2 passed** (script/assets still test adapters; render used live API FFmpeg setting).

---

## Downloaded MP4 validation

| Field | Result |
|-------|--------|
| Artifact | `apps/api/.tmp-ffmpeg-verify/phase3-4-app-level-download.mp4` |
| Exists | **Yes** |
| Size | **8324 bytes** |
| Container | `ftyp` + `format_name` `mov,mp4,...` |
| Duration | **2.652875 s** |
| Video | **h264** |
| Audio | **aac** |

`ffprobe` command:

```powershell
ffprobe -v error -show_entries format=duration,format_name,size -show_entries stream=index,codec_type,codec_name -of json "apps\api\.tmp-ffmpeg-verify\phase3-4-app-level-download.mp4"
```

---

## Credit and security

| Check | Result |
|-------|--------|
| Successful render debits `CREDIT_COST_VIDEO_RENDER` | **Pass** (ledger entry “Video render”) |
| Failed FFmpeg render refunds debit | **Pass** (balance unchanged after FAILED job) |
| Non-owner download forbidden | **Pass** (HTTP 403) |
| Owner download works | **Pass** (HTTP 200, `video/mp4`) |
| `VIDEO_RENDER` visible on `/jobs` | **Pass** (`SUCCEEDED` / `FAILED` as applicable) |

---

## Tests and results

| Suite | Result |
|-------|--------|
| `videos.ffmpeg-app.test.ts` | **2 passed** |
| Full `@aas/api` | **51 passed**, **4 skipped** (LIVE opt-in unpaid suite) |
| Playwright E2E | **2 passed** |

Existing tests were not removed or weakened. Baseline `videos.test.ts` still uses the in-suite `VIDEO_RENDERER=test` override from Vitest setup for fast CI; the new file explicitly exercises FFmpeg.

---

## Files touched

| File | Change |
|------|--------|
| `apps/api/.env` | `VIDEO_RENDERER=ffmpeg` |
| `apps/api/src/modules/videos/videos.ffmpeg-app.test.ts` | **Added** — app-level FFmpeg + refund + ownership |
| `docs/PHASE3_4_APP_LEVEL_RENDER_VERIFICATION_REPORT.md` | **This report** |

---

## Remaining blockers

1. **Live AI providers** still unverified (ElevenLabs / fal / OpenAI Speech keys missing). Scene media in this phase are **test adapters**, not paid generation.  
2. Creatomate path still needs public HTTPS `API_URL` if chosen later.  
3. Production must not use `AI_DEFAULT_*=test` (already blocked by env guards).  
4. Optional: set staging secrets and run the Phase 3.2 live checklist before Phase 4.

---

## Recommendation

App-level **FFmpeg** render + download is ready for local/dev use with test adapters.

**Do not start Phase 4** until at least one live speech + image path is verified with real provider output. Next approved action: supply staging API keys (or explicitly accept test-adapter content for further product work while documenting the limitation).
