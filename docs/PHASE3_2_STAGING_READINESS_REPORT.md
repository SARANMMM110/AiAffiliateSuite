# Phase 3.2 — Staging Integration Readiness Report

Date: 2026-11-09

## Verdict

**Staging configuration is prepared. No provider is live-verified in this environment.**

Adapters, production guards, actionable missing-credential errors, signed-media reachability checks, gated live tests, and operator docs are ready. First real staging calls still require approved credentials, FFmpeg and/or Creatomate public HTTPS, and an explicit opt-in (`RUN_LIVE_AI_TESTS=1`) before paid network tests.

Phase 4 was **not** started.

---

## Files inspected

| Area | Paths |
|------|--------|
| Prior reports | `docs/PHASE3_REPORT.md`, `docs/PHASE3_PROVIDER_EVALUATION.md`, `docs/PHASE3_LIVE_INTEGRATION_REPORT.md` |
| Env | `apps/api/src/config/env.ts`, `.env.example`, `apps/api/.env` (presence only; values never printed) |
| Registry / stubs | `apps/api/src/services/ai/registry.ts`, `stub.provider.ts`, `test.provider.ts`, `test.media.provider.ts` |
| Providers | `elevenlabs.provider.ts`, `fal.image.provider.ts`, `openai.speech.provider.ts`, `openai.provider.ts` |
| Renderers | `ffmpeg.renderer.ts`, `creatomate.renderer.ts`, `test.renderer.ts`, `rendering/index.ts` |
| Signed media | `signed-url.ts`, `public-media.routes.ts`, `signed-media.test.ts` |
| Domain | `voice.service.ts`, `video.service.ts`, `write.service.ts` |
| Tests | `live-providers.gated.test.ts`, `ffmpeg.renderer.test.ts`, voices/videos/credits suites, Playwright E2E |

## Files modified / added

| File | Change |
|------|--------|
| `apps/api/src/config/env.ts` | Reject `*=test` / `VIDEO_RENDERER=test` when `NODE_ENV=production`; add `RUN_LIVE_AI_TESTS` |
| `apps/api/src/config/env.test.ts` | Production test-provider rejection case |
| `apps/api/src/services/ai/registry.ts` | Explicit “OpenAI image not implemented” path |
| `apps/api/src/services/ai/stub.provider.ts` | `isConfigured() → false`; clearer NOT_CONFIGURED errors |
| `apps/api/src/services/ai/test.media.provider.ts` | Production runtime guard |
| `apps/api/src/services/ai/provider-messages.ts` | **Added** — actionable operator messages |
| `apps/api/src/services/ai/live-providers.gated.test.ts` | Config gates always run; LIVE suite skipped unless opt-in |
| `apps/api/src/services/rendering/index.ts` | Block test renderer in production |
| `apps/api/src/services/rendering/test.renderer.ts` | Production runtime guard |
| `apps/api/src/services/rendering/creatomate.renderer.ts` | Public HTTPS `API_URL` assert + secret scrubbing |
| `apps/api/src/services/media/public-api-url.ts` | **Added** — Creatomate reachability helper |
| `apps/api/src/services/media/public-api-url.test.ts` | **Added** |
| `apps/api/src/modules/videos/video.service.ts` | Actionable not-configured messages |
| `apps/api/src/modules/voices/voice.service.ts` | Actionable not-configured messages |
| `apps/api/src/modules/writes/write.service.ts` | Clarify server-only / non-prod test note |
| `.env.example` | Staging comments, `RUN_LIVE_AI_TESTS`, `ELEVENLABS_TEST_VOICE_ID` |
| `docs/PHASE3_2_STAGING_READINESS_REPORT.md` | **This report** |

---

## Provider-by-provider readiness

