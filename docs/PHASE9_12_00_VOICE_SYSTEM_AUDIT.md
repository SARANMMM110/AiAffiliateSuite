# Phase 9.12.00 — Voice System Audit

## Objective

Inventory existing voice architecture before extending Personal AI Voice Training Studio.

## Files inspected

- `apps/web/src/pages/voice-studio-page.tsx` (prior built-in-focused UI)
- `apps/web/src/services/voices.ts`
- `apps/api/src/modules/voices/voice.service.ts`
- `apps/api/src/modules/voices/voices.routes.ts`
- `apps/api/prisma/schema.prisma` (`VoiceProfile`, `VoiceTrainingJob`)
- `apps/api/src/services/ai/registry.ts`
- `apps/api/src/services/ai/openai.speech.provider.ts`
- `apps/api/src/services/ai/elevenlabs.provider.ts`
- `apps/api/src/services/ai/test.media.provider.ts`
- `apps/api/src/services/jobs/worker.ts`
- `packages/shared/src/schemas/voices.ts`
- `packages/shared/src/openai-speech-voices.ts`
- Prior docs: Phase 4/5/7/8/9 closeouts

## Existing capabilities

| Area | Status |
|---|---|
| Built-in OpenAI voice catalog + READY profiles | Present |
| Voice preview jobs + asset storage | Present |
| Sample upload + VOICE_TRAINING jobs | Present |
| ElevenLabs training adapter (credential-gated) | Present |
| Test/mock training provider | Present |
| Consent fields on VoiceProfile | Present |
| Credit debit/refund for train/preview | Present |
| Local signal analysis | Added in 9.12 |
| Narration presets / quality controls persistence | Added in 9.12 |
| Personal studio UI (script, MediaRecorder, analysis, test) | Added in 9.12 |

## Gaps addressed in 9.12

1. UI was built-in-centric; personal recording studio incomplete.
2. Analysis honesty (no fake emotion %).
3. Quality controls mapped only where providers support them.
4. Training status now returns **profile** READY vs job COMPLETED.

## Database changes

None required — analysis + preferred settings + saved configurations stored in `VoiceProfile.metadata` JSON.

## API changes

- `PATCH /api/voices/:id` accepts `preferredSettings`
- `POST /api/voices/:id/configurations`
- `GET /api/voices/:id/training-status` returns `status` (profile) + `jobStatus`
- Train response includes `analysis`

## Security considerations

Ownership checks, CSRF on mutating routes, MIME/size validation, no public clone endpoints, provider keys server-only.

## Commands executed

See `PHASE9_12_10_REGRESSION_REPORT.md`.

## Remaining limitations

Live custom voice with ElevenLabs remains **BLOCKED** pending approval/credentials. OpenAI cannot clone personal audio.
