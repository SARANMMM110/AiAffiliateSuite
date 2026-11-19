# Phase 14.01 — Bonus Studio

## Routes (web)

| Path | Purpose |
|---|---|
| `/app/bonuses` | Library, stats, search/filters, bundles tab |
| `/app/bonuses/:bonusId` | Editor (CRUD, resources, campaigns, publish) |
| `/app/bonuses/bundles/:bundleId` | Bundle editor (order, displayed value) |

## API (`/api/bonuses`)

- List / stats / CRUD / duplicate / publish / unpublish / archive
- Resource replace-on-update
- Campaign attach/detach (no bonus duplication)
- Bundles under `/api/bonuses/bundles` with ordered items + `valueBreakdown`
- Public: `GET /api/public/bonuses/:slug` (published only)

## Behaviors

- Ownership enforced; cross-user access denied
- Public responses omit private resource URLs
- http(s) URL validation for external links
- Sidebar **Bonuses** is live (no Soon)
