# System architecture

## 1. Purpose

This document describes the CommerceIQ architecture implemented in the repository. It matches the current application and the agreed analytical scope.

CommerceIQ is a web-based operations intelligence and decision-support prototype. It is not a transaction platform and not an implementation for an external client.

## 2. Selected technology

| Layer            | Technology                        | Repository location                                                                 |
| ---------------- | --------------------------------- | ----------------------------------------------------------------------------------- |
| Frontend         | Next.js App Router and TypeScript | `apps/web`                                                                          |
| Backend          | NestJS and TypeScript REST API    | `apps/api`                                                                          |
| Database         | PostgreSQL 17 and Prisma 7        | Docker Compose service `postgres`; `apps/api/prisma`                                |
| Shared contracts | TypeScript types and Zod schemas  | `packages/shared`                                                                   |
| Data processing  | csv-parse, TypeScript and SQL     | `apps/api` for production import; `scripts/data/profile` remains the audit profiler |

The PID allowed the final stack to be confirmed during design. The repository implements this stack for import, storage, dashboard and analysis. Python is not part of the selected processing path. Independent KPI verification uses SQL.

Local ports:

- Frontend: `http://localhost:3000`
- API: `http://localhost:3001`
- API documentation: `http://localhost:3001/docs`
- PostgreSQL host port: `5433`

## 3. Architecture diagram

Diagram source: `docs/architecture/diagrams/system-architecture.mmd`

```mermaid
flowchart LR
    user[Operations manager or marketplace seller]
    browser[Browser]
    web[apps/web Next.js App Router]
    shared[packages/shared types and Zod schemas]
    api[apps/api NestJS REST API]
    prisma[Prisma ORM]
    db[(PostgreSQL)]
    raw[data/raw/olist CSV files]
    processed[data/processed derived files]

    user --> browser
    browser --> web
    web -->|REST JSON and multipart upload| api
    web --> shared
    api --> shared
    api --> prisma
    prisma --> db
    api -->|read only| raw
    api -->|optional derived output| processed
    api -->|import summary and KPI JSON| web
```

## 4. Layer responsibilities

### 4.1 Frontend — `apps/web`

The Next.js application renders the analytical workspace.

Responsibilities:

- Import screens, dashboard, analysis views, filters and reports
- Client-side form checks for file selection and date ranges
- REST calls through `NEXT_PUBLIC_API_URL`
- Presentation of KPI labels, exclusion counts, empty states and import errors

The analytical screens call the NestJS REST API through `NEXT_PUBLIC_API_URL`. TanStack Query owns caching, loading, error and empty states. KPI calculations remain on the backend.

The frontend never opens a PostgreSQL connection and never reads `DATABASE_URL`.

### 4.2 Backend — `apps/api`

The NestJS application is the only application that owns business rules and data access.

Responsibilities:

- Multipart CSV upload and optional local-directory import
- File, row, key and relationship validation
- Transformation and transactional load
- Import summaries and error reports
- KPI queries and filter handling
- Environment validation, CORS and Swagger documentation

Implemented modules:

| Module            | Responsibility                                                                 |
| ----------------- | ------------------------------------------------------------------------------ |
| `ConfigModule`    | Environment validation and configuration                                       |
| `DatabaseModule`  | Prisma connection                                                              |
| `ImportsModule`   | Upload, local import, parse, validate, load and summarise                      |
| `AnalyticsModule` | Filters, dashboard, orders, delivery, sellers, categories, reviews, reports and exceptions |

`AppModule` loads configuration, `DatabaseModule`, `ImportsModule` and `AnalyticsModule`. Dashboard, order, delivery, seller, category, review, report and exception queries are served by `AnalyticsModule` rather than by separate NestJS modules.

### 4.3 Shared package — `packages/shared`

The shared package holds contracts used by both applications.

Responsibilities:

- Application constants
- Request and response types
- Zod schemas for import metadata, filters and KPI payloads

