# CommerceIQ

CommerceIQ is a web-based operational intelligence and decision-support system developed for the BSc (Hons) Business Information Systems Project at Westminster International University in Tashkent.

**Official title:** Design and Development of a Web-Based E-commerce Operations Intelligence and Decision-Support System Using Public Transaction Data

**Module:** 6BUIS007C — Business Information Systems Project  
**Supervisor:** Jakhongir Karimov  
**Primary dataset:** Brazilian E-Commerce Public Dataset by Olist

The application is intended for e-commerce operations managers and marketplace sellers. It is an analytical information system, not an e-commerce transaction platform, and it is not an implementation for an external client.

## Current stage

This repository contains the implemented CommerceIQ prototype:

- Next.js frontend
- NestJS REST API
- PostgreSQL via Docker Compose
- Prisma schema and migrations for the Olist operational model
- Shared TypeScript package
- Dataset directories and project documentation
- Requirements, architecture, process, use-case and ERD design
- Server-side CSV import with validation and summaries
- Dashboard, order, delivery, seller, category, review, report and exception views

Configurable import mapping and CSV export remain Could items and are not implemented. Authentication remains outside the agreed prototype scope.

## Architecture

```text
apps/web  ->  REST  ->  apps/api  ->  Prisma  ->  PostgreSQL
                 \                     /
                  -> packages/shared <-
```

The frontend must never access PostgreSQL directly.

## Requirements

- Node.js 26.15.1 or later on the Node.js 26 LTS line
- pnpm 10.15.0
- Docker Desktop with Docker Compose

The package manager version is pinned in the root `package.json` as `pnpm@10.15.0`.

## Setup

```bash
pnpm install
copy .env.example .env
copy apps\api\.env.example apps\api\.env
copy apps\web\.env.example apps\web\.env.local
pnpm db:up
pnpm prisma:generate
pnpm --filter @commerceiq/api exec prisma migrate deploy
```

On Unix shells, use `cp` instead of `copy`.

Replace the placeholder password in the copied environment files before sharing or deploying the project. Do not commit `.env` files.

## Environment variables

### Root / Docker Compose

| Variable            | Purpose                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------- |
| `POSTGRES_USER`     | Local PostgreSQL username                                                                   |
| `POSTGRES_PASSWORD` | Local PostgreSQL password                                                                   |
| `POSTGRES_DB`       | Local PostgreSQL database name                                                              |
| `POSTGRES_PORT`     | Host port mapped to PostgreSQL. Default `5433` avoids a local PostgreSQL install on `5432`. |

### API (`apps/api/.env`)

| Variable          | Purpose                                                 |
| ----------------- | ------------------------------------------------------- |
| `DATABASE_URL`    | Prisma and NestJS PostgreSQL connection string          |
| `API_PORT`        | NestJS listen port                                      |
| `API_HOST`        | NestJS listen host                                      |
| `CORS_ORIGIN`     | Allowed frontend origin                                 |
| `NODE_ENV`        | Runtime environment                                     |
| `OLIST_DATA_DIR`  | Local Olist CSV directory used by `POST /imports/local` |
| `IMPORT_WORK_DIR` | Working directory for uploaded import files             |

### Web (`apps/web/.env.local`)

| Variable              | Purpose                                 |
| --------------------- | --------------------------------------- |
| `NEXT_PUBLIC_API_URL` | Browser-safe base URL of the NestJS API |

Database credentials must stay in the API environment. They must not be added to Next.js client variables.

## Development commands

Run these from the repository root:

| Command                                                    | Purpose                                                         |
| ---------------------------------------------------------- | --------------------------------------------------------------- |
| `pnpm install`                                             | Install workspace dependencies                                  |
| `pnpm dev`                                                 | Build the shared package and run web, API and shared watch mode |
| `pnpm dev:web`                                             | Run the Next.js frontend                                        |
| `pnpm dev:api`                                             | Run the NestJS API                                              |
| `pnpm build`                                               | Build shared, API and web                                       |
| `pnpm build:web`                                           | Build the frontend only                                         |
| `pnpm build:api`                                           | Build the API only                                              |
| `pnpm lint`                                                | Lint all workspaces                                             |
| `pnpm typecheck`                                           | Type-check all workspaces                                       |
| `pnpm test`                                                | Run backend Jest tests                                          |
| `pnpm test:e2e`                                            | Run backend Jest end-to-end tests                               |
| `pnpm test:e2e:web`                                        | Run Playwright tests                                            |
| `pnpm format`                                              | Format the repository with Prettier                             |
| `pnpm format:check`                                        | Check Prettier formatting                                       |
| `pnpm db:up`                                               | Start PostgreSQL                                                |
| `pnpm db:down`                                             | Stop PostgreSQL                                                 |
| `pnpm prisma:generate`                                     | Generate the Prisma client                                      |
| `pnpm prisma:migrate`                                      | Create and apply Prisma migrations                              |
| `pnpm --filter @commerceiq/api exec prisma migrate deploy` | Apply existing Prisma migrations                                |
| `pnpm prisma:studio`                                       | Open Prisma Studio                                              |

## Local URLs

- Frontend: [http://localhost:3000](http://localhost:3000)
- API: [http://localhost:3001](http://localhost:3001)
- API documentation: [http://localhost:3001/docs](http://localhost:3001/docs)

Swagger documents the import and analytical REST endpoints.

## Dataset

Extract the original Olist CSV files into `data/raw/olist/`. Keep those files unchanged and out of Git. See `data/raw/olist/README.md`.

After the API is running, import those files from the `/import` page or with `POST /imports/local`. Details are in `docs/database/import-pipeline.md`.

## Independent deployment

- Frontend: `pnpm build:web` then `pnpm start:web`
- Backend: `pnpm build:api` then `pnpm start:api`

Each application has its own `package.json` and can be built without building the other application, after the shared package has been compiled.
