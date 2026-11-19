# Phase 7.10–7.12 — Stabilization Audit

Date: 2026-11-11  
Project: `D:\MMM\AI Affiliate`

---

## 1. Repository baseline

| Item | Value |
|------|--------|
| Git repository | **Not present** (`fatal: not a git repository`) — no branch / no git status |
| Working tree | Uncommitted email Phase 7.9 artifacts present on disk; no git to discard |
| Package manager | pnpm@10.22.0 |
| Playwright | `@playwright/test` ^1.65.0; `playwright.config.ts`; `e2e/` with phase2 + phase3 only |
| Email Playwright coverage | **None** (Phase 7.9: NOT VERIFIED) |

### Closeout claims inspected

- `PHASE7_EMAIL_MARKETING_FINAL_CLOSEOUT.md`
- `PHASE7_9_EMAIL_HARDENING_FINAL_CLOSEOUT.md`
- `PHASE7_9_SECURITY_VERIFICATION_REPORT.md`
- `PHASE7_9_EMAIL_STUDIO_UX_REPORT.md`

### Config preserved (verified in `.env.example`)

- `EMAIL_LIVE_DELIVERY_ENABLED=false`
- `CREDIT_COST_EMAIL_AI_ASSIST=1`

---

## 2. Pre-existing vs newly introduced

### Pre-existing (confirmed by baseline `tsc` before 7.10–7.12 edits)

| Issue | Classification | Evidence |
|-------|----------------|----------|
| API **TS2742** on exported Express routers / `createApp` / `registerAndLogin` | **Pre-existing** | `declaration: true` + deep `@types/express-serve-static-core` / superagent types not portable without annotations |
| Web `voices.ts` acknowledgmentStatement assignability | **Pre-existing** | `CreateBuiltInVoiceProfileInput` requires string; client omitted default |
| Web `voice-studio-page.test.tsx` Promise resolve typing | **Pre-existing** | `resolveCreate` typed as `(value: unknown) => void` |
| Web `vitest.config.ts` Vite 6 vs Vitest-bundled Vite 7 Plugin types | **Pre-existing** | vitest 3.2.7 pulls vite 7.3.8 while `@aas/web` depends on vite 6.4.6 |
| Email Studio browser E2E absent | **Pre-existing gap** | Only API vitest E2E |
| Unsubscribe token in URL / referrer residual | **Pre-existing residual** (7.9) | Bearer token in path |
| Playwright XSS probes absent | **Pre-existing gap** | |

### Newly introduced by Phase 7.9 (already on disk; in scope to preserve)

Email module, Studio UX, opt-in wiring, hardening tests — **must not be rebuilt**.

---

## 3. Exact baseline diagnostics (captured)

### API (`pnpm --filter @aas/api exec tsc -p tsconfig.json --noEmit`)

14× TS2742: `createApp`, `authRouter`, `creditsRouter`, `publicMediaRouter`, `pagesRouter`, `publicPagesRouter`, `projectsRouter`, `uploadsRouter`, `usersRouter`, `videosRouter`, `voicesRouter`, `writesRouter`, `apiRouter`, `registerAndLogin`.

### Web (`pnpm --filter @aas/web exec tsc -b --noEmit`)

- `voice-studio-page.test.tsx(153)` TS2322  
- `voices.ts(30)` TS2322 acknowledgmentStatement  
- `vitest.config.ts(6)` TS2769 Vite Plugin version clash  

### Playwright coverage today

- `e2e/phase2-hardening.spec.ts` — auth, pages, write, credits  
- `e2e/phase3-voice-video.spec.ts` — voice/video  
- Email Studio / opt-in / unsubscribe — **missing**

### Security controls today

- Helmet (CSP off), CSRF on authenticated routes, public email CSRF-exempt  
- Webhook fail-closed without secret  
- Composer sanitize-html  
- Click tracker http(s) only  
- No route-specific `Referrer-Policy: no-referrer` on unsubscribe  

---

## 4. Planned work order

1. **7.10** Playwright Email Studio + published opt-in + unsubscribe + XSS probes (add stable testids; do not redesign Studio).  
2. **7.11** Explicit Express/Router annotations; voice + vitest typecheck fixes without removing Voice Studio or major upgrades.  
3. **7.12** Unsubscribe referrer policy / logging redaction; strengthen XSS tests; verify webhook/ownership regressions.  
4. Cross-module regression + closeout.

---

## 5. Audit status

**Baseline recorded.** Ready for implementation. No git branch available to report.

---

## 6. Post-implementation disposition

See `PHASE7_10_12_FINAL_CLOSEOUT.md`. Summary: Playwright email E2E **PASS**; API/web production builds **PASS**; unsubscribe referrer mitigations **PASS** with inherent bearer-URL residual **PARTIAL**.
