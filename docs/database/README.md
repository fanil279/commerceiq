# Database

PostgreSQL is the primary relational database. Local development uses Docker Compose.

## Current status

Prisma is configured, but the schema contains no business models. The Olist files have been profiled. The audit outputs are:

- `docs/database/dataset-audit.md`
- `docs/database/data-dictionary.md`
- `docs/database/relationship-analysis.md`
- `docs/database/kpi-definitions.md`
- `docs/database/profiling-summary.json`

The production design is:

- `docs/database/erd.md`
- `docs/database/kpi-analytical-design.md`
- Diagram sources in `docs/database/diagrams/`

The temporary `olist_audit` schema used during profiling is not the production model. Prisma business models will be added from the ERD during implementation.

## Local connection

1. Copy `.env.example` to `.env`.
2. Copy `apps/api/.env.example` to `apps/api/.env`.
3. Start PostgreSQL with `pnpm db:up`.
4. Generate the Prisma client with `pnpm prisma:generate`.

The Compose service publishes PostgreSQL on host port `5433` by default. This avoids colliding with a local PostgreSQL installation that already uses `5432`.

Do not create the production schema until the audit findings have been reviewed. Re-run the audit with `pnpm profile:olist`.
