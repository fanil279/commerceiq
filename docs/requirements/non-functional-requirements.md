# Non-functional requirements

## 1. Status and sources

These non-functional requirements apply to the CommerceIQ prototype. They are research-informed requirements for the defined target scenario, not confirmed service levels from a real organisation.

Sources:

- Approved BISP PID, especially sections 3, 4 and 5
- Dataset audit volumes: about 99,441 orders and 1,000,163 geolocation rows
- Selected architecture: Next.js, NestJS, PostgreSQL, Prisma, shared TypeScript package
- PID limitation: prototype-level security and deployment, not production certification

PID objective O2 requires at least five non-functional requirements. This specification covers usability, performance, reliability, data integrity, maintainability, security and responsiveness.

Verification uses the local development environment: Node.js 26, pnpm, Docker PostgreSQL on host port 5433, frontend on port 3000 and API on port 3001.

## 2. Requirements

### 2.1 Usability

#### NFR-USA-01 — Navigable analytical workspace

| Field     | Value                                                                                                                                                                                           |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                                                                                            |
| Statement | The interface shall let an operations manager or marketplace seller reach import, dashboard, order, delivery, seller, category, review and report views from a persistent navigation structure. |

Acceptance criteria:

1. Each core view is reachable in at most two navigation actions from the home screen.
2. The current view is identifiable from the page heading.
3. KPI labels use business names and state the measure, for example merchandise value or payment value.

#### NFR-USA-02 — Interpretable exclusions and empty states

| Field     | Value                                                                                              |
| --------- | -------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                               |
| Statement | The interface shall explain empty data, empty filter results and KPI exclusions in plain language. |

Acceptance criteria:

1. A view with no successful import tells the user to import the Olist files.
2. A filter combination with no matching rows shows an empty-result message and keeps the filters visible.
3. Delivery and review KPIs show the excluded-order count next to the indicator.
4. Import errors identify the file and the failed rule without requiring log inspection.

#### NFR-USA-03 — Consistent filter behaviour

| Field     | Value                                                                             |
| --------- | --------------------------------------------------------------------------------- |
| Priority  | Should                                                                            |
| Statement | Date and status filters shall behave the same way on every view that offers them. |

Acceptance criteria:

1. The same date-range control pattern is used on the dashboard and analysis views.
2. Clearing filters restores the unfiltered loaded dataset.
3. Active filters remain visible after the results refresh.

### 2.2 Performance

#### NFR-PER-01 — Import duration

| Field     | Value                                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                                           |
| Statement | A complete import of the nine audited Olist files shall finish on the local development machine and record its duration in the import summary. |

Acceptance criteria:

1. Import uses streaming CSV parsing rather than loading every file into a single in-memory string for the whole dataset.
2. The geolocation file, about 58 MB and 1,000,163 rows, is included in the measured import.
3. The import summary records elapsed time.
4. The target for a local successful import is 15 minutes or less on the development machine. A slower successful import is recorded as a performance defect and does not by itself invalidate functional correctness.

#### NFR-PER-02 — Analytical response time

| Field     | Value                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------ |
| Priority  | Must                                                                                                               |
| Statement | Dashboard and analysis API responses for the loaded Olist dataset shall return quickly enough for interactive use. |

Acceptance criteria:

1. After a successful import, the unfiltered dashboard KPI request completes in 3 seconds or less on the local API for at least 9 of 10 consecutive calls.
2. Applying a purchase-date filter to the dashboard completes in 3 seconds or less under the same local conditions.
3. Seller comparison and category summary requests complete in 5 seconds or less under the same local conditions.
4. These timings exclude the first cold start of the API process.

#### NFR-PER-03 — Query grain control

| Field     | Value                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                                                  |
| Statement | Analytical queries shall aggregate at the documented grain so that response time is achieved without multiplying order, item, payment or review rows. |

Acceptance criteria:

1. Dashboard order counts do not join items, payments and reviews in one unaggregated query.
2. Query plans or SQL review for the dashboard KPIs show aggregation of child tables before combination where more than one child grain is required.
3. Direct geolocation joins are absent from dashboard KPI queries.

### 2.3 Reliability

#### NFR-REL-01 — Failed import protection

