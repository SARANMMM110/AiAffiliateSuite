# Phase 7.9 — Email Studio UX Report

Date: 2026-11-11  
Project: `D:\MMM\AI Affiliate`

---

## 1. What was inspected

- `/app/email` → `email-studio-page.tsx`
- Page builder opt-in element + `page-renderer` public submit
- Composer storage format (`htmlContent` / `textContent`)
- Automation enrollments API surface

---

## 2. Already working

| Surface | Status |
|---------|--------|
| Overview counts | **PASS** |
| Subscribers / lists / tags / segments / forms | **PASS** (API-backed) |
| Templates → composer handoff | **PASS** |
| Composer draft save + preview + mobile frame | **PASS** |
| Campaigns create / estimate / mock send | **PASS** |
| Automations activate | **PASS** |
| Analytics campaign + growth | **PASS** |
| Notices / errors via Alert | **PASS** |

---

## 3. Gaps found and changes

| Gap | Change | Status |
|-----|--------|--------|
| Textarea-only composer | Incremental visual blocks (heading/text/button/link/image/divider/spacer) → apply to HTML/text | **PASS** (incremental; not full drag-drop canvas) |
| No automation execution history UI | History button + enrollments/executions panel | **PASS** |
| Missing pause/cancel/resume controls | Wired to existing campaign APIs + confirm on send/cancel | **PASS** |
| Page opt-in unwired | `formPublicKey` + `consentLabel` on schema, builder, renderer public submit | **PASS** |
| Default page doc missing consentLabel | Fixed in API `page-document.ts` factory | **PASS** |

Storage format unchanged: blocks compile into existing `htmlContent`/`textContent` (no migration).

---

## 4. Subscription form integration

| Step | Status |
|------|--------|
| Select / paste public form key on opt-in block | **PASS** |
| Published page submits to `/api/public/email/subscribe/:publicKey` | **PASS** |
| Consent checkbox required when configured | **PASS** |
| Success / error states in renderer | **PASS** |
| No exposure of private subscriber records | **PASS** |
| Browser Playwright page-builder→subscribe journey | **NOT VERIFIED** (API form tests + renderer wiring verified) |

---

## 5. Remaining UX limitations

- Blocks are list reorder (Up/Down), not free-form drag-and-drop canvas.
- No rich automation visual builder.
- Subscriber delete confirmation not exposed in studio list UI (archive/delete remains API-level).
- No dedicated Email Studio frontend unit tests (web suite still 15 pre-existing tests).

---

## 6. Verification status

**PASS** for practical studio interactions and opt-in wiring.  
**PARTIAL** vs a full third-party page-builder-class email editor (intentionally incremental).