| Provider | Adapter code | Credentials / deps (this machine) | Production-safe? | Live verified? |
|----------|--------------|-----------------------------------|------------------|----------------|
| ElevenLabs (TTS + IVC) | Ready | `ELEVENLABS_API_KEY` missing/empty | Yes (fails closed) | **No** |
| fal.ai images | Ready | `FAL_KEY` missing/empty | Yes | **No** |
| OpenAI Speech | Ready | `OPENAI_API_KEY` missing/empty | Yes | **No** (unit mocks only) |
| OpenAI Images | **Not implemented** | N/A — set `AI_DEFAULT_IMAGE_PROVIDER=fal` | Fail-closed message | **No** |
| FFmpeg | Ready | Binary **missing** on PATH | Yes (clear error) | **No** |
| Creatomate | Ready | Key missing; `API_URL=http://localhost:4000` not public HTTPS | Yes (rejects localhost) | **No** |
| Test adapters | Ready for local/CI | Active in current `VIDEO_RENDERER=test` / defaults | **Blocked** in production | N/A (not live) |

### Credential / secret handling

- Provider keys exist only in API env (`apps/api/.env`); web exposes only `VITE_API_URL` / `VITE_APP_NAME`.
- Provider error paths scrub Bearer/API-key-like substrings (ElevenLabs, OpenAI Speech, fal, Creatomate).
- No key values are logged, committed, or written into this report.

### Test adapters cannot silently run in production

1. `loadEnv` **throws** if any `AI_DEFAULT_*=test` or `VIDEO_RENDERER=test` when `NODE_ENV=production`.
2. Registry / renderer factories refuse test adapters when `NODE_ENV=production` (fallback stub with `isConfigured=false`).
3. Test provider/renderer `generate`/`render` throw if somehow invoked under production.

---

## Exact missing prerequisites (no secret values)

1. `ELEVENLABS_API_KEY` — empty/missing  
2. `FAL_KEY` — empty/missing  
3. `OPENAI_API_KEY` — empty/missing (also needed for staging text/script)  
4. `CREATOMATE_API_KEY` — empty/missing (if cloud render path chosen)  
5. FFmpeg binary — **not on PATH** (if local render path chosen)  
6. Public HTTPS `API_URL` — currently localhost (blocks Creatomate asset fetch)  
7. Explicit approval to make paid API calls / install FFmpeg  
8. Optional for live TTS test: `ELEVENLABS_TEST_VOICE_ID`  
9. Staging operator must set real provider enums (not `test`/`stub`) under `NODE_ENV=production` or staging-equivalent

Current observed non-secret config: `NODE_ENV=development`, `API_URL=http://localhost:4000`, `VIDEO_RENDERER=test`.

---

## Staging configuration guide

### Where variables belong

| Variable | Belongs in | Client-visible? |
|----------|------------|-----------------|
| All `*_API_KEY`, `FAL_KEY`, `SESSION_SECRET`, DB URL | `apps/api/.env` (or staging secret store) | **Never** |
| `AI_DEFAULT_*`, `VIDEO_RENDERER`, `FFMPEG_PATH`, `API_URL` | API env only | No |
| `VITE_API_URL`, `VITE_APP_NAME` | `apps/web/.env` | Yes (public) |

### Required variable names (staging target)

**Core**

- `NODE_ENV=production` (or staging host with production guards)
- `API_URL=https://<public-api-host>`
- `WEB_ORIGIN=https://<public-web-host>`
- `DATABASE_URL`, `SESSION_SECRET` (≥32 chars), `COOKIE_SECURE=true`

**Providers (choose a complete path)**

| Capability | Enum | Key / binary |
|------------|------|--------------|
| Text / script | `AI_DEFAULT_TEXT_PROVIDER=openai` | `OPENAI_API_KEY` |
| Voice training | `AI_DEFAULT_VOICE_TRAINING_PROVIDER=elevenlabs` | `ELEVENLABS_API_KEY` |
| Speech / preview / scene audio | `AI_DEFAULT_SPEECH_PROVIDER=elevenlabs` *(or `openai` TTS-only)* | Matching key |
| Scene images | `AI_DEFAULT_IMAGE_PROVIDER=fal` | `FAL_KEY` (+ optional `FAL_IMAGE_MODEL`) |
| Render A | `VIDEO_RENDERER=ffmpeg` | `FFMPEG_PATH` pointing at installed binary |
| Render B | `VIDEO_RENDERER=creatomate` | `CREATOMATE_API_KEY` + public HTTPS `API_URL` |

**Do not set in staging:** `AI_DEFAULT_*=test`, `VIDEO_RENDERER=test`, `RUN_LIVE_AI_TESTS=1` on the long-lived server process.

### Provider setup (high level)