| Field     | Value                                                                             |
| --------- | --------------------------------------------------------------------------------- |
| Priority  | Must                                                                              |
| Statement | A failed import shall leave the previous successful analytical dataset unchanged. |

Acceptance criteria:

1. Blocking validation errors prevent the new load from becoming active.
2. A database error during load rolls back the import transaction.
3. After a failed import, dashboard totals still match the previous successful load, or the empty state remains if no successful load exists.
4. The failed attempt remains visible in the import summary with status `failed`.

#### NFR-REL-02 — Repeatable startup

| Field     | Value                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                |
| Statement | The frontend, API and PostgreSQL service shall start from the documented repository commands and environment files. |

Acceptance criteria:

1. PostgreSQL starts with `pnpm db:up`.
2. The API starts only when required environment variables validate successfully.
3. The frontend starts with `NEXT_PUBLIC_API_URL` pointing at the API.
4. Health of the local stack can be confirmed by opening the frontend, the API documentation path `/docs`, and a database connection from the API.

#### NFR-REL-03 — Stable analytical results

| Field     | Value                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                     |
| Statement | Repeating the same KPI request against the same loaded dataset and filters shall return the same values. |

Acceptance criteria:

1. Two consecutive unfiltered dashboard requests return identical KPI values.
2. Reloading the page does not change stored import results.
3. KPI values change only when the active dataset or filters change.

### 2.4 Data integrity

#### NFR-INT-01 — Key and relationship integrity

| Field     | Value                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                       |
| Statement | The database shall enforce the primary keys, foreign keys and uniqueness rules defined in the logical ERD. |

Acceptance criteria:

1. Inserting a duplicate order identifier is rejected.
2. Inserting an item with an unknown `order_id`, `product_id` or `seller_id` is rejected.
3. Inserting two orders with the same `customer_id` is rejected.
4. Review rows remain unique on `(review_id, order_id)`.
5. After the audited files load, integrity queries report zero unmatched required foreign keys.

#### NFR-INT-02 — KPI integrity

| Field     | Value                                                                                           |
| --------- | ----------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                            |
| Statement | Displayed KPIs shall match independent SQL calculations that follow the documented definitions. |

Acceptance criteria:

1. Unfiltered total orders equal `COUNT(*)` from the orders table, which is 99,441 for the audited files.
2. Unfiltered delivered orders equal 96,478.
3. Unfiltered cancelled orders equal 625 and exclude `unavailable`.
4. Unfiltered item price sum equals 13,591,643.70 before status filters.
5. Merchandise, freight and payment totals remain different measures and are not substituted for one another.
6. Independent SQL checks are recorded during evaluation, as required by PID objective O5.

#### NFR-INT-03 — Source preservation

| Field     | Value                                                                        |
| --------- | ---------------------------------------------------------------------------- |
| Priority  | Must                                                                         |
| Statement | Import and analysis shall preserve source values and the original CSV files. |

Acceptance criteria:

1. SHA-256 hashes of the nine raw CSV files remain unchanged after import.
2. Stored zip prefixes keep leading zeros.
3. Stored status values keep the source spelling `canceled`.
4. Quality issues are reported and stored as issued; source values are not silently corrected.

### 2.5 Maintainability

#### NFR-MNT-01 — Layered repository structure

| Field     | Value                                                                                                                  |
| --------- | ---------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                   |
| Statement | The implementation shall keep presentation, API, shared contracts and database access in the existing monorepo layers. |

Acceptance criteria:

1. Frontend code remains in `apps/web`.
2. API, validation, import processing and Prisma access remain in `apps/api`.
3. Shared types and Zod schemas remain in `packages/shared`.
4. The frontend contains no PostgreSQL connection string and no Prisma client.
5. New modules follow the existing TypeScript, ESLint and Prettier configuration.

#### NFR-MNT-02 — Documented calculations

| Field     | Value                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                    |
| Statement | KPI formulas, exclusion rules and aggregation grains shall remain documented beside the implementation. |

Acceptance criteria:

1. Each dashboard KPI has a matching definition in `docs/database/kpi-analytical-design.md`.
2. A change to a KPI formula requires a matching documentation update before evaluation.
3. Shared request and response contracts are expressed as TypeScript types and Zod schemas.

