# UI Redesign 05 — Responsive QA

## Viewports checked

| Size | Method | Result |
|------|--------|--------|
| 1440×900 | Browser CDP + screenshot | Desktop sidebar visible; Email Studio tabs + metrics OK |
| ~1280 Desktop Chrome | Playwright default | E2E suites pass with sidebar nav |
| 390×844 | Browser CDP mobile | Hamburger nav; Pages library usable; credits + New page accessible |
| Intermediate tablet | Visual review via shell CSS | Sidebar collapses below `lg`; drawer available |

## Behaviors verified

- Mobile drawer: open/close, Escape, backdrop, route change closes
- Header remains usable with credits + sign out
- Email SectionTabs horizontally scroll on narrow widths
- Studio lists stack filters and action rows
- Editors remain functional when columns stack (page/video/thumbnail)

## Gaps remaining

- Editor side panels are stacked rather than true drawers on phone — usable but tall
- Some dense toolbars still wrap into multiple rows on tablet
- Admin tables rely on horizontal scroll (acceptable)

## Evidence

Screenshots captured during QA session:

- `qa-dashboard-1440.png` (narrow/mobile shell shown before viewport override)
- `qa-email-1440.png` — dark green sidebar + Email Studio tabs
- `qa-pages-mobile-390.png` — mobile Pages library
