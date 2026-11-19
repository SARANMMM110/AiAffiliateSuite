# UI Redesign 06 — Regression Results

**Date:** 2026-11-11

## Typecheck / build

| Check | Result |
|-------|--------|
| `@aas/web` `tsc -b --noEmit` | Pass |
| `@aas/api` `tsc --noEmit` | Pass (via production build) |
| `@aas/shared` build | Pass |
| `@aas/web` production build | Pass |
| `@aas/api` production build | Pass |

## Unit / package tests

| Suite | Result |
|-------|--------|
| `@aas/web` vitest | **27 passed** / 11 files |
| `@aas/shared` vitest | **3 passed** |
| `@aas/api` vitest | **236 passed**, 13 skipped (controlled-live) / 41 files passed, 11 skipped |

## Playwright (mock/test providers)

Run with elevated rate limits + test AI providers on local API.

| Spec | Result |
|------|--------|
| `e2e/phase14-studios.spec.ts` | Pass |
| `e2e/phase7-email-studio.spec.ts` | Pass |
| `e2e/phase2-hardening.spec.ts` | Pass |
| `e2e/phase9-12-voice-training.spec.ts` | Pass |
| `e2e/phase-video-studio.spec.ts` | Pass |
| `e2e/phase3-voice-video.spec.ts` | Pass |

**E2E total executed this session:** 6 passed

## E2E selector adaptations

Dashboard module cards introduced ambiguous accessible names for nav links. Added `e2e/helpers/nav.ts` (`clickAppNav`) and updated affected specs to click within `app-sidebar-nav`. Sign-out scoped to banner where needed.

## Notes

- First Playwright batch failed with HTTP 429 when reusing an API process without elevated `RATE_LIMIT_MAX`. Restarted API with e2e-friendly env; then suites passed.
- No paid AI provider calls were made (`AI_DEFAULT_*_PROVIDER=test`, live suites skipped).