The package remains free of Next.js, NestJS and Prisma runtime dependencies.

### 4.4 Database — PostgreSQL and Prisma

PostgreSQL is the system of record for the active analytical dataset.

Prisma, used only from `apps/api`, owns:

- Schema definition
- Migrations
- Type-safe access for inserts and most reads

SQL is used for set-based KPI aggregations where the grain rules are clearer in SQL than in nested application loops. Those queries still run inside the API.

The temporary `olist_audit` schema is an audit artefact. It is not the production model.

### 4.5 Data processing

Production import uses:

1. csv-parse for streaming reads
2. TypeScript validation against shared schemas and audit rules
3. SQL or Prisma writes inside a database transaction
4. SQL aggregations for KPIs

The existing `pnpm profile:olist` scripts remain a read-only audit tool. They do not become the application import pipeline.

## 5. API communication

The frontend communicates with the backend over REST.

| Endpoint                  | Method | Purpose                                            |
| ------------------------- | ------ | -------------------------------------------------- |
| `/imports`                | `POST` | Upload CSV files and start an import               |
| `/imports/local`          | `POST` | Start a local-directory import                     |
| `/imports/latest`         | `GET`  | Return the latest import summary                   |
| `/imports/:id`            | `GET`  | Return one import summary and issue sample         |
| `/imports/:id/issues`     | `GET`  | Return paginated stored errors and warning samples |
| `/filters`                | `GET`  | Return analytical filter options                   |
| `/dashboard`              | `GET`  | Return dashboard KPIs for the active filters       |
| `/dashboard/overview`     | `GET`  | Return dashboard overview KPIs                     |
| `/dashboard/order-trends` | `GET`  | Return monthly order activity                      |
| `/orders`                 | `GET`  | Return order analysis                              |
| `/analytics/orders`       | `GET`  | Alias for order analysis                           |
| `/delivery`               | `GET`  | Return delivery analysis                           |
| `/analytics/delivery`     | `GET`  | Alias for delivery analysis                        |
| `/sellers`                | `GET`  | Return seller comparison                           |
| `/analytics/sellers`      | `GET`  | Alias for seller comparison                        |
| `/categories`             | `GET`  | Return category analysis                           |
| `/analytics/products`     | `GET`  | Return product and category analysis               |
| `/reviews`                | `GET`  | Return review analysis                             |
| `/exceptions`             | `GET`  | Return data-quality exception counts               |
| `/exceptions/records`     | `GET`  | Return paginated data-quality exception records    |
| `/reports/:reportKey`     | `GET`  | Return a named decision-support report             |

Analytical `GET` requests accept query parameters for purchase-date range, status, customer state, seller identifier, seller state and category, according to the view.

Successful analytical responses return JSON. Failed requests return a structured error with a readable message.

The browser helper in `apps/web/src/lib/api.ts` prefixes `NEXT_PUBLIC_API_URL` and supports query strings and multipart upload.

## 6. Data flow

1. The user selects CSV files in the frontend, or starts a local import.
2. The frontend sends uploaded files to `POST /imports`, or starts a local import with `POST /imports/local`.
3. The API parses and validates the files.
4. If blocking errors exist, the API stores the failed import summary and leaves the active dataset unchanged.
5. If validation succeeds, the API transforms rows and loads PostgreSQL in foreign-key order.
6. After commit, dashboard and report requests ask the API for KPIs.
7. The API runs grain-safe SQL against PostgreSQL and returns JSON.
8. The frontend displays the results and exclusion counts.

Raw files in `data/raw/olist/` remain read-only. Derived files, if produced, belong in `data/processed/`.

## 7. Database access

| Rule              | Design                                                      |
| ----------------- | ----------------------------------------------------------- |
| Connection owner  | `PrismaService` in `apps/api`                               |
| Connection string | `DATABASE_URL` in the API environment                       |
| Schema changes    | Prisma migrations                                           |
| Import writes     | Transaction covering the analytical tables for one batch    |
| KPI reads         | Parameterised SQL or Prisma queries at the documented grain |
| Frontend access   | None                                                        |

