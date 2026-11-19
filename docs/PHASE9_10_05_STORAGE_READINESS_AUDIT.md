# Phase 9.10.5 — Storage Readiness Audit

Date: 2026-11-11

## Objective

Verify local asset persistence behavior and document S3 / multi-instance implications without provisioning cloud storage.

## Files inspected

- `apps/api/src/services/storage/types.ts`
- `local.provider.ts`, `s3.provider.ts`, `index.ts`
- Upload / signed media routes and prior tests
- Env: `STORAGE_PROVIDER`, `STORAGE_LOCAL_ROOT`, S3_* 

## Findings

| Question | Answer |
|----------|--------|
| Upload / generated asset bytes | Local filesystem under `STORAGE_LOCAL_ROOT` (default `./.local-storage`) when `STORAGE_PROVIDER=local` |
| Metadata | PostgreSQL `GeneratedAsset` (and related) stores keys / mime / size |
| Paths | Relative **storage keys** resolved under root; absolute/`..` rejected |
| Survive API restart | **YES** for local disk (provider re-instantiation test) |
| Separate worker access | **YES** if worker process shares the same filesystem root |
| Multi API instance | Requires **shared volume** or object storage; local disk per container is unsafe |
| DB delete orphans | Possible — file delete is explicit; cascade policies vary by module |
| S3 adapter | **Stub only** — `putObject`/`getObject`/etc throw “not implemented in Phase 1” after config check |

## Local persistence test

`apps/api/src/services/storage/local.provider.test.ts`:

- put / get / exists / delete
- path traversal rejected
- new provider instance (restart simulation) reads same bytes  
**PASS** (1 test)

Prior suite: `signed-media.test.ts`, uploads tests remain part of API regression.

## Deployment implications (vendor-neutral)

| Topology | Storage requirement |
|----------|---------------------|
| Single host API+worker | Local disk OK if path persistent |
| Split API / worker processes on one host | Shared local root path |
| Multiple hosts / containers | **Shared persistent volume** or implement real S3-compatible provider |
| Staging recommendation | Prefer object storage once adapter implemented; until then single shared filesystem |

## Classification

| Area | Status |
|------|--------|
| Local persistence | **PASS** |
| Upload/download/ownership (existing) | **PASS** (prior + local test) |
| Worker shared root (same host) | **PASS** (architectural) |
| Restart behavior | **PASS** (unit) |
| S3 implementation | **NOT VERIFIED** / stub **MISSING** real I/O |
| Multi-instance cloud readiness | **NOT VERIFIED** |

## Files changed

- Added `local.provider.test.ts` only (no product behavior change)

## Approval requirements

Whether staging uses local disk, shared volume, or funded S3-compatible bucket + completing the S3 provider implementation.