1. **ElevenLabs** — create API key in ElevenLabs console; enable Instant Voice Cloning on a commercial-capable plan; store key server-side only.  
2. **fal.ai** — create `FAL_KEY`; confirm FLUX model commercial terms for chosen `FAL_IMAGE_MODEL`.  
3. **OpenAI** — reuse/create API key for Chat + optional Speech; Speech is built-in voices only (no cloning).  
4. **FFmpeg (Windows, document only — not installed here)**  
   - `winget install --id Gyan.FFmpeg -e` **or** Chocolatey `choco install ffmpeg` **or** static build from https://www.gyan.dev/ffmpeg/builds/  
   - Confirm: `ffmpeg -version`  
   - Set `FFMPEG_PATH=ffmpeg` (or full path) and `VIDEO_RENDERER=ffmpeg`  
5. **Creatomate** — API key + public HTTPS API that can serve `/api/public/media/:token` (tunnel/ngrok/staging domain). Localhost will be rejected by the renderer.

### Safe validation steps (no paid calls required)

```bash
# 1) Boot must succeed with staging enums + keys present (do not print env)
pnpm --filter @aas/api exec node -e "require('./dist')" # or start API and hit /api/health

# 2) Config gates (always safe)
pnpm --filter @aas/api exec vitest run src/services/ai/live-providers.gated.test.ts src/services/media/public-api-url.test.ts src/config/env.test.ts

# 3) Full non-live regression
pnpm --filter @aas/shared test
pnpm --filter @aas/api test
pnpm --filter @aas/web test
pnpm test:e2e
```

### Opt-in live Vitest (paid — requires explicit approval)

```bash
# Only after keys are set in the shell/secret store and spend is approved:
# RUN_LIVE_AI_TESTS=1
# ELEVENLABS_API_KEY=... FAL_KEY=... OPENAI_API_KEY=... (never commit)
# ELEVENLABS_TEST_VOICE_ID=... (for ElevenLabs TTS case)
pnpm --filter @aas/api exec vitest run src/services/ai/live-providers.gated.test.ts
```

Skipped live tests under default CI **must not** be read as live success.

---

## Staging verification checklist

Use this on the staging host after credentials and network are ready. Check each box only when the **real** provider output is observed.

### Voice

- [ ] Create voice profile with consent recorded  
- [ ] Upload/train sample → ElevenLabs IVC succeeds → status `READY` with remote voice id  
- [ ] Preview narration plays real audio (not test WAV)  
- [ ] Credits debited for train/preview; refund on forced provider failure  

### Image

- [ ] Generate scene image via fal → PNG/JPEG stored under owning user  
- [ ] Cross-user cannot fetch asset via authenticated upload route  
- [ ] Credits debited; refund on fal failure  

### Speech

- [ ] Scene audio / OpenAI or ElevenLabs TTS returns real MPEG/WAV bytes  
- [ ] OpenAI path never claims cloning  

### Render

- [ ] **FFmpeg path:** real MP4 with `ftyp` atom; download works  
- [ ] **Creatomate path:** signed media URLs fetched over public HTTPS; MP4 returned; tokens expire  
- [ ] Invalid/expired media token rejected  
- [ ] Credits debited for render; refund on render failure  

### Recovery

- [ ] Failed scene asset job shows in UI; Retry failed assets re-queues  
- [ ] Missing provider key surfaces actionable message (env names), no secret leakage  

### Security

- [ ] No provider keys in browser bundle / network responses  
- [ ] Draft pages remain private; signed media is tokenized + short TTL only  

---

## FFmpeg (this machine)

| Check | Result |
|-------|--------|
| Available on PATH | **No** |
| Install performed | **No** (approval required) |
| Code path | Ready; missing binary → clear error |
| Gated live encode | Not run |

---

## Creatomate + signed media

| Requirement | Status |
|-------------|--------|
| Short-lived HMAC token (`SESSION_SECRET`) | Implemented |
| Timing-safe signature verify + expiry | Implemented |
| Serves single asset bytes only (no listing) | Implemented |
| `Cache-Control: private` | Implemented |
| Reject non-public `API_URL` before submit | **Added** in Phase 3.2 |
| Private assets publicly enumerable without token | **No** |

