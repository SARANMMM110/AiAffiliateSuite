# Phase 9.11.0 — Admin API Discovery

Date: 2026-11-11

## Objective

Document the exact admin API contract before building the UI.

## Files inspected

- `apps/api/src/modules/admin/admin.routes.ts`
- `apps/api/src/modules/admin/admin.service.ts`
- `apps/api/src/middleware/auth.ts` (`requireAuth`, `requireRole`)
- `packages/shared` `PaginationQuerySchema`, `ApiResponse`, `Paginated`
- Web auth context, `apiRequest`, router, `AppShell`

## Endpoints

All routes mounted at `/api/admin` with **requireAuth + requireRole("ADMIN")**.

| Method | Route | Auth | Query / body | Response `data` |
|--------|-------|------|--------------|-----------------|
| GET | `/users` | ADMIN | `page`, `pageSize`, optional `q` | `{ items, page, pageSize, total, totalPages }` |
| GET | `/users/:userId` | ADMIN | UUID param | `{ user, recentLedger }` |
| POST | `/users/:userId/credits/adjust` | ADMIN + CSRF | `{ amount: non-zero int, description: 3–500 chars }` | `{ balance, transaction }` |
| GET | `/jobs` | ADMIN | `page`, `pageSize`, optional `status` | `{ items, page, pageSize, total, totalPages }` |

### Errors

| Condition | Status |
|-----------|--------|
| Unauthenticated | **401** |
| Authenticated USER | **403** |
| Invalid UUID / Zod body | **400** |
| Unknown user | **404** |

### Sensitive fields

List/detail **exclude** `passwordHash` and session secrets. Job list **excludes** `payload`. Credit adjust response does not echo metadata; ledger rows may include `metadata.adminUserId` for auditability.

## Narrow backend adjustments (9.11)

- Pagination fields moved into `data` (not only `meta`) for frontend `apiRequest`.
- ISO string serialization for dates on list/detail/jobs.
- Ops script `apps/api/scripts/set-user-role.mjs` for local/staging role promotion (not HTTP).

## Files changed

- `admin.routes.ts`, `admin.service.ts`, `scripts/set-user-role.mjs`
