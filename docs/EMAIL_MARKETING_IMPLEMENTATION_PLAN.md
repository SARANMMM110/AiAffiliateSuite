# Email Marketing Implementation Plan

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Source audit: `docs/PHASE7_EMAIL_MARKETING_READINESS_AUDIT.md`

---

## 1. Dependency check — Phase 7.1

| Check | Result |
|-------|--------|
| `Subscriber` (or equivalent) Prisma model | **MISSING** |
| Subscriber API module / routes | **MISSING** |
| Subscriber UI under `/app/email` | **PLACEHOLDER only** |
| Docs `PHASE7_1_*` | **MISSING** |

**Blocker:** Phase 7.1 Subscriber Management was never implemented. Phases 7.2–7.8 cannot be built against assumed models.

**Prerequisite work (will be completed first in this effort):**

1. Add `Subscriber` model with owner isolation, normalized email, status, timestamps.
2. Authenticated CRUD + search/filter + duplicate detection.
3. Replace `/app/email` placeholder with a working subscribers surface.
4. Tests for ownership, validation, duplicates.
5. Document as Phase 7.1 foundation inside this plan / phase reports (no separate prior 7.1 report existed).

**No duplicate subscriber models will be created.** Later phases extend this foundation only.

---

## 2. Existing implementation (adjacent)

| Asset | Status | Reuse |
|-------|--------|-------|
| AI Write Email | Implemented | Copy assist (7.7) |
| Generic Prisma `Campaign` | Schema stub only | **Do not** reuse for email campaigns — conflicting semantics |
| Opt-in page element | Visual placeholder | Hook public forms (7.2) later |
| Password reset | Token + log-only | Transactional mail path after 7.4 |
| Background jobs | Video/voice | Extend with `EMAIL_*` job types |
| Credits ledger | Implemented | Optional AI costs only; **do not change** existing costs |
| `sanitize-html` | In API deps | HTML email sanitization |

---

## 3. Proposed data model (conceptual → Prisma)

Separate email campaign entities from generic `Campaign`.

| Entity | Phase | Notes |
|--------|-------|-------|
| `Subscriber` | 7.1 | Unique `(userId, emailNormalized)`; status; names; customFields JSON |
| `EmailList` / `EmailListMember` | 7.2 | Soft membership; deleting list does not delete subscribers |
| `EmailTag` / `SubscriberTag` | 7.2 | Unique per owner name; unique assignment |
| `EmailSegment` | 7.2 | JSON filter AST (validated; never raw SQL) |
| `ConsentEvent` | 7.2 | Append-only audit |
| `SubscriptionForm` | 7.2 | Public form config + list target |
| `EmailTemplate` / `EmailDraft` | 7.3 | Sanitized HTML + plain text |
| `EmailCampaign` / `EmailCampaignRecipient` | 7.5 | Distinct from `Campaign` |
| `EmailDelivery` / `EmailEvent` | 7.4 / 7.8 | Queue + provider events |
| `EmailAutomation` / Step / Enrollment / Execution | 7.6 | Persistent state |
| Unsubscribe tokens | 7.4 | Opaque tokens; no raw email/id in URL |

Suppression is modeled on `Subscriber` status flags + consent events (unsubscribed / bounced / complained / suppressed).

---

## 4. API structure

| Mount | Auth | Purpose |
|-------|------|---------|
| `/api/email/*` | `requireAuth` | Subscribers, lists, tags, segments, templates, drafts, campaigns, automations, analytics |
| `/api/public/email/*` | Public + rate limit | Subscribe form, unsubscribe, tracking, webhooks |

Module layout: `apps/api/src/modules/email/` (routes + services + tests), shared Zod in `packages/shared/src/schemas/email.ts`.

---

## 5. Frontend structure

- Flip Email nav from `planned` to live.
- Nested Email workspace under `/app/email` (overview, subscribers, lists, segments, tags, templates, composer, campaigns, automations, analytics).
- Client: `apps/web/src/services/email.ts`.
- Reuse existing UI primitives (`Button`, `Card`, `Alert`, `Input`, React Query).

---

## 6. Background jobs

New `BackgroundJobType` values (additive):

- `EMAIL_CAMPAIGN_DISPATCH`
- `EMAIL_SEND`
- `EMAIL_AUTOMATION_STEP`

Delivery default: **mock** provider. Live send requires explicit env enablement flags (default off).

---

## 7. External integrations

| Decision | Status |
|----------|--------|
| Live ESP / SMTP vendor | **Pending user decision** |
| Adapter contract + mock | Implemented in Phase 7.4 |
| Live delivery default | **Disabled** |
| Paid AI during tests | **Forbidden** — use test text provider |

---

## 8. Phase order and dependencies

```text
7.1 Subscribers  →  7.2 Lists/Tags/Segments/Consent/Public forms
                 →  7.3 Composer/Templates
                 →  7.4 Delivery/Unsub/Webhooks (mock)
                 →  7.5 Campaigns/Scheduling
                 →  7.6 Automations
                 →  7.7 AI enhancements (reuse writes/registry)
                 →  7.8 Analytics
```

---

## 9. Risks

| Risk | Mitigation |
|------|------------|
| Accidental real sends | Mock default; `EMAIL_LIVE_DELIVERY_ENABLED=false` |
| Marketing without consent | Pre-send eligibility checks |
| IDOR across accounts | Always scope by `req.user.id` |
| Generic `Campaign` confusion | Separate `EmailCampaign` model |
| Worker retry double-send | Idempotency keys + delivery unique constraints |
| Scope size | Ship phase-complete vertical slices with tests/docs |

---

## 10. Verification criteria (global)

- Existing monorepo tests still pass.
- New API tests cover ownership, consent, suppression, idempotency.
- No real email or paid AI calls in CI/dev defaults.
- Each phase has a report with PASS/PARTIAL/BLOCKED as defined in the brief.
- Live delivery remains disabled unless explicitly configured later.

---

## 11. Proceed decision

**Phase 7.1 prerequisite will be implemented first**, then Phases 7.2–7.8 in order. No assumed subscriber schema; no reuse of generic `Campaign` for outbound email.
