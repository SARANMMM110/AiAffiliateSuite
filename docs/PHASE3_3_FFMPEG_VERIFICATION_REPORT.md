# Phase 3.3 — FFmpeg Installation & Real Render Verification

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`

## Verdict

**FFmpeg local rendering is verified.** A real MP4 was generated from deterministic test PNG + WAV inputs, written to disk, and validated with `ffprobe` (video + audio streams, duration, container).

No paid API calls were made. Unrelated product features were not changed.

---

## 1. Renderer inspection

File: `apps/api/src/services/rendering/ffmpeg.renderer.ts`

| Behavior | Implementation |
|----------|----------------|
| Binary | `env().FFMPEG_PATH` (default `ffmpeg`) via `spawn` |
| Availability | `isFfmpegAvailable()` → `ffmpeg -version` |
| Per-scene encode | still image loop + WAV → H.264/`libx264` + AAC, `yuv420p`, `+faststart` |
| Concat | ffmpeg concat demuxer → final `out.mp4` |
| Container check | bytes offset 4..8 must be `ftyp` |
| Duration / streams | `probeMediaFile()` prefers sibling `ffprobe`, falls back to `ffmpeg -i` |

**Fix in this phase:** duration probing previously used `ffmpeg -i` through a helper that rejected non-zero exit codes (ffmpeg `-i` typically exits `1`), so duration often fell back to an estimate. Probing now uses `ffprobe` JSON when available.

---

## 2. Env loading (`FFMPEG_PATH` / `VIDEO_RENDERER`)

| Source | How loaded |
|--------|------------|
| Runtime API | `apps/api/src/index.ts` → `dotenv/config` then `loadEnv()` from `apps/api/src/config/env.ts` |
| Vitest | `apps/api/src/test/setup.ts` loads `apps/api/.env` via dotenv, then `loadEnv()` |
| Schema | `FFMPEG_PATH: z.string().default("ffmpeg")`; `VIDEO_RENDERER: stub\|test\|ffmpeg\|creatomate` |

### Values after this verification (secrets omitted)

| Variable | Value used |
|----------|------------|
| `VIDEO_RENDERER` | `test` (app/E2E still use test renderer; FFmpeg proven via direct renderer tests) |
| `FFMPEG_PATH` | Full WinGet path to `ffmpeg.exe` 9.0.2 (set in `apps/api/.env`) |

Full path was set because newly opened shells (and Cursor terminals) may not see WinGet PATH until refreshed. After refreshing Machine+User PATH, bare `ffmpeg` also resolves.

---

## 3. Commands executed

### PATH refresh (Windows)

```powershell
$machinePath = [Environment]::GetEnvironmentVariable("Path","Machine")
$userPath = [Environment]::GetEnvironmentVariable("Path","User")
$env:Path = "$machinePath;$userPath"
```

### Version / location

```text
ffmpeg -version
# ffmpeg version 9.0.2-full_build-www.gyan.dev

where.exe ffmpeg
# C:\Users\SARAVANAN\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe
```

### Unit / integration tests

```bash
pnpm --filter @aas/api exec vitest run src/services/rendering/ffmpeg.renderer.test.ts
```

Result: **2 passed** (availability + real MP4), ~1.6s for the render case.

### Artifact probe

```powershell
ffprobe -v error -show_entries format=duration,format_name,size -show_entries stream=index,codec_type,codec_name -of json "apps\api\.tmp-ffmpeg-verify\phase3-3-real-render.mp4"
```

---

## 4. Generated test output

| Field | Result |
|-------|--------|
| Path | `apps/api/.tmp-ffmpeg-verify/phase3-3-real-render.mp4` |
| Exists | **Yes** |
| Size | **4735 bytes** (> 0) |
| Container | `ftyp` present; `format_name` = `mov,mp4,m4a,3gp,3g2,mj2` |
| Duration | **1.528 s** |
| Video stream | **Yes** — `h264` |
| Audio stream | **Yes** — `aac` |
| Inputs | 2 scenes × 1×1 PNG (`TEST_PNG`) + silent WAV (~0.7s each) |
| Dimensions requested | 640×360 |

---

## 5. Code / config changes

| File | Change |
|------|--------|
| `apps/api/src/services/rendering/ffmpeg.renderer.ts` | `probeMediaFile()`, ffprobe-first probing, allow non-zero for `ffmpeg -i` fallback |
| `apps/api/src/services/rendering/ffmpeg.renderer.test.ts` | Availability test + real MP4 artifact write + stream assertions |
| `apps/api/.env` | Set `FFMPEG_PATH` to WinGet `ffmpeg.exe` (local only; not committed) |
| `.env.example` | Note about full path on Windows |
| `.gitignore` | Ignore `apps/api/.tmp-ffmpeg-verify/` |
| `docs/PHASE3_2_STAGING_READINESS_REPORT.md` | FFmpeg addendum |
| `docs/PHASE3_3_FFMPEG_VERIFICATION_REPORT.md` | This report |

---

## 6. What is verified vs not

| Claim | Status |
|-------|--------|
| FFmpeg 9.0.2 installed and executable | **Verified** |
| API env can load `FFMPEG_PATH` and run `-version` | **Verified** |
| Renderer produces real MP4 from test image+audio | **Verified** |
| Output file valid container + duration + A/V streams | **Verified** |
| End-to-end UI “Render MP4” with `VIDEO_RENDERER=ffmpeg` | **Not run** (`VIDEO_RENDERER` still `test`) |
| Creatomate / paid speech / fal | **Not run** (out of scope) |

---

## 7. Remaining blockers (broader staging)

1. Set `VIDEO_RENDERER=ffmpeg` when ready for app-level local renders (restart API).  
2. Provider API keys still missing for live voice/image/speech staging.  
3. Creatomate still needs public HTTPS `API_URL` if cloud render is chosen.  
4. Open a **new** terminal (or refresh PATH) so bare `ffmpeg` works without the full `FFMPEG_PATH`.  
5. Do not start Phase 4 until staging AI providers are live-verified (FFmpeg alone is not sufficient).

---

## Recommendation

FFmpeg local render is ready for use. Next: either switch `VIDEO_RENDERER=ffmpeg` for an app-level smoke render with test adapters, or supply staging AI keys for the first paid/live checklist — still **no Phase 4** until that broader staging evidence exists.
