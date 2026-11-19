# Phase 9.11.1–9.11.2 — Admin UI Implementation

Date: 2026-11-11

## Objective

Add `/app/admin` UI consistent with existing AppShell design tokens.

## Files changed

| File | Role |
|------|------|
| `routes/admin-route.tsx` | Role guard |
| `pages/admin/admin-layout.tsx` | Admin tabs |
| `pages/admin/admin-overview-page.tsx` | Overview |
| `pages/admin/admin-users-page.tsx` | User list |
| `pages/admin/admin-user-detail-page.tsx` | Detail + credits |
| `pages/admin/admin-jobs-page.tsx` | Jobs |
| `services/admin.ts` | API client |
| `routes/router.tsx` | Nested admin routes |
| `layouts/app-shell.tsx` | ADMIN-only nav + mobile Admin button |

## IA / routes

- `/app/admin` — overview  
- `/app/admin/users` — list  
- `/app/admin/users/:userId` — detail + adjustment  
- `/app/admin/jobs` — jobs  

Admin nav appears only when `user.role === "ADMIN"`.

## Design

Reuses `Badge`, `Button`, `Card`, `Input`, `Alert`, `font-display`, ink/mist/accent tokens. No new design system or packages.

## Tests

Frontend route/users tests + Playwright phase9 (see test report).
