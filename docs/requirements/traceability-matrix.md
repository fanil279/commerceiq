# Requirements traceability matrix

## 1. Purpose

This matrix links each requirement to design components, planned implementation and planned test cases.

Design documents:

- `docs/architecture/business-process.md`
- `docs/architecture/use-cases.md`
- `docs/architecture/system-architecture.md`
- `docs/database/erd.md`
- `docs/database/kpi-analytical-design.md`

Implementation has not started. Paths below are planned locations in the current repository.

## 2. Functional requirements

| Requirement                               | Design components                                           | Planned implementation                                                        | Planned tests                                                                                                      |
| ----------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| FR-IMP-01 Upload CSV files                | UC-01; process A1-A3; architecture `/imports` and `/import` | `apps/web` import screen; `apps/api` imports controller; shared upload schema | TC-IMP-01 valid nine-file upload; TC-IMP-02 non-CSV rejection                                                      |
| FR-IMP-02 Import records                  | Process A4-A8; ERD load order; UC-01                        | `apps/api` import service using csv-parse and Prisma transaction              | TC-IMP-03 audited row counts; TC-IMP-04 zip prefixes keep leading zeros; TC-IMP-05 raw file hashes unchanged       |
| FR-IMP-03 Replace dataset                 | Process D3 and E1-E3; ERD `import_batches.is_active`        | Import service replacement confirmation                                       | TC-IMP-06 failed replacement keeps previous totals                                                                 |
| FR-IMP-04 Local directory import          | Architecture local import path; UC-01                       | API local-directory import reading `data/raw/olist/`                          | TC-IMP-07 local import matches upload counts                                                                       |
| FR-IMP-05 Configurable mapping            | Scope decision: Could                                       | Deferred mapping module if schedule allows                                    | TC-IMP-08 mapping sample, only if implemented                                                                      |
| FR-VAL-01 Field and format validation     | Process A5; data dictionary; shared Zod schemas             | Import validator in `apps/api`                                                | TC-VAL-01 header mismatch; TC-VAL-02 invalid timestamp; TC-VAL-03 invalid review score                             |
| FR-VAL-02 Key and relationship validation | ERD keys and cardinalities; process A5                      | Import validator and database constraints                                     | TC-VAL-04 duplicate order id; TC-VAL-05 item with unknown order; TC-VAL-06 reused review_id across orders accepted |
| FR-VAL-03 Warning classification          | Process A6; audit genuine issues                            | Import issue writer with `error` and `warning`                                | TC-VAL-07 missing category stored as warning; TC-VAL-08 missing review comment accepted                            |
| FR-IMP-06 Import summary                  | UC-02; ERD import tables                                    | `/imports/latest`; import summary screen                                      | TC-IMP-09 summary counts for audited files                                                                         |
| FR-IMP-07 Error reporting                 | Process E2; UC-02                                           | Import issues API and error list                                              | TC-IMP-10 error shows file, row and rule                                                                           |
| FR-DAT-01 Relational storage              | ERD entities and keys                                       | Prisma models and migrations in `apps/api/prisma`                             | TC-DAT-01 schema contains source entities and derived import tables                                                |
| FR-DAT-02 Preserve relationships          | ERD integrity rules                                         | Prisma relations and foreign keys                                             | TC-DAT-02 unmatched required keys = 0 after load                                                                   |
| FR-DAT-03 Grain-safe aggregation          | ERD section 8; KPI design section 3                         | SQL views or equivalent order-level aggregates                                | TC-DAT-03 naive join is not used by dashboard queries                                                              |
| FR-DSH-01 Dashboard KPIs                  | UC-03; KPI design section 4                                 | `/dashboard`; dashboard page                                                  | TC-DSH-01 unfiltered totals 99441 / 96478 / 625; TC-DSH-02 empty state before import                               |
| FR-DSH-02 Dashboard date filter           | UC-09; KPI common filter pattern                            | Dashboard date-range query parameters                                         | TC-DSH-03 date range changes totals; TC-DSH-04 invalid range rejected                                              |
| FR-ORD-01 Order analysis                  | UC-04                                                       | `/orders`; orders page                                                        | TC-ORD-01 eight status counts; TC-ORD-02 orders with no items remain countable                                     |
| FR-DEL-01 Delivery analysis               | UC-05; KPI 4.8-4.10                                         | `/delivery`; delivery page                                                    | TC-DEL-01 eight missing dates excluded; TC-DEL-02 calendar-date late rule; TC-DEL-03 on-time plus late = eligible  |
| FR-SEL-01 Seller comparison               | UC-06; KPI 4.11                                             | `/sellers`; sellers page                                                      | TC-SEL-01 item grain totals; TC-SEL-02 multi-seller reviews unattributed                                           |
| FR-SEL-02 Seller restriction              | UC-11                                                       | Seller identifier filter                                                      | TC-SEL-03 selected seller totals differ from marketplace totals                                                    |
| FR-CAT-01 Category analysis               | UC-07; KPI 4.12                                             | `/categories`; categories page                                                | TC-CAT-01 missing group present; TC-CAT-02 untranslated categories visible                                         |
| FR-REV-01 Review analysis                 | UC-08; KPI 4.13-4.14                                        | `/reviews`; reviews page                                                      | TC-REV-01 latest-review average; TC-REV-02 unreviewed orders excluded                                              |
| FR-FLT-01 Interactive filters             | UC-09; NFR-USA-03                                           | Shared filter query contract                                                  | TC-FLT-01 status and state filters; TC-FLT-02 empty result state                                                   |
| FR-RPT-01 Decision-support reports        | UC-10                                                       | `/reports`; reports page                                                      | TC-RPT-01 report definitions match dashboard; TC-RPT-02 delivery report shows exclusions                           |
| FR-RPT-02 Exception lists                 | UC-12                                                       | `/exceptions`                                                                 | TC-RPT-03 audit exception counts                                                                                   |
| FR-RPT-03 CSV export                      | Scope decision: Could                                       | Optional report export                                                        | TC-RPT-04 export matches table, only if implemented                                                                |