Creatomate still needs a **public HTTPS** `API_URL` (or future S3 signed URLs). Localhost is intentionally blocked.

---

## Tests executed (this session)

| Suite | Result |
|-------|--------|
| `@aas/shared` | **3 passed** |
| `@aas/api` | **48 passed**, **4 skipped** (LIVE opt-in suite) |
| `@aas/web` | **3 passed** |
| Playwright E2E | **2 passed** (test adapters) |

### Live vs skipped

| Class | Count | Meaning |
|-------|-------|---------|
| Config / safety / mocked unit | 48 API + shared/web/e2e | Not live proof |
| LIVE paid suite | **4 skipped** | `RUN_LIVE_AI_TESTS` unset — **not** a live pass |
| Real ElevenLabs / fal / OpenAI / FFmpeg / Creatomate output | **0** | Pending prerequisites + approval |

---

## Remaining blockers

1. Obtain and inject server-only staging secrets (names above).  
2. ~~Approve FFmpeg install~~ **Done (2026-11-10)** — see FFmpeg addendum / `docs/PHASE3_3_FFMPEG_VERIFICATION_REPORT.md`.  
3. Point staging `AI_DEFAULT_*` / `VIDEO_RENDERER` at real providers (not `test`). For local MP4 via app UI, set `VIDEO_RENDERER=ffmpeg` and restart API.  
4. Explicit approval for first paid calls; then run checklist + optional `RUN_LIVE_AI_TESTS=1`.  
5. Creatomate still optional; needs public HTTPS `API_URL` if chosen.  
6. Legal/commercial confirmations from Phase 3 evaluation (ElevenLabs plan, FLUX license) still apply.

---

## Exact steps for the first real staging test

1. Provision staging Postgres + API/web hosts with HTTPS.  
2. Set API secrets/enums per the guide (never commit keys).  
3. Local render path is available: set `VIDEO_RENDERER=ffmpeg` (FFmpeg 9.0.2 verified). Or use Creatomate + public `API_URL`.  
4. Deploy/restart API; confirm `/api/health` and that boot does **not** allow `*=test`.  
5. With spend approved, manually: register → Voice train/preview → Video script → Generate all scenes → Render MP4 → Download.  
6. Confirm credit ledger debit/refund and that media download is a real MP4 (or real provider audio/image).  
7. Only then mark providers live in a follow-up report; **then** reconsider Phase 4.

---

## Recommendation (next approved action)

**Do not start Phase 4 yet.**

FFmpeg local rendering is verified. Next approved action should be:

1. **Supply staging secrets** (ElevenLabs + fal + OpenAI at minimum) into the API secret store, **and/or**  
2. Set `VIDEO_RENDERER=ffmpeg` and run an app-level smoke render with existing test AI adapters, **or**  
3. **Approve Creatomate + public HTTPS tunnel/domain** if cloud render is preferred over local FFmpeg.

After provider secrets are live-verified (not just FFmpeg), produce a live-evidence addendum before any Phase 4 product work.

---

## Addendum — FFmpeg installation & real-render verification (2026-11-10)

Full detail: [`docs/PHASE3_3_FFMPEG_VERIFICATION_REPORT.md`](./PHASE3_3_FFMPEG_VERIFICATION_REPORT.md)

| Check | Result |
|-------|--------|
| FFmpeg version | **9.0.2** (Gyan full build via WinGet) |
| `ffmpeg -version` | Succeeds after Machine+User PATH refresh; also via full `FFMPEG_PATH` |
| `FFMPEG_PATH` in `apps/api/.env` | Set to WinGet `ffmpeg.exe` |
| `VIDEO_RENDERER` | Still `test` (app default); renderer unit path verified independently |
| Vitest | `ffmpeg.renderer.test.ts` — **2 passed** including real encode |
| Artifact | `apps/api/.tmp-ffmpeg-verify/phase3-3-real-render.mp4` |
| Size | 4735 bytes |
| `ffprobe` | duration **1.528s**; video **h264**; audio **aac**; format mp4 family |
| Paid APIs | None |

**Claim:** Local FFmpeg rendering is **verified** with a generated and probed MP4. App-wide `VIDEO_RENDERER=ffmpeg` UI smoke and paid AI providers remain pending.
