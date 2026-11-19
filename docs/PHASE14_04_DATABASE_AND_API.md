# Phase 14.04 — Database and API

## Migration

`apps/api/prisma/migrations/20261111220000_phase14_bonus_thumbnail_campaign`

## Models added / extended

| Model | Notes |
|---|---|
| `Bonus`, `BonusResource` | User-owned bonuses + resources |
| `BonusBundle`, `BonusBundleItem` | Ordered bundle membership |
| `Thumbnail`, `ThumbnailTemplate` | Design JSON + system templates |
| `Campaign` | Extended product/strategy fields |
| `CampaignAsset`, `CampaignEvent`, `CampaignActivity` | Links, analytics, history |
| M2M | `_BonusCampaigns`, `_ThumbnailCampaigns`, `_BundleCampaigns` |

Enums: `BonusStatus`, `BonusType`, `BonusDeliveryType`, `ThumbnailStatus`, `CampaignAssetKind`, `CampaignEventType`.

## API mounts

- `/api/bonuses`, `/api/public/bonuses`
- `/api/thumbnails`
- `/api/campaigns`

Shared Zod: `packages/shared/src/schemas/{bonuses,thumbnails,campaigns}.ts`

## AuthZ

All mutating and private reads check resource `userId` against the session user. Associations validate target ownership before attach.
