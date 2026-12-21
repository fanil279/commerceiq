# Architecture overview

CommerceIQ is a pnpm monorepo with independently deployable applications.

## Applications

- `apps/web`: Next.js App Router frontend. It renders the user interface and calls the backend through REST.
- `apps/api`: NestJS REST API. It owns configuration, validation, database access and later analytical queries.
- `packages/shared`: Shared TypeScript constants, types and Zod schemas.

## Data stores and files

- PostgreSQL is the system of record.
- Prisma manages schema, migrations and type-safe access from the API.
- Original Olist CSV files belong in `data/raw/olist/`.
- Derived files belong in `data/processed/`.

## Boundaries

- The frontend must never connect to PostgreSQL.
- The API is the only application that uses Prisma and `DATABASE_URL`.
- Shared package code must remain free of framework-specific runtime dependencies.

## Design documents

- `docs/architecture/system-architecture.md`
- `docs/architecture/business-process.md`
- `docs/architecture/use-cases.md`
- Diagram sources in `docs/architecture/diagrams/`

## Current stage

The technical foundation, dataset audit and system design are documented. Business modules, the production schema, ingestion and dashboards will be implemented from this design.
