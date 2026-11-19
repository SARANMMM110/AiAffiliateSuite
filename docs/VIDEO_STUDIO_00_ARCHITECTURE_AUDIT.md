# Video Studio 00 — Architecture Audit

## Objective

Inventory existing Video Studio before completing voice-gated workflow.

## Files inspected

- `apps/web/src/pages/video-studio-page.tsx` (legacy combined page)
- `apps/web/src/services/videos.ts`
- `apps/api/src/modules/videos/video.service.ts`
- `apps/api/src/modules/videos/voices.routes` → `videos.routes.ts`
- `apps/api/prisma/schema.prisma` (`VideoProject`, `VideoScene`)
- `apps/api/src/modules/pages/product-extract.ts`
- `apps/api/src/utils/ssrf.ts`
- Phase 3/6/8/9 docs

## Findings

Pipeline already existed: create → analyze → script → generate-all → render.

Gaps closed in this phase:

- Create required READY **personal** custom voice (not OpenAI built-in).
- Dashboard voice gate + Make New Video page.
- Blank video (5 scenes).
- Per-scene generate image/audio in UI.
- Product info review editors.

## Remaining limitations

Live custom-voice speech still depends on a compatible speech provider (OpenAI TTS cannot synthesize personal clone ids). Mock/test speech used in automated runs.