## 3. Non-functional requirements

| Requirement                            | Design components                    | Planned implementation                         | Planned tests                                                    |
| -------------------------------------- | ------------------------------------ | ---------------------------------------------- | ---------------------------------------------------------------- |
| NFR-USA-01 Navigation                  | Use cases; planned frontend routes   | App Router layout and navigation               | TC-USA-01 each core view reachable                               |
| NFR-USA-02 Empty states and exclusions | Process E4-E5; KPI exclusion outputs | Shared empty-state and KPI footnote components | TC-USA-02 empty import state; TC-USA-03 exclusion counts visible |
| NFR-USA-03 Consistent filters          | UC-09                                | Shared filter controls                         | TC-USA-04 clear filters restores full period                     |
| NFR-PER-01 Import duration             | Process streaming parse; NFR target  | Streaming csv-parse import                     | TC-PER-01 full import duration recorded                          |
| NFR-PER-02 Analytical response time    | Architecture KPI endpoints           | Indexed order date and status columns          | TC-PER-02 dashboard timing sample                                |
| NFR-PER-03 Query grain control         | KPI design; ERD section 8            | SQL aggregations in API services               | TC-PER-03 dashboard SQL review                                   |
| NFR-REL-01 Failed import protection    | Process E1-E3                        | Transactional load and active-batch flag       | TC-REL-01 failed import leaves previous KPIs                     |
| NFR-REL-02 Repeatable startup          | Architecture deployment separation   | Existing root scripts and env validation       | TC-REL-02 documented startup checks                              |
| NFR-REL-03 Stable results              | KPI definitions                      | Deterministic SQL                              | TC-REL-03 repeated dashboard request                             |
| NFR-INT-01 Key integrity               | ERD constraints                      | Prisma schema constraints                      | TC-INT-01 constraint rejection tests                             |
| NFR-INT-02 KPI integrity               | KPI verification anchors             | Independent SQL checks                         | TC-INT-02 unfiltered audit anchors                               |
| NFR-INT-03 Source preservation         | Import rules                         | Read-only raw files; text zip prefixes         | TC-INT-03 hash and zip checks                                    |
| NFR-MNT-01 Layered structure           | Architecture layers                  | Existing monorepo boundaries                   | TC-MNT-01 frontend has no DATABASE_URL                           |
| NFR-MNT-02 Documented calculations     | KPI analytical design                | Code comments linking to KPI ids               | TC-MNT-02 each dashboard KPI has a definition                    |
| NFR-MNT-03 Independent builds          | Architecture section 10              | Existing `build:web` and `build:api` scripts   | TC-MNT-03 independent build commands                             |
| NFR-SEC-01 Database isolation          | Architecture section 7               | API-only Prisma access                         | TC-SEC-01 browser calls only the API                             |
| NFR-SEC-02 Input protection            | Validation boundaries                | Zod pipes, upload limits, parameterised SQL    | TC-SEC-02 oversized or invalid query rejected                    |
| NFR-SEC-03 Prototype constraints       | Architecture section 11              | CORS, env files, generic 500 messages          | TC-SEC-03 error body omits secrets                               |
| NFR-RSP-01 Layout widths               | Planned routes                       | Responsive Tailwind layout                     | TC-RSP-01 1280 px and 768 px checks                              |
| NFR-RSP-02 Loading states              | Frontend data fetching               | TanStack Query loading and error states        | TC-RSP-02 filter change shows loading                            |

