# Phase 14.07 — Test Results

**Date:** 2026-11-11

## API (focused)

Command: `pnpm --filter @aas/api exec vitest run src/modules/bonuses src/modules/thumbnails src/modules/campaigns`

| Suite | Tests | Result |
|---|---|---|
| `bonuses.test.ts` | 9 | passed |
| `thumbnails.test.ts` | 19 | passed |
| `campaigns.test.ts` | 23 | passed |
| **Total** | **51** | **passed** |

Providers: test/mock only. No paid API calls.

## Web

Command: `pnpm --filter @aas/web test` → **27 passed** (includes bonus studio, campaign analytics honesty, thumbnail canvas helpers)

## Shared

Command: `pnpm --filter @aas/shared test` → **3 passed**

## Typecheck / build

| Check | Result |
|---|---|
| `@aas/api` typecheck | passed |
| `@aas/web` typecheck | passed |
| `@aas/shared` typecheck | passed |
| `@aas/api` build (`tsc`) | passed |
| `@aas/web` build (`tsc -b && vite build`) | passed |
| `prisma validate` | passed |
| `prisma generate` | intermittent Windows `EPERM` while API held the query engine DLL; client was already generated and used successfully by API tests |

## Playwright

Command: `npx playwright test e2e/phase14-studios.spec.ts`

| Result | Detail |
|---|---|
| **1 passed** | Bonus create/publish/search · Thumbnail create/edit/save · Campaign wizard + status · no Soon badges |

Playwright webServer env forces `AI_DEFAULT_*_PROVIDER=test` (no paid OpenAI inheritance).
