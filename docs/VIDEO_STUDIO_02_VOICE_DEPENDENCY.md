# Video Studio 02 — Voice Dependency

## Objective

Require READY personal custom voice for video creation and scene narration.

## Files changed

- `apps/api/src/modules/voices/voice.service.ts` — `requireReadyPersonalCustomVoice`
- `apps/api/src/modules/videos/video.service.ts` — create/update/audio/batch gates
- `packages/shared/src/schemas/videos.ts` — required `voiceProfileId`
- `apps/web/src/lib/personal-voice.ts`

## Behavior

Built-in OpenAI catalog voices are rejected. Missing voice rejected. Backend enforces; FE disables Create + redirects `/videos/new` when not ready.
