# Phase 9.10.4 — Worker Safety Audit

Date: 2026-11-11

## Objective

Determine the real job locking model, verify multi-claimer safety, and fix confirmed defects with regression tests.

## Files inspected

- `apps/api/src/services/jobs/job.service.ts`
- `apps/api/src/services/jobs/worker.ts`
- `apps/api/src/worker.ts`
- Prisma `BackgroundJob` model (`lockedAt`, `lockedBy`, `idempotencyKey`, statuses)

## Pre-fix locking model

| Mechanism | Present? |
|-----------|----------|
| Atomic conditional update on claim | YES (`updateMany` where status=QUEUED) |
| `FOR UPDATE SKIP LOCKED` | **NO** (before fix) |
| Advisory locks | NO |
| Lease / TTL reclaim of RUNNING | **NO** (before fix) |
| Idempotency keys | YES (enqueue) |
| In-memory only locking | NO (DB fields used) |

Defects confirmed:

1. Claim selected one candidate then updated — losers returned `null` even when other QUEUED jobs existed; no `SKIP LOCKED`.
2. Eligibility used hardcoded `attemptCount < 3` instead of `maxAttempts`.
3. Worker crash left jobs **RUNNING forever** (no lock TTL reclaim).

## Fixes implemented

1. `claimNextJob` rewritten to single SQL `UPDATE … WHERE id=(SELECT … FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING`.
2. Compare `attemptCount < maxAttempts` in SQL.
3. Added `reclaimStaleRunningJobs` + env `JOB_LOCK_TTL_MS` (default 900000).
4. Worker tick periodically reclaims stale locks (does **not** change retry/maxAttempts semantics).

## Multi-worker verification

Automated test (same DB, concurrent `claimNextJob` calls):

| Test | Result |
|------|--------|
| Concurrent claimers → exactly one claim of target job | **PASS** |
| Stale RUNNING reclaim → re-claim by another worker id | **PASS** |

File: `apps/api/src/services/jobs/job-claim.safety.test.ts` (**2 passed**).

Separate OS processes against disposable DB: **NOT VERIFIED** (in-process concurrent claimers exercised the same SQL locking path).

## Status after fix

| Concern | Status |
|---------|--------|
| Single-worker behavior | **PASS** (existing suites + claim tests) |
| Multi-worker duplicate claim protection | **PASS** (automated) |
| Lock expiry / crash recovery | **PASS** (reclaim test) |
| Retry behavior | Unchanged for EMAIL_SEND retryable failures |
| Graceful shutdown | Prior SIGTERM stop of poller retained |

## Remaining limitations

- Long jobs exceeding `JOB_LOCK_TTL_MS` could be reclaimed while still working — operators should set TTL above worst-case job duration.
- No job heartbeat extension yet.

## Approval requirements

Tune `JOB_LOCK_TTL_MS` per staging workload; optional heartbeat design for Phase 10+.
