# Phase 9.10.2 — Database Backup and Restore Drill

Date: 2026-11-11

## Objective

Prove `pg_dump` / `pg_restore` round-trip on disposable databases only.

## Tooling verified

| Tool | Version |
|------|---------|
| `psql` | PostgreSQL 18.0 |
| `pg_dump` | 18.0 |
| `pg_restore` | 18.0 |

Password supplied via `PGPASSWORD` environment variable (not CLI argv).

## Source / targets

| Role | Database |
|------|----------|
| Backup source | `aas_phase910_mig_20261111174141` |
| First restore target | `aas_phase910_rst_20261111174141` (schema-only evidence) |
| Final restore target | `aas_phase910_rst2_<timestamp>` (schema + synthetic user) |
| Forbidden | `ai_affiliate_suite` |

## Backup

- Format: custom (`-Fc`)
- Path: `%TEMP%\aas_phase910_drill\backup_final.dump` (and earlier `backup_*.dump`)
- Size: **108992** bytes (nonzero)
- `pg_restore --list`: **283** TOC lines; archive header shows source dbname `aas_phase910_mig_20261111174141`, dump version 1.16, gzip

## Restore

```text
pg_restore -d <rst2> --no-owner --no-acl backup_final.dump  → exit 0
```

| Check on restored DB | Result |
|----------------------|--------|
| Tables | 36 |
| `_prisma_migrations` | 4 |
| Foreign keys | 45 |
| Synthetic user email match | **1** (`phase910_syn_fe43a10a@example.com`) |
| Source drill1 same email | **1** |
| Local `ai_affiliate_suite` users | **1** (unchanged) |

## Cleanup

After documentation, disposable DBs matching `aas_phase910_*` and temp dump directory are dropped/removed only after exact name verification (see closeout). Accidental `=public` dropped earlier.

## Remaining limitations

- Did not exercise point-in-time recovery or continuous WAL archiving.
- Backup files lived only under OS temp for the drill.

## Approval requirements

Staging backup retention / off-host storage vendor choice remains operator decision.
