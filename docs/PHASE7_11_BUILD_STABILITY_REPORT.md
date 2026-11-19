# Phase 7.11 — Build Stability Report

Date: 2026-11-11  
Project: `D:\MMM\AI Affiliate`

---

## 1. Baseline diagnostics (before fixes)

### API — 14× TS2742
Exported Express routers / `createApp` / `registerAndLogin` could not be named portably under `declaration: true` without explicit annotations (deep `@types/express-serve-static-core` / superagent).

### Web
1. `voices.ts` — `acknowledgmentStatement` optional omit vs required `CreateBuiltInVoiceProfileInput`
2. `voice-studio-page.test.tsx` — Promise resolve typed as `unknown`
3. `vitest.config.ts` included in `tsc -b` — Vite 6 (app) vs Vite 7 (vitest) Plugin type clash

---

## 2. Root causes

| Issue | Root cause | Fix |
|-------|------------|-----|
| TS2742 routers | Inferred `Router` emit needs explicit portable annotation | `export const x: Router = Router()`; `createApp(): Express` |
| TS2742 helpers | Test helpers compiled into API `dist` | Exclude `src/test/**` from API tsconfig |
| Voice create body | Zod output type requires acknowledgment string | Always set `OPENAI_BUILTIN_VOICE_ACKNOWLEDGMENT` |
| Voice test Promise | Incorrect resolve typing | Type resolve as `{ voice: typeof builtinProfile }` |
| Vitest/Vite clash | Typechecking vitest.config against mismatched vite majors | Exclude `vitest.config.ts` + `*.test.*` from web app `tsc -b` (vitest still loads config at runtime) |

No major dependency upgrades. Voice Studio preserved.

---

## 3. Files changed (build)

- `apps/api/src/app.ts`
- `apps/api/src/routes/index.ts`
- `apps/api/src/modules/*/*.routes.ts` (Router annotations)
- `apps/api/tsconfig.json`
- `apps/web/src/services/voices.ts`
- `apps/web/src/pages/voice-studio-page.test.tsx`
- `apps/web/tsconfig.json`

---

## 4. Final results (exact)

| Command | Result |
|---------|--------|
| `pnpm --filter @aas/shared build` | **PASS** |
| `pnpm --filter @aas/api build` | **PASS** (`tsc -p tsconfig.json`) |
| `pnpm --filter @aas/web build` | **PASS** (`tsc -b && vite build`) |
| `pnpm --filter @aas/api typecheck` | **PASS** |
| `pnpm --filter @aas/web typecheck` | **PASS** |
| `pnpm --filter @aas/shared typecheck` | **PASS** |
| Web vitest (incl. Voice Studio) | **15 passed** |
| Email module vitest | **18 passed** |
| Full API vitest | **167 passed / 13 skipped** |

---

## 5. Verification status

**PASS** — Previously reported production TypeScript/build failures are resolved with targeted annotations and config scoping. Voice Studio remains functional and tested.
