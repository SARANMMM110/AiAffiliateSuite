# Phase 9.12.01 — Voice Training UI

## Objective

Deliver a premium dark SaaS Voice Training Studio with script, recorder, analysis, quality controls, preview, Test Your Voice, profiles, history, and built-in catalog.

## Files changed

- `apps/web/src/pages/voice-studio-page.tsx`
- `apps/web/src/lib/voice-training-script.ts`
- `apps/web/src/lib/voice-quality-presets.ts`
- `apps/web/src/services/voices.ts`
- `apps/web/src/pages/voice-studio-page.test.tsx`

## Implementation details

Centered ~980px content; cyan header; credits from `/api/credits/balance`; status messages tied to profile/rec/phase state; expressive multi-section script with progress; MediaRecorder + real analyser waveform; analysis panel; quality controls with disabled unsupported sliders; preview A/B; Test Your Voice; profile list with rename/delete; session generation history; OpenAI built-in panel preserved for Phase 3 flows.

## API / DB

Uses existing voice APIs; no unrelated module changes.

## Tests

Web Vitest voice studio suite; Playwright `e2e/phase9-12-voice-training.spec.ts`.

## Remaining limitations

Browser mic tests are not fully automated in Playwright (permission). External clone vendor UI remains gated by approval messaging.
