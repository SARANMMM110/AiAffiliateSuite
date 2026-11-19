# Phase 9.4 — Database Deployment Report

Date: 2026-11-11

## Objective

Confirm Prisma migration readiness for controlled staging without touching production or resetting local data.

## Migrations (order)

1. `20261109151501_phase1_foundation`  
2. `20261109163844_phase2_pages_writes`  
3. `20261109173749_phase3_voice_video`  
4. `20261110184951_phase7_email_marketing`  

No Phase 9 schema migration added.

## Destructive SQL review

Inspected migration SQL under `apps/api/prisma/migrations/**/*.sql` for `DROP TABLE` / `DROP COLUMN` / `TRUNCATE` patterns used as destructive ops against existing staging data in forward migrations.

**Result:** Existing forward migrations are additive foundation/feature migrations for greenfield and sequential upgrades. Operators must still backup before `migrate deploy` on any database that already holds data.

## Staging workflow (approved pattern)

```bash
# On staging host / CI with staging DATABASE_URL only
pnpm --filter @aas/api prisma:generate
pnpm --filter @aas/api prisma:migrate:deploy
```

**Forbidden without explicit approval:** `prisma migrate reset`, dropping staging DB with user data, running against production.

## Backup / recovery (procedure — not executed against user DB)

1. `pg_dump` staging DB before migrate  
2. Verify dump file size / header  
3. `migrate deploy`  
4. Smoke: `/api/ready`, register test user  
5. On failure: restore dump to **new** database name; re-point URL after verification  

Restore was **NOT VERIFIED** in this phase (no disposable dump/restore executed).

## Files changed

None (documentation + inspection only).
