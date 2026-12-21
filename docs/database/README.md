# Database

PostgreSQL is the primary relational database. Local development uses Docker Compose.

## Current status

Prisma is configured, but the schema contains no business models. The final tables and relationships will be designed only after the Olist CSV files have been profiled.

## Local connection

1. Copy `.env.example` to `.env`.
2. Copy `apps/api/.env.example` to `apps/api/.env`.
3. Start PostgreSQL with `pnpm db:up`.
4. Generate the Prisma client with `pnpm prisma:generate`.

The Compose service publishes PostgreSQL on host port `5433` by default. This avoids colliding with a local PostgreSQL installation that already uses `5432`.

Do not create speculative tables, seed data or KPI queries at this stage.
