# Phase 9.11.4–9.11.5 — Admin User Management

Date: 2026-11-11

## Objective

Wire user list, search, pagination, and detail to live admin APIs.

## API integration

- `GET /api/admin/users?page&pageSize&q`
- `GET /api/admin/users/:userId`

URL search params preserve `page` and `q` on the users page.

## Displayed fields

Email, name, role, active flag, credit balance, createdAt, resource counts, recent ledger. No password hashes.

## Tests

- API: list/search/pagination/sensitive exclusion  
- Web: users page load/search/empty  
- Playwright: search target user → open detail  

## Remaining limitations

No disable/delete controls (intentionally omitted).
