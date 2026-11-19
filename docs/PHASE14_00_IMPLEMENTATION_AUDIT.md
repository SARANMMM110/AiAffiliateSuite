# Phase 14.00 — Implementation Audit

**Date:** 2026-11-11

## Existing functionality

| Area | State |
|---|---|
| Sidebar Bonuses / Thumbnails / Campaigns | Placeholder pages + `planned: true` / Soon badge |
| Prisma `Campaign` | Minimal: name, status, optional projectId |
| Prisma `EmailCampaign` | Full email marketing campaigns (separate) |
| Page builder `bonus` block | Copy-only landing block — not Bonus Studio |
| Image AI providers | OpenAI / fal / test via registry |
| Uploads / GeneratedAsset | Ownership + storage abstraction |
| Credits ledger | Existing debit/refund patterns |

## Missing

- Bonus / BonusResource / BonusBundle models and APIs  
- Thumbnail design document + templates + export APIs  
- Expanded affiliate Campaign Studio (product, assets, strategy, events)  
- Real UI for all three modules  

## Reusable

- Auth middleware, CSRF, Zod shared schemas, pagination  
- Credit service, storage, image registry  
- AppShell / editorial design tokens  
- Module pattern from projects/videos/pages  

## Plan

1. Extend Prisma: Bonus*, Thumbnail*, Campaign fields + CampaignAsset/Event/Activity  
2. Shared Zod + API modules  
3. Web studios + remove Soon  
4. Tests + Playwright  
5. Docs  

## Note

`EmailCampaign` remains the email module. Campaign Studio uses/extends the existing `Campaign` model for affiliate campaign planning — not a duplicate of email send workflows.
