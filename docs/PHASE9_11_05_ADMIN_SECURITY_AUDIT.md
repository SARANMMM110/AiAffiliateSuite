# Phase 9.11.8–9.11.9 — Admin Security Audit

Date: 2026-11-11

## Frontend

| Control | Status |
|---------|--------|
| `AdminRoute` blocks USER with permission-denied UI | **PASS** |
| Sidebar Admin link only for ADMIN | **PASS** |
| Mobile Admin button only for ADMIN | **PASS** |
| Loading gate before role decision | **PASS** |

Frontend checks are **not** security enforcement.

## Backend

| Control | Evidence |
|---------|----------|
| Unauthenticated → 401 | admin.test |
| USER → 403 on list/jobs/adjust | admin.test + Playwright |
| ADMIN access | admin.test + Playwright |
| Invalid UUID → 400 | admin.test |
| No passwordHash in responses | admin.test |
| No job payload in list | admin.test |
| Credit adjust via ledger only | service + tests |

## Admin provisioning

- No public self-promotion.  
- Local/staging: `node apps/api/scripts/set-user-role.mjs <email> ADMIN` with `DATABASE_URL` / `.env` (never over HTTP).  
- No credentials in source or docs.

## Audit logging

Minimal: `ADMIN_ADJUSTMENT` ledger entries with `metadata.adminUserId`. No separate audit subsystem.
