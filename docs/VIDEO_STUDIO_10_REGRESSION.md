# Video Studio 10 — Regression

## Commands executed

```text
pnpm --filter @aas/shared build
pnpm --filter @aas/api exec tsc --noEmit
pnpm --filter @aas/web exec tsc -b --noEmit
pnpm --filter @aas/api exec vitest run src/modules/videos/videos.test.ts src/modules/videos/scene-audio-builtin-voice.test.ts src/modules/videos/scene-audio-duration.test.ts
pnpm --filter @aas/web exec vitest run src/pages/video-voice-selector.test.tsx src/pages/voice-studio-page.test.tsx
pnpm exec playwright test e2e/phase-video-studio.spec.ts e2e/phase3-voice-video.spec.ts
```

## Results

| Check | Result |
|---|---|
| Shared build | PASS |
| API typecheck | PASS |
| Web typecheck | PASS |
| Video API Vitest (6) | PASS |
| Web voice-gate + voice studio (8) | PASS |
| Playwright phase-video-studio | PASS (10.0s) |
| Playwright Phase 3 voice+video | PASS (24.8s) |

## Safety

E2E forces test AI providers; no paid OpenAI inheritance.
