# Phase 7.9 — Email Marketing Hardening Audit

Date: 2026-11-11  
Project: `D:\MMM\AI Affiliate`  
Nature: Inspection before targeted fixes. Live delivery remains disabled.

---

## 1. Sources inspected

- `docs/PHASE7_EMAIL_MARKETING_FINAL_CLOSEOUT.md` and PHASE7_2…7_8 reports
- `apps/api/src/modules/email/*`
- `apps/api/src/services/email/*`, `services/jobs/worker.ts`
- `packages/shared/src/schemas/page-document.ts`, `email.ts`
- `apps/web` Email Studio, page renderer/builder opt-in
- `email.test.ts`

---

## 2. Working functionality (evidence)

| Area | Status | Evidence |
|------|--------|----------|
| Subscriber CRUD + ownership | **WORKING** | `subscribers.service.ts`, tests |
| Consent grant/withdraw + audit | **WORKING** | `setMarketingConsent`, ConsentEvent |
| Lists/tags/segments AST | **WORKING** | no raw SQL; preview API |
| Pre-send eligibility recheck | **WORKING** | `processEmailSendJob` calls `marketingEligibility` |
| Delivery idempotency key | **WORKING** | unique `idempotencyKey` on EmailDelivery |
| Mock provider default | **WORKING** | `EMAIL_*_PROVIDER=mock`, live flag false |
| Campaign dispatch + mock send | **WORKING** | existing email.test campaign case |
| Unsubscribe token path | **WORKING** | public GET/POST unsubscribe |
| AI assist credits (test provider) | **WORKING** | email.test AI case |
| Analytics from events | **WORKING** | campaign analytics after send |

---

## 3. Defects and gaps

| ID | Severity | Finding | Location | Classification |
|----|----------|---------|----------|----------------|
| D1 | **Critical** | Webhooks accepted when `EMAIL_WEBHOOK_SECRET` unset (`if (expected && …)` fail-open) | `delivery.service.ts` `ingestProviderWebhook` | **DEFECT** |
| D2 | **High** | Campaign pause/cancel only checked at dispatch start — mid-loop continues queuing | `campaigns.service.ts` `processCampaignDispatch` | **DEFECT** |
| D3 | **High** | Queued `EMAIL_SEND` ignores later campaign CANCELLED/PAUSED | `processEmailSendJob` | **DEFECT** |
| D4 | **High** | CONDITION step only checks `requireMarketingConsent`; no true/false branch | `automations.service.ts` | **PARTIAL** |
| D5 | **High** | Automation wait/resume and step types lack dedicated tests | `email.test.ts` | **MISSING tests** |
| D6 | **Medium** | WAIT allows any numeric duration (0/NaN); no reject of invalid/huge waits | WAIT handler | **PARTIAL** |
| D7 | **Medium** | Page-builder `optin` still disabled; no `formPublicKey` | `page-document.ts`, `page-renderer.tsx` | **MISSING** |
| D8 | **Medium** | Composer is textarea-only; no block editor | Email Studio | **PARTIAL** (known) |
| D9 | **Medium** | No automation execution history UI | Email Studio | **PARTIAL** |
| D10 | **Low** | Resume = `queueCampaignNow` from PAUSED; no dedicated `/resume` alias | campaigns routes | **WORKING** with naming gap |
| D11 | **Low** | Segment-enter trigger not continuously evaluated | automations | **PARTIAL** (documented prior) |
| D12 | **Info** | Double opt-in pending confirmation email blocked on live delivery | forms | **BLOCKED** (live) |

---

## 4. Integration gaps

1. End-to-end single test covering subscribe→consent→list→tag→segment→template→campaign→schedule/queue→mock deliver→events→analytics→unsubscribe.
2. Automation enrollment → WAIT → due resume → SEND with consent withdrawn mid-wait.
3. Public page opt-in → `SubscriptionForm` submit.
4. Webhook auth fail-closed + duplicate event.

---

## 5. Security concerns

- D1 webhook fail-open.
- Public subscribe CSRF-exempt (intentional) — rate-limited; keep monitored.
- Unsubscribe tokens in URLs — ensure not logged (no evidence of logging tokens in delivery path).
- Click tracker validates http(s) only — **WORKING**.

---

## 6. Recommended fixes (this phase)

1. Fail closed on webhooks without configured secret.
2. Recheck campaign status during dispatch loop and in `EMAIL_SEND`.
3. Harden CONDITION branches + WAIT validation; cancel enrollment when ineligible before any SEND after wait.
4. Wire opt-in `formPublicKey` to public subscribe UI.
5. Add incremental block composer helpers (not a full third-party builder).
6. Add dedicated automation + E2E + security tests.
7. Light Email Studio UX: confirm deletes, automation history fetch.

---

## 7. Audit status

Initial audit: **PARTIAL** — platform existed; hardening required.

Post-hardening disposition (see sibling Phase 7.9 reports):

| ID | Disposition |
|----|-------------|
| D1 | **FIXED** — webhook fail-closed |
| D2 | **FIXED** — mid-dispatch status recheck |
| D3 | **FIXED** — send job respects pause/cancel |
| D4 | **FIXED** — CONDITION branches |
| D5 | **FIXED** — dedicated automation + e2e tests |
| D6 | **FIXED** — WAIT validation + cap |
| D7 | **FIXED** — opt-in `formPublicKey` wired |
| D8 | **PARTIAL** — incremental block composer (not full DnD) |
| D9 | **FIXED** — enrollment history UI |
| D10 | **FIXED** — resume API already present; UI wired |
| D11 | **OPEN** — segment-enter continuous eval |
| D12 | **BLOCKED** — double opt-in email needs live delivery |

Overall after 7.9: mock-mode product workflow **PASS** with documented residual gaps.