Import replacement writes a new batch, then marks it active only after a successful commit. A failed batch cannot become active.

## 8. Validation boundaries

| Boundary               | What is checked                                             | Failure behaviour                                           |
| ---------------------- | ----------------------------------------------------------- | ----------------------------------------------------------- |
| Browser                | File selection, required date order, empty seller selection | Inline message; request is not sent when the check is local |
| Shared Zod schemas     | Query parameters and response shapes                        | API rejects invalid requests with 400                       |
| API import validation  | Headers, types, keys, required relationships                | Import fails; previous dataset remains active               |
| PostgreSQL constraints | Primary keys, unique keys, foreign keys, check constraints  | Transaction rolls back                                      |
| Environment validation | `DATABASE_URL`, ports, CORS origin                          | API process does not start                                  |

Browser checks improve usability. The API remains the authoritative validator.

## 9. Error handling

| Error class                         | API behaviour                                                                 | Frontend behaviour                                |
| ----------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------- |
| Invalid query                       | 400 with structured message                                                   | Show the message beside the form or filters       |
| Invalid upload, missing files, replacement without confirmation, or import already running | 409 with structured message                                      | Show the message on the import screen             |
| Import blocking error               | Import batch status `failed`; previous successful dataset remains active      | Open the import summary and keep previous results |
| No import or no active dataset      | 404                                                                           | Show the import empty state                       |
| Unexpected server or database error | 500 without stack traces or secrets                                           | Show a retryable error                            |
| Missing analytical rows             | 200 with empty collections                                                    | Show the empty-result state                       |

Import warnings are not request failures. They appear in the successful summary.

## 10. Deployment separation

The applications are independently buildable:

- Shared package: compiled first
- Frontend: `pnpm build:web` then `pnpm start:web`
- API: `pnpm build:api` then `pnpm start:api`
- Database: Docker Compose PostgreSQL

The frontend image or process needs only the public API URL. The API process needs the database URL and CORS origin. Database credentials stay off the frontend.

This separation supports local demonstration. It does not claim production certification, high availability or enterprise operations.

## 11. Security architecture

Prototype controls:

- Frontend isolation from PostgreSQL
- CORS limited to the configured frontend origin
- CSV type and size checks, with an 80 MB per-file limit
- Parameterised database access
- Secrets in untracked environment files
- No authentication module, because the agreed prototype has no user directory or live confidential dataset

## 12. Frontend routes

| Route         | View                                     |
| ------------- | ---------------------------------------- |
| `/`           | Workspace entry and dataset status       |
| `/import`     | Upload, local import, summary and errors |
| `/dashboard`  | Operational KPIs                         |
| `/orders`     | Order analysis                           |
| `/delivery`   | Delivery analysis                        |
| `/sellers`    | Seller comparison                        |
| `/categories` | Category analysis                        |
| `/reviews`    | Review analysis                          |
| `/reports`    | Decision-support reports                 |
| `/exceptions` | Data-quality exception counts and records |

These routes are implemented in the current application.

## 13. Consistency with the repository

| Repository fact                                        | Architecture statement                                  |
| ------------------------------------------------------ | ------------------------------------------------------- |
| pnpm workspace with `apps/*` and `packages/*`          | Three application layers plus PostgreSQL                |
| `apps/web` uses Next.js 16 App Router                  | Frontend layer                                          |
| `apps/api` uses NestJS, Prisma and Swagger             | Backend layer                                           |
| `packages/shared` exports types, schemas and constants | Shared contract layer                                   |
| Docker Compose runs PostgreSQL 17 on host port 5433    | Database deployment                                     |
| Frontend helper calls `NEXT_PUBLIC_API_URL`            | REST boundary                                           |
| Prisma schema contains the production business models  | Schema matches the ERD, including import tables         |
| Audit profiler lives in `scripts/data/profile`         | Remains separate from the application import pipeline   |
