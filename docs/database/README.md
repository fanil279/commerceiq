# Database

PostgreSQL is the primary relational database. Local development uses Docker Compose.

## Current status

The production schema has been implemented from the approved ERD and loaded from the Olist CSV files.

- Design: `docs/database/erd.md`
- Prisma schema notes: `docs/database/prisma-schema.md`
- Import pipeline: `docs/database/import-pipeline.md`
- Import verification: `docs/database/import-verification.md`
- KPI design: `docs/database/kpi-analytical-design.md`
- Analytical SQL: `docs/database/analytics-sql.md`

Audit outputs remain available:

- `docs/database/dataset-audit.md`
- `docs/database/data-dictionary.md`
- `docs/database/relationship-analysis.md`
- `docs/database/kpi-definitions.md`
- `docs/database/profiling-summary.json`

The temporary `olist_audit` schema used during profiling is not the production model.

## Local connection

1. Copy `.env.example` to `.env`.
2. Copy `apps/api/.env.example` to `apps/api/.env`.
3. Start PostgreSQL with `pnpm db:up`.
4. Apply migrations with `pnpm --filter @commerceiq/api exec prisma migrate deploy`.
5. Generate the Prisma client with `pnpm prisma:generate`.
6. Start the API and import with `POST /imports/local`.

The Compose service publishes PostgreSQL on host port `5433` by default. This avoids colliding with a local PostgreSQL installation that already uses `5432`.

Keep the original files in `data/raw/olist/` unchanged. Re-run the audit with `pnpm profile:olist` if the source files need to be re-profiled.
