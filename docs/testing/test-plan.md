# CommerceIQ test plan

## 1. Purpose

This plan evaluates the implemented CommerceIQ prototype against the approved BISP requirements in `docs/requirements/functional-requirements.md` and `docs/requirements/non-functional-requirements.md`.

The evaluation records technical results from the local development stack. It does not measure user satisfaction or live organisational benefit. No user research was conducted.

## 2. Scope

In scope:

- CSV import validation and dataset replacement
- PostgreSQL keys, relationships, counts and constraints
- Independent SQL verification of selected KPIs against the backend API
- Functional checks of the dashboard, analysis pages, filters, tables, search and reports
- Playwright workflows against the running application
- Local performance and reliability observations
- Requirements traceability and defect recording

Out of scope:

- Production certification
- Authentication and role-based access
- User-acceptance testing with operations managers or sellers
- Claims that the prototype improves a live organisation

## 3. Environment

| Item                                              | Value                                               |
| ------------------------------------------------- | --------------------------------------------------- |
| Date                                              | 21 December 2026                                    |
| Frontend                                          | `http://localhost:3000`                             |
| API                                               | `http://localhost:3001`                             |
| API documentation                                 | `http://localhost:3001/docs`                        |
| Database                                          | PostgreSQL 17 in Docker, host port 5433             |
| Dataset                                           | Nine Olist CSV files in `data/raw/olist/`           |
| Active successful load at the start of evaluation | Import batch `736025f9-e174-444d-b073-b609232c6fcc` |

Commands used:

```bash
pnpm --filter @commerceiq/api test
pnpm --filter @commerceiq/api test:e2e
pnpm test:e2e:web
node scripts/testing/run-evaluation.mjs
```

Machine-readable evidence is stored in `docs/testing/evaluation-evidence.json`.

## 4. Test approach

| Area        | Method                                                                                                                              |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Import      | Successful load of the nine original files, plus upload of reduced fixtures for negative cases                                      |
| Database    | Direct SQL against PostgreSQL, including rejected constraint writes inside rolled-back transactions                                 |
| KPIs        | Independent SQL using the documented grain rules, compared with `/dashboard`, `/delivery`, `/sellers`, `/categories` and `/reviews` |
| Functional  | API requests and Playwright against actual page behaviour                                                                           |
| End-to-end  | Playwright Chromium specs in `e2e/`                                                                                                 |
| Performance | Ten consecutive API timings after a warmup call, plus `EXPLAIN ANALYZE`                                                             |

Negative import fixtures used miniature CSV files with the expected Olist names. They test validation rules. They do not replace the audited source counts. The successful 99,441-order load remains the valid-file evidence.

A failed import must leave 99,441 orders in PostgreSQL and keep dashboard totals unchanged.

## 5. Data-import cases

| ID        | Case                             | Expected result                                                |
| --------- | -------------------------------- | -------------------------------------------------------------- |
| TC-IMP-01 | Valid nine-file load             | Import succeeds; audited counts stored                         |
| TC-IMP-02 | Non-CSV upload                   | HTTP 409; import does not start                                |
| TC-IMP-03 | Missing file                     | HTTP 409 naming the missing file                               |
| TC-IMP-04 | Replacement without confirmation | HTTP 409                                                       |
| TC-IMP-05 | Invalid headers                  | Import fails with `HEADER_MISMATCH`; previous dataset retained |
| TC-IMP-06 | Missing required field           | Import fails with `REQUIRED_FIELD`; previous dataset retained  |
| TC-IMP-07 | Invalid values                   | Import fails for review score outside 1-5 and negative price   |
| TC-IMP-08 | Duplicate records                | Import fails with `DUPLICATE_KEY`                              |
| TC-IMP-09 | Incomplete records               | Import fails for missing status or required timestamps         |
| TC-IMP-10 | Referential integrity            | Import fails with `MISSING_PARENT`                             |
| TC-IMP-11 | Raw file hashes                  | SHA-256 hashes match the dataset audit                         |

## 6. Database cases

