# UI Redesign 03 — Application Shell

## Sidebar

- Dark `sidebar` rail (`#0f1a15`) with Instrument Serif wordmark
- Label: “Creative workspace”
- All live modules linked (no “Soon” badges)
- Active state: warm paper pill on dark rail
- Account strip with email + role
- Desktop sticky rail; mobile drawer with Escape + backdrop dismiss

## Header

- Contextual page title via `titleForPath` (`lib/nav.ts`)
- Credits balance link → `/app/credits`
- Sign out (desktop header; mobile drawer also offers sign out)
- Hamburger opens navigation below `lg`

## Workspace

- Frosted `surface-panel` main region
- Consistent page rhythm via `PageHeader`, cards, tabs
- Max width ~1440px

## Auth shell

- Marketing column refreshed (no Phase 1 scaffold copy)
- Same DM Sans / Instrument Serif pairing

## Testids preserved

`app-sidebar-nav`, `nav-admin`, `nav-admin-mobile`
