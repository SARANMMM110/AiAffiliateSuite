# UI Redesign 01 — Existing UI Audit

**Date:** 2026-11-11  
**Scope:** `apps/web` (React 19, Vite 6, Tailwind 4, TypeScript)

## Tech stack

| Layer | Choice |
|-------|--------|
| React / React DOM | 19 |
| Vite | 6 |
| Tailwind | 4 (`@tailwindcss/vite`) |
| Router | react-router-dom 7 |
| Data | TanStack Query 5 |
| Forms | react-hook-form + zod |
| Icons | lucide-react |
| Fonts | DM Sans + Instrument Serif (Google Fonts) |
| Component kit | Bespoke `components/ui/*` (no shadcn/Radix) |

## Current tokens (`src/index.css`)

- **Fonts:** `--font-sans` DM Sans; `--font-display` Instrument Serif  
- **Colors:** ink `#14201b`, ink-soft `#2c3b34`, mist `#f3f1ea`, paper `#faf8f3`, line `#d9d3c5`, accent `#0f6b5c`, accent-strong `#0a5246`, accent-soft `#d8ebe5`, warn `#9a5b16`, danger `#9f2d2d`, ok `#1f6b3a`  
- **Theme:** light only  
- **Gaps:** no spacing/radius/elevation/focus/motion semantic scales; many ad-hoc radii (`24px`, `28px`, `2xl`, `3xl`)

## Route inventory (all live)

### Auth / public
`/login`, `/register`, `/forgot-password`, `/reset-password`, `/p/:publicId`, `/admin/login`

### App (`AppShell`)
`/app` Dashboard · `/app/pages` · `/app/pages/:pageId` · `/app/voice` · `/app/videos` · `/app/videos/new` · `/app/videos/:videoId` · `/app/bonuses` · `/app/bonuses/:bonusId` · `/app/bonuses/bundles/:bundleId` · `/app/thumbnails` · `/app/thumbnails/:thumbnailId` · `/app/email` · `/app/write` · `/app/campaigns` · `/app/campaigns/new` · `/app/campaigns/:campaignId` · `/app/credits` · `/app/account`

### Admin
`/admin`, `/admin/users`, `/admin/users/:userId`, `/admin/jobs`

## Shell findings

| Area | Current | Gap |
|------|---------|-----|
| Sidebar | Dark ink, rounded, desktop only | **No mobile nav** below `lg` |
| Header | Welcome + name + credits + logout | No page title / breadcrumbs |
| Workspace | Frosted main panel | Inconsistent page chrome |
| Admin | Separate top-tab shell | Slightly different background |

## Shared components

**UI:** Button, Card, Input, Textarea, Select, Alert, Badge  
**Studio:** Pagination, StatusBadge  
**Domain:** campaign/*, thumbnails/*, pages/page-renderer

**Missing primitives:** PageHeader, EmptyState, Skeleton, Tabs, Dialog/Confirm, Toast, Table, MetricCard, Drawer

## Pages needing redesign

| Priority | Surface | Issues |
|----------|---------|--------|
| P0 | AppShell | Mobile nav missing; header not contextual |
| P0 | Design tokens + primitives | Incomplete system |
| P1 | Dashboard | Still “foundation / placeholders” copy |
| P1 | Voice Studio | Dark slate/cyan/violet outlier vs brand |
| P1 | Email Studio | 11 equal tab buttons; dense admin feel |
| P1 | Studio libraries | Uneven empty/loading/filter patterns |
| P2 | Page / Video / Thumbnail editors | Dense; raw controls; weak small-screen drawers |
| P2 | Write, Credits, Account, Auth | Polish + consistency |
| P3 | Admin | Align tokens; lower priority |

## Inconsistencies

- Heading levels (`h1`/`h2`/`h3`) mixed under shell `h1`
- Gaps `gap-4` / `5` / `6` without scale
- Status colors: token `ok`/`danger` vs utility `emerald`/`rose`/`amber`
- Empty/loading: plain text vs centered CTA cards
- Raw `<select>` / `<textarea>` bypassing shared components
- `window.confirm` for destructive actions
- Auth/Dashboard still say “Phase 1 foundation”

## Accessibility

1. No mobile primary navigation (critical)  
2. Incomplete tab semantics on many segmented controls  
3. Button loading replaces children with “Please wait…”  
4. Inconsistent focus rings on raw controls  
5. No skip link  
6. Native `confirm()` dialogs  

## Responsive

- Sidebar hidden `<lg` without replacement (**blocker**)  
- Email tabs wrap into multi-row walls  
- Editors stack tall without drawer pattern  
- Header control density tight on phones  

## Preserve

- All routes and API contracts  
- `data-testid`s (shell, studios, editors, admin)  
- Auth, credits, AI/provider defaults, uploads  
- DM Sans + Instrument Serif + teal/warm paper identity  
- Working module workflows (do not mock)

## Redesign priority order

1. Tokens + shared layout primitives  
2. AppShell (desktop + mobile) + header  
3. Dashboard hub  
4. Studio list pattern (Pages, Videos, Bonuses, Thumbnails, Campaigns)  
5. Voice + Email realignment  
6. Editors (Pages, Video, Thumbnail, Bonus, Campaign)  
7. Write, Credits, Account, Auth  
8. Admin polish  
9. Responsive + a11y pass  
10. Regression tests  
