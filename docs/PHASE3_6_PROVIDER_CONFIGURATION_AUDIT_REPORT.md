# Phase 3.6 — OpenAI and Gemini Configuration Audit

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`

## Verdict

| Category | Status |
|----------|--------|
| **Configured credential (local)** | `OPENAI_API_KEY` is present in `apps/api/.env` |
| **Gemini credential** | **Not found** in API/web/root env files or Windows env under known names |
| **Implemented adapters** | OpenAI text + OpenAI speech (and existing ElevenLabs / fal / FFmpeg) |
| **Gemini adapter** | **Not implemented** — no registry path, no env schema field |
| **Live-verified providers** | **None claimed this phase** (live suite gated; no `RUN_LIVE_AI_TESTS`) |
| **Active runtime AI selection** | Still **`test`** adapters for text/speech/image/voice |
| **FFmpeg** | Preserved: `VIDEO_RENDERER=ffmpeg`, `FFMPEG_PATH` present and resolves |

Phase 4 was **not** started. Secret values are **not** printed in this report.

---

## 1. `apps/api/.env` inspection (presence only)

| Variable | Status |
|----------|--------|
| `OPENAI_API_KEY` | **present** (non-empty; `sk-*` shape) |
| `GEMINI_API_KEY` | line **missing** |
| `GOOGLE_API_KEY` / `GOOGLE_AI_API_KEY` / `GOOGLE_GENERATIVE_AI_API_KEY` | **missing** |
| `ELEVENLABS_API_KEY` | **missing** |
| `FAL_KEY` | **missing** |
| `AI_DEFAULT_TEXT_PROVIDER` | `test` |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` |
| `AI_DEFAULT_IMAGE_PROVIDER` | `test` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `VIDEO_RENDERER` | `ffmpeg` |
| `FFMPEG_PATH` | **present** (points at `ffmpeg.exe`, file exists) |
| `RUN_LIVE_AI_TESTS` | unset |

Root `D:\MMM\AI Affiliate\.env` also has no Gemini-named variables (presence scan).  
`apps/web/.env` has only public `VITE_*` vars (no provider keys).

---

## 2. OpenAI credential detection

| Check | Result |
|-------|--------|
| Env loads `OPENAI_API_KEY` | Yes |
| `createOpenAITextProvider().isConfigured()` when key present | **true** (config-only test) |
| `createOpenAISpeechProvider().isConfigured()` when key present | **true** (config-only test) |
| Registry uses OpenAI by default today | **No** — defaults remain `test` until enums are switched |

**Configured ≠ selected ≠ live-verified.**

---

## 3. Gemini key naming / storage

| Question | Finding |
|----------|---------|
| How is Gemini named in this codebase? | **It is not.** No `GEMINI_*` / Google Generative AI symbols in `apps/api/src` |
| Where is the Gemini key stored locally? | **Not located** in `apps/api/.env`, root `.env`, `apps/web/.env`, or Windows Process/User/Machine env under common names |
| Env schema support | `apps/api/src/config/env.ts` has `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, `FAL_KEY` — **no Gemini field** |

If a Gemini key was saved in another tool (browser password manager, Cursor UI, etc.), it is **outside** this application’s provider configuration and is unused by the API.

---

## 4. Registry: is Gemini implemented?

**No.**

`createAIRegistry()` resolves:

- text → `test` / `openai` / `stub`
- speech → `test` / `elevenlabs` / `openai` / `stub`
- image → `test` / `fal` / stub / unimplemented openai-images placeholder
- voice training → `test` / `elevenlabs` / `stub`

There is **no** Gemini provider module and **no** `AI_DEFAULT_*=gemini` enum. Per instructions, provider selection was **not** changed to Gemini.

---

## 5. Credential exposure audit

| Surface | Result |
|---------|--------|
| `apps/web/src` | No provider key names/shapes found |
| `docs/` | No secret-shaped `sk-proj-` / `AQ.` material found |
| `.env.example` | Placeholder empty `OPENAI_API_KEY=` only |
| `.gitignore` | Ignores `.env`, `.env.local`, `.env.*.local` |
| Git repository | Workspace reports **not a git repo** at audit time (no remote leak via `git` from here) |
| Browser-facing env | Web only documents `VITE_API_URL` / `VITE_APP_NAME` |

**Note:** A local pnpm workspace copy under `node_modules/.../@aas/api/.env` may mirror `apps/api/.env` on disk. That is a local packaging artifact, not a frontend exposure path; keep `.env` gitignored.

---

## 6. Missing ElevenLabs / fal errors

Gated configuration tests confirm:

- ElevenLabs without `ELEVENLABS_API_KEY` → `isConfigured() === false` and `NOT_CONFIGURED` with actionable guidance  
- fal without `FAL_KEY` → same pattern  

---

## 7. Test hygiene fix (this audit)

OpenAI unit tests previously auto-invoked **live** `generateText` / `generateSpeech` whenever `OPENAI_API_KEY` was loaded from dotenv (no `RUN_LIVE_AI_TESTS` gate).

**Changed:** those network cases are now `describe.skipIf(RUN_LIVE_AI_TESTS !== "1")`. Config detection remains non-network.

**Honesty:** During an earlier audit command (before the gate), Vitest timings indicated those live OpenAI cases likely **did** execute once against the configured key. That was unintended for this audit’s “no live calls” rule. After the fix, the full non-live suite skips them.

---

## 8. Regression (non-live)

`RUN_LIVE_AI_TESTS` left unset / disabled.

| Suite | Result |
|-------|--------|
| `@aas/shared` | **3 passed** |
| `@aas/api` | **56 passed**, **7 skipped** (LIVE opt-in suites) |
| `@aas/web` | **3 passed** |

Includes FFmpeg app-level tests, provider config gates, credit/ownership suites.

---

## Clear distinction summary

| Layer | OpenAI | Gemini | ElevenLabs | fal.ai | FFmpeg |
|-------|--------|--------|------------|--------|--------|
| Credential configured locally | **Yes** | **No (not found)** | No | No | N/A (binary path yes) |
| Adapter implemented | **Yes** (text + speech) | **No** | Yes | Yes | Yes |
| Selected in current `.env` | No (`test`) | N/A | No (`test`) | No (`test`) | **Yes** (`ffmpeg`) |
| Live-verified this phase | **No** | **No** | **No** | **No** | Previously verified (Phases 3.3–3.4); not re-claimed as new AI live proof |

---

## Remaining blockers

1. Gemini cannot be enabled until an adapter + env schema + registry path exist (out of scope to invent here).  
2. To use OpenAI in the app: set `AI_DEFAULT_TEXT_PROVIDER=openai` and/or `AI_DEFAULT_SPEECH_PROVIDER=openai`, restart API, then opt-in live tests with `RUN_LIVE_AI_TESTS=1` **only with spend approval**.  
3. Image/voice cloning still need `FAL_KEY` / `ELEVENLABS_API_KEY`.  
4. Rotate any keys that were previously pasted into chat.

---

## Recommendation

- Treat **OpenAI as configured but not selected and not live-verified**.  
- Treat **Gemini as not integrated and not configured in this app’s env**.  
- Keep `VIDEO_RENDERER=ffmpeg`.  
- Do **not** start Phase 4 until live OpenAI (and/or other providers) are explicitly selected, tested under `RUN_LIVE_AI_TESTS=1`, and documented with real outputs.
