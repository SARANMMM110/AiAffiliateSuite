# Phase 9.12.10 — Regression Report

## Objective

Record exact build, typecheck, unit, and Playwright results for Voice Training Studio.

## Commands executed

```text
pnpm --filter @aas/shared build
pnpm --filter @aas/api exec tsc --noEmit
pnpm --filter @aas/api build
pnpm --filter @aas/web exec tsc -b --noEmit
pnpm --filter @aas/web build
pnpm --filter @aas/web test
pnpm --filter @aas/api exec vitest run src/modules/voices/voices.test.ts src/modules/voices/voices.builtin.test.ts src/services/voice/voice-analysis.test.ts
pnpm exec playwright test e2e/phase9-12-voice-training.spec.ts e2e/phase3-voice-video.spec.ts
```

## Results

| Check | Result |
|---|---|
| Shared build | **PASS** |
| API typecheck | **PASS** |
| API build | **PASS** |
| Web typecheck + build | **PASS** (includes admin-login TS narrow fix) |
| Web Vitest | **PASS** — voice-studio 9/9; broader filtered run 21/21 |
| Voice API Vitest | **PASS** — 9/9 (voices + builtin + analysis) |
| Playwright Phase 3 | **PASS** (27.3s) |
| Playwright Phase 9.12 | **PASS** (7.0s) |
| Combined Playwright | **2 passed** (48.7s) |

## Voice-specific coverage

- Consent create / deny
- Train + local analysis + `mock_custom:` provider voice id
- Preferred settings + named configurations
- Built-in catalog + preview
- Cross-user 403
- UI script/recorder/controls/testids

## Tests failed

- When the full API suite was accidentally invoked via a bad vitest filter, `videos.ffmpeg-app.test.ts` failed once on `drainJobs` (unrelated FFmpeg flake). Voice-only re-run: green.

## Tests skipped

- Controlled-live / paid AI suites (gated; not executed)

## Safety

Playwright webServer env forces `AI_DEFAULT_*_PROVIDER=test` and mock email — no paid OpenAI inheritance.

## Remaining limitations

Live ElevenLabs custom voice: BLOCKED pending approval/credentials. OpenAI cannot clone personal recordings.
