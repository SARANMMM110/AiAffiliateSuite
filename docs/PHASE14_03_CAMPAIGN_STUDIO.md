# Phase 14.03 — Campaign Studio

**Note:** Distinct from Email Studio `EmailCampaign` send workflows.

## Routes (web)

| Path | Purpose |
|---|---|
| `/app/campaigns` | Dashboard by status + search/sort |
| `/app/campaigns/new` | 5-step wizard (resumable via `?id=`) |
| `/app/campaigns/:campaignId` | Detail: edit, assets, analytics, activity |

## Wizard

1. Campaign info  
2. Product & offer (validated affiliate/tracking URLs)  
3. Assets (link existing pages, email, videos, thumbnails, bonuses, bundles, writes, media — no copies)  
4. Strategy  
5. Review + honest readiness checklist  

## Status transitions

Validated server-side (e.g. DRAFT→ACTIVE/ARCHIVED, ACTIVE↔PAUSED, … ARCHIVED→DRAFT only).

## Analytics honesty

- Internal `CampaignEvent` aggregates are real when recorded  
- `externalAffiliateTrackingConnected: false` — conversion/revenue from affiliate networks are **not** claimed as connected  
- UI states this clearly; no invented metrics