## 4. PID functional scope

| PID scope item                | Requirements                                   | Design                                            |
| ----------------------------- | ---------------------------------------------- | ------------------------------------------------- |
| Data import and validation    | FR-IMP-01 to FR-IMP-07, FR-VAL-01 to FR-VAL-03 | Business process, import use cases, import tables |
| Data processing and storage   | FR-DAT-01 to FR-DAT-03                         | ERD, architecture data flow                       |
| Operational dashboard         | FR-DSH-01, FR-DSH-02, FR-ORD-01                | Dashboard use case, KPI design                    |
| Delivery performance analysis | FR-DEL-01                                      | Delivery use case, KPI 4.8-4.10                   |
| Seller and product analysis   | FR-SEL-01, FR-SEL-02, FR-CAT-01                | Seller and category use cases                     |
| Decision-support reporting    | FR-FLT-01, FR-RPT-01, FR-RPT-02, FR-REV-01     | Reports, filters and review analysis              |

## 5. PID objectives

| Objective                         | Design evidence                                              |
| --------------------------------- | ------------------------------------------------------------ |
| O2 dataset audit and requirements | Audit documents plus this requirements set                   |
| O3 analysis and design            | Process model, use cases, ERD, architecture and this matrix  |
| O4 implementation                 | Planned modules and routes; implementation is the next stage |
| O5 testing and evaluation         | Planned test cases and KPI verification anchors              |

## 6. Design verification

| Check                                                  | Result                                                                                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Every major feature traces to the PID functional scope | Pass. Import, storage, dashboard, delivery, seller, category, reviews, filters and reports each have Must requirements.                 |
| Requirements are measurable                            | Pass. Each Must requirement has acceptance criteria with observable results or audit anchors.                                           |
| Diagrams are consistent                                | Pass. Actors, process stages, use cases and architecture layers use the same names and sequence.                                        |
| ERD relationships match the dataset audit              | Pass. Customer-order is 1:1; items, payments and reviews are 1:N; review key is composite; geolocation has no enforced zip foreign key. |
| Architecture matches the actual repository             | Pass. `apps/web`, `apps/api`, `packages/shared`, Prisma, PostgreSQL on 5433, and REST through `NEXT_PUBLIC_API_URL`.                    |
| Scope limitations are respected                        | Pass. No transaction processing, no organisation-specific claims, no machine learning, and no authentication module.                    |

## 7. Known design decisions carried into implementation

- Default sales measure is merchandise value on delivered orders with items.
- `unavailable` stays separate from `canceled`.
- Late delivery uses calendar dates.
- Order-level review score uses the latest review.
- Seller review scores use single-seller orders only.
- Authentication remains out of scope for this prototype.
- Configurable import and CSV export remain Could requirements.
