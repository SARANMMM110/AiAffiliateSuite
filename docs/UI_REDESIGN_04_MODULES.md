# UI Redesign 04 — Modules

All modules redesigned onto the shared design system. Functionality and `data-testid`s preserved.

| Module | Routes | Chrome changes |
|--------|--------|----------------|
| Dashboard | `/app` | Command center hub, real module shortcuts, metrics |
| Pages | `/app/pages`, `/:pageId` | PageHeader, EmptyState, Instant Page card; builder toolbar tokenized |
| Voice | `/app/voice` | Brought onto paper/teal system; dark recorder inset only; personal vs mock badges |
| Videos | `/app/videos`, `/new`, `/:id` | Library filters/empty/loading; editor status colors → tokens |
| Bonuses | `/app/bonuses`, `/:id`, `/bundles/:id` | SectionTabs, MetricCard, EmptyState; editor polish |
| Thumbnails | `/app/thumbnails`, `/:id` | Library + canvas editor chrome |
| Email | `/app/email` | PageHeader + SectionTabs (replaces 11 primary buttons) |
| Write | `/app/write` | PageHeader, refined kind tiles |
| Campaigns | `/app/campaigns`, `/new`, `/:id` | Studio list + wizard + detail tabs |
| Credits | `/app/credits` | Metric cards + ledger table |
| Account | `/app/account` | Settings header + profile grid |
| Auth | login/register/forgot/reset | Copy + eyebrows refreshed |
| Admin | `/admin/*` | Shell/layout/overview aligned to tokens |

## Explicit non-goals observed

- No fabricated analytics
- No fake controls
- Mock/test voices remain visually distinct from personal profiles
- Email live delivery disclaimer retained
