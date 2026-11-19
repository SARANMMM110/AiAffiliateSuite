# Phase 14.02 — Thumbnail Studio

## Routes (web)

| Path | Purpose |
|---|---|
| `/app/thumbnails` | Library (grid/list), templates/presets create flow |
| `/app/thumbnails/:thumbnailId` | SVG canvas editor + AI panel + export |

## Canvas

- Editable layers: background, rect, ellipse, text, image
- Drag, resize, layer order, duplicate/delete, undo/redo, zoom/fit
- Designs persist as `designJson` (version 1)

## Presets

YouTube 1280×720, Shorts/Story 1080×1920, Instagram 1080×1080 / 1080×1350, Facebook 1200×630, custom (capped).

## Templates

Eight system templates with editable layers (not static images): product promotion, affiliate review, tutorial, comparison, listicle, educational, promotional offer, announcement.

## AI (backend only)

- Modes: background, concept, variations, headlines
- Credits: `CREDIT_COST_SCENE_IMAGE` / `CREDIT_COST_WRITE_POST` (unchanged prices)
- Debit + refund on failure; no automatic retries; test providers in automated tests

## Export

Client renders SVG → canvas → PNG/JPEG → `POST /api/thumbnails/:id/export` (mime + dimension validation) → asset library + download.
