# Phase 9.10.1 — Isolated Database Migration Drill

Date: 2026-11-11

## Objective

Apply all existing Prisma migrations via `migrate deploy` to a **new disposable** PostgreSQL database without touching `ai_affiliate_suite`.

## Files inspected

- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/**` (4 migrations)
- `migration_lock.toml` (postgresql)
- `apps/api/package.json` scripts

## Files changed

- `apps/api/scripts/phase910-app-query.mjs` (temporary drill helper; does not print URLs)

## Drill identity (credentials redacted)

| Item | Value |
|------|-------|
| Local protected DB | `ai_affiliate_suite` (untouched; user count remained 1) |
| Disposable migrate DB | `aas_phase910_mig_20261111174141` |
| Host / port | `127.0.0.1:5432` |
| User | `postgres` (password via env `PGPASSWORD`, never printed) |

### Incident during first attempt

PowerShell interpreted `$drill1?schema=public` as null-conditional, producing URL path `/=public` and accidentally creating database `=public`. Migrations briefly applied there. Corrected URL construction with string concatenation / `${}`; dropped `=public`; re-ran deploy against the named drill DB. Local DB never targeted.

## Commands / results

```text
CREATE DATABASE aas_phase910_mig_20261111174141   → OK (0 public tables)
prisma validate                                   → schema valid, exit 0
DATABASE_URL=<drill1> prisma migrate deploy       → 4 migrations applied, exit 0
prisma migrate status                             → up to date, exit 0
```

Migrations applied in order:

1. `20261109151501_phase1_foundation`
2. `20261109163844_phase2_pages_writes`
3. `20261109173749_phase3_voice_video`
4. `20261110184951_phase7_email_marketing`

## Verification

| Check | Result |
|-------|--------|
| Public base tables | **36** |
| `_prisma_migrations` rows | **4** |
| Foreign keys (`contype='f'`) | **45** |
| `BackgroundJob` unique/indexes | idempotency unique + status/user/resource indexes present |
| `User` PK / NOT NULL | verified |
| App Prisma query on drill1 | `APP_QUERY_USER_COUNT=1` (after synthetic insert) / `APP_RAW_OK=[{"ok":1}]` |

## Tests

N/A beyond Prisma CLI + SQL verification + app query script.

## Remaining limitations

- Drill used local Postgres permissions of the same server as the local app DB (isolated **database name** only).
- Cleanup of drill DBs documented in 9.10.2.

## Approval requirements

None for this local drill. Staging `migrate deploy` still requires approved staging DB credentials (not in chat).
