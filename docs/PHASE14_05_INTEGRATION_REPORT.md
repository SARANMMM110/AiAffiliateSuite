# Phase 14.05 — Integration Report

| From | To | Mechanism |
|---|---|---|
| Bonus ↔ Campaign | Attach without duplicating bonus | M2M + CampaignAsset `BONUS` |
| Bundle ↔ Campaign | Same | M2M + `BONUS_BUNDLE` |
| Thumbnail ↔ Campaign | Same | M2M + `THUMBNAIL` |
| Campaign → Pages / Videos / Email / Write / Media | Asset picker | `CampaignAsset` kinds |
| Thumbnail AI | Image/text registry | `getAIRegistry()` + credits |
| Thumbnail / Bonus covers | Uploads | `/api/uploads` + GeneratedAsset |
| Credits page | Balance refresh after AI | Existing credits queries |

Bidirectional navigation in UI: campaign asset links open original module routes; bonus/thumbnail editors show associated campaigns.