| ID        | Case                              | Expected result                                         |
| --------- | --------------------------------- | ------------------------------------------------------- |
| TC-DAT-01 | Record counts                     | Counts match the audit                                  |
| TC-DAT-02 | Primary and foreign keys          | Required keys exist; unmatched required keys = 0        |
| TC-DAT-03 | Optional children                 | Orders without items, payments or reviews remain stored |
| TC-DAT-04 | Zip prefixes                      | Leading zeros preserved, for example `01037`            |
| TC-INT-01 | Duplicate order identifier        | Insert rejected                                         |
| TC-INT-02 | Duplicate `orders.customer_id`    | Insert rejected                                         |
| TC-INT-03 | Item with unknown order           | Insert rejected                                         |
| TC-INT-04 | Invalid status and negative price | Writes rejected by check constraints                    |

## 7. KPI cases

| ID        | KPI                       | Independent method                                                               |
| --------- | ------------------------- | -------------------------------------------------------------------------------- |
| TC-KPI-01 | Total orders              | `COUNT(*)` from `orders`                                                         |
| TC-KPI-02 | Delivered orders          | Count where `order_status = 'delivered'`                                         |
| TC-KPI-03 | Late-delivery rate        | Late eligible delivered orders / eligible delivered orders                       |
| TC-KPI-04 | Average delivery duration | Average days from purchase to customer delivery                                  |
| TC-KPI-05 | Sales totals              | Delivered item price and freight; payment sum kept separate                      |
| TC-KPI-06 | Seller comparison         | Item-grain merchandise for the top seller                                        |
| TC-KPI-07 | Product-category totals   | Sum of category merchandise equals delivered merchandise                         |
| TC-KPI-08 | Average review score      | Average of latest review per order                                               |
| TC-KPI-09 | Naive join                | Item-payment join inflates delivered merchandise and is rejected as a KPI method |
| TC-KPI-10 | Date filter               | 2018-01-01 to 2018-03-31 order count                                             |

Formulas, exclusions and assumptions are recorded in `docs/testing/kpi-verification.md`.

## 8. Functional and end-to-end cases

| ID        | Case                        | Expected result                                                                  |
| --------- | --------------------------- | -------------------------------------------------------------------------------- |
| TC-FUN-01 | Dashboard loading           | Unfiltered KPIs appear after the API response                                    |
| TC-FUN-02 | Navigation                  | Each core view is reachable from persistent navigation                           |
| TC-FUN-03 | Date filtering              | Range 2018-01-01 to 2018-03-31 changes totals; clearing restores 99,441          |
| TC-FUN-04 | Invalid dates               | End date before start date shows a readable message                              |
| TC-FUN-05 | Analytical pages            | Delivery, sellers, categories, reviews and reports load                          |
| TC-FUN-06 | Tables, sorting, pagination | Orders table pages and sorts                                                     |
| TC-FUN-07 | Search                      | Exact order identifier search returns one page; unknown search shows empty state |
| TC-FUN-08 | API integration             | Frontend reads `NEXT_PUBLIC_API_URL` and does not use `DATABASE_URL`             |
| TC-FUN-09 | Error handling              | Invalid API filters return HTTP 400                                              |
| TC-E2E-01 | Playwright workflows        | Specs in `e2e/` pass against the running application                             |

## 9. Performance cases

| ID        | Case                    | Target                                                   |
| --------- | ----------------------- | -------------------------------------------------------- |
| TC-PER-01 | Full import duration    | 15 minutes or less                                       |
| TC-PER-02 | Unfiltered dashboard    | At least 9 of 10 calls in 3 seconds or less after warmup |
| TC-PER-03 | Date-filtered dashboard | 3 seconds or less                                        |
| TC-PER-04 | Sellers and categories  | 5 seconds or less                                        |
| TC-PER-05 | Query grain             | Dashboard counts do not use a naive multi-child join     |

## 10. Pass criteria

A Must requirement passes when its acceptance criteria are met by recorded evidence. Partial means the core behaviour exists and a named criterion remains unmet. Could requirements that were not implemented are recorded as reduced scope.

Defects are listed in `docs/testing/defect-register.md`. Requirement-level results are listed in `docs/requirements/traceability-matrix.md`.
