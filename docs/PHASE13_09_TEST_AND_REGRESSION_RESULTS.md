# Phase 13.09 — Test and Regression Results

**Date:** 2026-11-11  
**Live paid providers:** Not run

## API focused tests

Command covered OpenVoice unit paths, registry, voices, scene-audio gate, videos, ffmpeg.

| Result | Count |
|---|---|
| Files | 8 passed |
| Tests | **32 passed** |

Includes new `openvoice.provider.phase13.test.ts` (engine unavailable / not ready / synthesize / train failure paths).

## Web focused tests

| Result | Count |
|---|---|
| Files | 2 passed |
| Tests | **8 passed** |

## Typechecks

| Package | Result |
|---|---|
| `@aas/api` | PASS |
| `@aas/web` | PASS |
| `@aas/shared` | PASS |

## Production builds

| Package | Result |
|---|---|
| `@aas/shared` | PASS |
| `@aas/api` | PASS |
| `@aas/web` | PASS (`vite build`) |

## Playwright (mock/test adapters)

| Spec | Result |
|---|---|
| `e2e/phase3-voice-video.spec.ts` | PASS |
| `e2e/phase9-12-voice-training.spec.ts` | PASS |
| Total | **2 passed** |

Playwright continued to use existing test/mock voice paths; OpenVoice was not injected into CI e2e env.

## Status

**PASS** for automated regression executed in this phase.  
Does **not** elevate blocked E2E personal OpenVoice recording/synthesis/render stages to PASS.
