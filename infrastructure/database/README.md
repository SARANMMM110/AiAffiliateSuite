# Database

Local development uses PostgreSQL 18.

```bash
createdb ai_affiliate_suite
# or
psql -c "CREATE DATABASE ai_affiliate_suite;"
```

From repo root:

```bash
pnpm db:migrate
pnpm db:generate
```

Connection string is `DATABASE_URL` in `apps/api/.env`.
