# Phase 9.11.7 — Admin Job Monitoring

Date: 2026-11-11

## Objective

Read-only job monitoring from `GET /api/admin/jobs`.

## UI

- Status filter buttons (All / QUEUED / RUNNING / SUCCEEDED / FAILED / CANCELLED)  
- Paginated table: type, id, userId, status, progress, attempts, timestamps, error summary  
- Refresh control  
- No cancel/retry/delete actions (backend does not expose them)

## Security

Job `payload` is not selected/returned by the admin service.

## Tests

API job list; Playwright jobs tab visible.
