# Phase 14.06 — Security Report

## Controls

- Session auth + CSRF on mutating routes
- Ownership checks on every bonus/bundle/thumbnail/campaign id
- Cross-user association rejected
- Public bonus by slug only when `PUBLISHED`; private file/external URLs omitted from public payload
- URL scheme allowlist (http/https) for affiliate and external bonus URLs
- Upload mime/size limits; thumbnail export validates real PNG/JPEG headers and exact dimensions
- Unsafe `javascript:` image sources rejected in thumbnail designs
- AI calls only from API; automated tests force `AI_DEFAULT_*_PROVIDER=test`

## IDOR coverage

API tests cover second-user access to bonuses, thumbnails, and campaigns (expect 403/404).