#### NFR-MNT-03 — Independent builds

| Field     | Value                                                                                           |
| --------- | ----------------------------------------------------------------------------------------------- |
| Priority  | Should                                                                                          |
| Statement | The frontend and API shall remain independently buildable after the shared package is compiled. |

Acceptance criteria:

1. `pnpm build:api` builds the API without building the frontend.
2. `pnpm build:web` builds the frontend without building the API.
3. Both applications continue to import `@commerceiq/shared`.

### 2.6 Security

#### NFR-SEC-01 — Database isolation

| Field     | Value                                                                         |
| --------- | ----------------------------------------------------------------------------- |
| Priority  | Must                                                                          |
| Statement | Only the API shall hold database credentials and open PostgreSQL connections. |

Acceptance criteria:

1. `DATABASE_URL` is present in the API environment and absent from Next.js public variables.
2. Browser network traffic for analytical pages calls the API and does not call PostgreSQL.
3. Prisma client generation and migrations run from `apps/api`.

#### NFR-SEC-02 — Prototype input protection

| Field     | Value                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                     |
| Statement | The API shall validate uploaded files, query parameters and environment configuration before processing. |

Acceptance criteria:

1. Upload handling accepts CSV files and rejects other content types.
2. Each uploaded file is limited to 80 MB, which covers the 58.44 MB geolocation file.
3. Date, status, seller and category query parameters are validated before SQL execution.
4. Database access uses Prisma or parameterised SQL.
5. Invalid environment configuration prevents API startup.

#### NFR-SEC-03 — Prototype deployment constraints

| Field     | Value                                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                        |
| Statement | The prototype shall apply local CORS and secret-handling controls appropriate to an academic demonstration. |

Acceptance criteria:

1. CORS allows the configured frontend origin.
2. `.env` files remain excluded from version control.
3. API error responses omit stack traces and connection strings.
4. The project documentation states that the prototype is not production-certified and is not intended for live sensitive customer data.

Authentication and role-based access are outside this prototype. The PID allows authentication where required. No organisation, user directory or confidential live dataset is in scope, so login is not a confirmed requirement.

### 2.7 Responsiveness

#### NFR-RSP-01 — Usable layouts on common widths

| Field     | Value                                                                   |
| --------- | ----------------------------------------------------------------------- |
| Priority  | Must                                                                    |
| Statement | Core screens shall remain usable on desktop and tablet-width viewports. |

Acceptance criteria:

1. At 1280 px width, dashboard KPI cards, filters and the main chart or table are visible without overlapping.
2. At 768 px width, navigation remains reachable and tables can be scrolled horizontally.
3. Import, dashboard and one analysis view are checked at both widths during interface testing.

#### NFR-RSP-02 — Filter and navigation response

| Field     | Value                                                                                |
| --------- | ------------------------------------------------------------------------------------ |
| Priority  | Should                                                                               |
| Statement | The interface shall show a loading state while an analytical request is in progress. |

Acceptance criteria:

1. Changing a filter displays a loading indicator until the new results arrive.
2. The previous successful results stay visible or are clearly replaced; the screen does not go blank without explanation.
3. A failed request shows a retryable error message.

## 3. Measurement notes

Performance figures are local prototype targets for evaluation, not production SLAs. Usability is assessed through task checks and scenario walkthroughs, because no real user group is confirmed. Security claims remain at prototype level, matching the PID limitation.

## 4. Trace to quality areas

| Area            | Requirements                       |
| --------------- | ---------------------------------- |
| Usability       | NFR-USA-01, NFR-USA-02, NFR-USA-03 |
| Performance     | NFR-PER-01, NFR-PER-02, NFR-PER-03 |
| Reliability     | NFR-REL-01, NFR-REL-02, NFR-REL-03 |
| Data integrity  | NFR-INT-01, NFR-INT-02, NFR-INT-03 |
| Maintainability | NFR-MNT-01, NFR-MNT-02, NFR-MNT-03 |
| Security        | NFR-SEC-01, NFR-SEC-02, NFR-SEC-03 |
| Responsiveness  | NFR-RSP-01, NFR-RSP-02             |
