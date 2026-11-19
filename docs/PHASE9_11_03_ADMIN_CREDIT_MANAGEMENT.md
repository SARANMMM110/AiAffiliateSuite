# Phase 9.11.6 — Admin Credit Management

Date: 2026-11-11

## Objective

Ledger-backed credit adjustments with confirmation UX.

## API

`POST /api/admin/users/:userId/credits/adjust`  
Body: `{ amount: non-zero int, description: string(3..500) }`  
Creates `ADMIN_ADJUSTMENT` via `applyCreditTransaction` (never direct balance overwrite).

## UI

- Amount + reason inputs  
- Client validation (nonzero integer, reason length)  
- Confirmation card shows user, current balance, delta, expected balance, reason  
- Submit disabled while pending  
- Success only after API response; then refetch detail/ledger  

## Auditability

Transaction `metadata.adminUserId` stored on ledger row. Description + referenceId visible in admin ledger UI.

## Tests

API invalid amount 400; successful adjust updates balance; USER 403; Playwright adjustment + ledger text.
