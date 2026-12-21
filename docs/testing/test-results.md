# CommerceIQ test results

## 1. Summary

Evaluation was executed on 21 December 2026 against the local CommerceIQ stack and the loaded Olist dataset. A later gap-closure pass the same day re-ran the automated suites after delivery, exception and import-interface fixes. A final pre-demo verification then closed the remaining Must warning-count criterion, repeated the original-file browser upload, and re-measured dashboard response time.

| Suite | Stage 9 result | Gap-closure result | Pre-demo result |
| ----- | -------------- | ------------------ | --------------- |
| API unit tests | 4 suites, 17 tests passed | 4 suites, 17 tests passed | 5 suites, 18 tests passed |
| API e2e tests | 1 suite, 6 tests passed | 1 suite, 8 tests passed | 2 suites, 10 tests passed |
| Playwright | 9 tests passed | 10 tests passed | 10 tests passed |
| Independent KPI comparison | All selected KPI checks matched | Dashboard still 99,441 / 96,478 / 13,221,498.11; late orders 6,534 | Same KPI figures after the original-file browser upload and later restore |
| Negative import cases | Failed as expected; 99,441 orders retained | Header-mismatch failure retained 99,441 orders and merchandise 13,221,498.11 | Header-mismatch failure retained 99,441 orders, merchandise 13,221,498.11 and the successful batch warning totals |

Verified technical results are separated from assumptions about business benefit. No user research was conducted.

Machine-readable evidence: `docs/testing/evaluation-evidence.json`. Stage 9 figures in that file were not rewritten. Gap-closure and pre-demo checks used live API, SQL, hash, browser and Playwright runs recorded below.

## 2. Data-import testing

Valid-file evidence is the successful local import of the nine original Olist files. Negative cases used upload fixtures.

| ID        | Expected                                   | Actual                                                                                                                 | Result |
| --------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ------ |
| TC-IMP-01 | Valid nine-file load stores audited counts | Batch `736025f9-e174-444d-b073-b609232c6fcc` succeeded in 198,553 ms; 0 errors; 262,851 warnings; source counts stored | Pass   |
| TC-IMP-02 | Non-CSV upload rejected                    | HTTP 409: `olist_customers_dataset.csv.txt is not a CSV file.`                                                         | Pass   |
| TC-IMP-03 | Missing file rejected                      | HTTP 409: `Missing required files: olist_geolocation_dataset.csv.`                                                     | Pass   |
| TC-IMP-04 | Replacement requires confirmation          | HTTP 409: dataset already loaded; `confirmReplace=true` required                                                       | Pass   |
| TC-IMP-05 | Invalid headers fail the import            | Status `failed`; `HEADER_MISMATCH` on customers; previous 99,441 orders retained                                       | Pass   |
| TC-IMP-06 | Missing required field fails the import    | Status `failed`; `customer_id is required.`; previous dataset retained                                                 | Pass   |
| TC-IMP-07 | Invalid values fail the import             | Status `failed`; `NEGATIVE_AMOUNT` and `INVALID_REVIEW_SCORE`; previous dataset retained                               | Pass   |
| TC-IMP-08 | Duplicate records fail the import          | Status `failed`; `DUPLICATE_KEY` and `CUSTOMER_ORDER_NOT_ONE_TO_ONE`; previous dataset retained                        | Pass   |
| TC-IMP-09 | Incomplete records fail the import         | Status `failed`; `INVALID_STATUS` and `INVALID_TIMESTAMP`; previous dataset retained                                   | Pass   |
| TC-IMP-10 | Broken references fail the import          | Status `failed`; `order_id missing-order is not present in the orders file.`; previous dataset retained                | Pass   |
| TC-IMP-11 | Raw hashes unchanged                       | All nine SHA-256 hashes matched the dataset audit                                                                      | Pass   |

After the negative uploads, `/dashboard` still returned 99,441 orders. The latest import summary then showed the last failed attempt, which is the designed behaviour for a failed replacement.

A later local replacement import, batch `e725cdfc-0860-4d21-938c-dc7493ce224e`, succeeded in 221,857 ms so the workspace summary returned to a successful load of the same source files. Dashboard totals remained 99,441 orders, 96,478 delivered orders and merchandise 13,221,498.11.

Invalid-header fixtures also produced follow-on required-field errors because the renamed columns no longer supplied the expected values. The blocking header rule was still recorded.

## 3. Database testing

| Check                                               | Result                                                                                         |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Customers / orders                                  | 99,441 / 99,441                                                                                |
| Order items                                         | 112,650                                                                                        |
| Payments                                            | 103,886                                                                                        |
| Reviews                                             | 99,224                                                                                         |
| Products                                            | 32,951                                                                                         |
| Sellers                                             | 3,095                                                                                          |
| Category translations                               | 71                                                                                             |
| Geolocation observations                            | 1,000,163                                                                                      |
| Unmatched order customers, items, payments, reviews | 0                                                                                              |
| Duplicate `orders.customer_id`                      | 0                                                                                              |
| Duplicate `(review_id, order_id)`                   | 0                                                                                              |
| Orders without items / payments / reviews           | 775 / 1 / 768                                                                                  |
| Zip prefix `01037`                                  | Stored as `01037`                                                                              |
| `canceled` spelling                                 | 625 rows                                                                                       |
| `cancelled` spelling                                | 0 rows                                                                                         |
| Public primary keys                                 | 13                                                                                             |
| Public foreign keys                                 | 8                                                                                              |
| Check constraints                                   | Status, price, freight, payment, review score and import status/source/severity checks present |
| Duplicate order insert                              | Rejected                                                                                       |
| Second order with an existing `customer_id`         | Rejected                                                                                       |
| Item with unknown order                             | Rejected                                                                                       |
| Status `cancelled`                                  | Rejected                                                                                       |
| Negative price                                      | Rejected                                                                                       |
| Orders after constraint attempts                    | 99,441                                                                                         |

## 4. KPI verification

Independent SQL matched the API for total orders, delivered orders, late-delivery rate, average delivery duration, delivered merchandise, freight, payment value, top-seller merchandise, category merchandise and average review score. Details are in `docs/testing/kpi-verification.md`.

## 5. Functional testing

| ID        | Expected                       | Actual                                                                                                                                             | Result |
| --------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| TC-FUN-01 | Dashboard shows loaded KPIs    | Playwright found 99,441 total orders, 96,478 delivered orders, delivered merchandise and average review score 4.09 / 5                             | Pass   |
| TC-FUN-02 | Core views reachable           | Playwright opened workspace, import, dashboard, orders, delivery, sellers, categories, reviews and reports from primary navigation                 | Pass   |
| TC-FUN-03 | Date filter changes and clears | Range 2018-01-01 to 2018-03-31 showed 21,208 orders; Clear filters restored 99,441                                                                 | Pass   |
| TC-FUN-04 | Invalid range rejected         | Interface showed `Date range is invalid`; API returned HTTP 400                                                                                    | Pass   |
| TC-FUN-05 | Analytical pages load          | Delivery, sellers, categories, reviews and reports rendered their headings and key figures                                                         | Pass   |
| TC-FUN-06 | Tables, sorting, pagination    | Orders table moved from page 1 to page 2; merchandise sort was used; API ascending merchandise values started 0.85, 0.85, 2.20                     | Pass   |
| TC-FUN-07 | Search and empty state         | Order identifier search reduced the table to one page; unknown search showed `No rows match the current filters` and kept the search field visible | Pass   |
| TC-FUN-08 | API integration                | Frontend uses `NEXT_PUBLIC_API_URL`; no frontend `DATABASE_URL` or Prisma client was found                                                         | Pass   |
| TC-FUN-09 | Error handling                 | Invalid status `cancelled` returned HTTP 400; unknown report key returned HTTP 400                                                                 | Pass   |
| TC-FUN-10 | Seller restriction             | `/sellers?sellerId=` for the top seller returned one row                                                                                           | Pass   |
| TC-FUN-11 | Reports                        | Five report endpoints returned 200 with titles and definitions                                                                                     | Pass   |
| TC-FUN-12 | Tablet navigation              | At 768 px, Open navigation reached Orders and the orders table                                                                                     | Pass   |

Exception counts from `GET /exceptions` matched the audit: 8, 775, 1, 768, 610 and two untranslated categories. At Stage 9 the interface did not present that list. Gap closure added the Exceptions view and `GET /exceptions/records`. See section 10.

## 6. End-to-end testing

Playwright Chromium ran the specs in `e2e/` against `http://localhost:3000` with the API on port 3001.

| Spec                                                | Result |
| --------------------------------------------------- | ------ |
| Workspace navigation and tablet navigation          | Pass   |
| Dashboard KPIs, date filter and invalid range       | Pass   |
| Orders search, sorting, pagination and empty search | Pass   |
| Delivery, seller, category, review and report views | Pass   |
| Latest import summary                               | Pass   |

The tests used visible application behaviour: headings, KPI text, date inputs, table paging, search and report switching.

## 7. Performance and reliability

| Check                                       | Result                                                      |
| ------------------------------------------- | ----------------------------------------------------------- |
| Successful import duration                  | 198,553 ms, within 15 minutes                               |
| Unfiltered dashboard, 10 calls after warmup | 1,287-1,443 ms; 10 of 10 under 3 seconds                    |
| Date-filtered dashboard, 10 calls           | 713-861 ms                                                  |
| Sellers, 10 calls                           | 1,253-1,474 ms                                              |
| Categories, 10 calls                        | 863-1,152 ms                                                |
| Order count `EXPLAIN ANALYZE`               | Index-only scan, execution 8.975 ms                         |
| Delivered merchandise `EXPLAIN ANALYZE`     | Hash join of items to delivered orders, execution 47.207 ms |
| Repeated dashboard KPIs                     | Identical                                                   |
| Failed import                               | Previous 99,441-order dataset retained                      |
| `/docs`                                     | HTTP 200                                                    |

Observed bottlenecks and limits:

- Full import remains dominated by parsing and loading about one million geolocation rows.
- Upload handling reads each file into a buffer, with an 80 MB per-file limit.
- Each analytical page requests `/filters` and its own analysis endpoint. Filter options use a five-minute stale time.
- Dashboard rendering waits for one combined `/dashboard` response.
- An isolated dashboard call during earlier activity took 3,508 ms. The controlled ten-call sample met NFR-PER-02.
- Eight parallel Playwright workers previously left pages in the loading state beyond five seconds. The recorded Playwright run used two workers.

No critical query, memory or import failure required a code change during this evaluation. Open interface defects were recorded rather than expanded into new feature work.

## 8. Requirements result

Must requirements for import, storage, dashboard, analysis, filters and reports are implemented, with the open criteria in the defect register. Could requirements for configurable mapping and CSV export were reduced.

The updated matrix is `docs/requirements/traceability-matrix.md`.

Section 10 records the later gap-closure result. Section 11 records the final pre-demo verification.

## 9. Critical evaluation

### 9.1 Completed functionality

- Nine-file Olist import with validation, warnings, replacement confirmation and local-directory loading
- Relational storage with keys, constraints and grain-safe analytical views
- Dashboard KPIs with separate merchandise, freight and payment figures
- Date, status, state, seller and category filters
- Order, delivery, seller, category and review analysis
- Decision-support report tables using the same definitions
- Independent SQL verification of the selected KPIs

### 9.2 Incomplete functionality

- Carrier handover date is stored and unused in the interface
- Exception lists are API-only
- Import issue samples omit row and field detail in the interface
- Failed-import summaries omit the previous-dataset retention statement
- Configurable mapping and CSV export were not implemented
- Successful original-file upload was not re-executed in this evaluation

### 9.3 Technical limitations

- Prototype security: no login, local CORS, academic deployment only
- Analytical queries are local and uncached beyond frontend stale times
- Upload buffering is less suitable than the local streaming import for large files
- Import issue storage keeps a bounded error sample and warning samples
- Geolocation is stored and unused by KPIs, which avoids zip-prefix join inflation and also leaves location analysis unused

### 9.4 Dataset limitations

- The source is the public Olist extract, covering purchases from 2016-09-04 to 2018-10-17
- The files do not represent current Uzbek e-commerce operations
- Customer identifiers are one-to-one with orders; repeat purchasing is visible only through `customer_unique_id`
- Review comments are often missing; scores remain usable
- Eight delivered orders lack a customer delivery timestamp
- Two product categories have no English translation
- Timestamps have no declared timezone

### 9.5 Known defects

See `docs/testing/defect-register.md`.

### 9.6 Changes from the original PID

- The implemented stack is Next.js, NestJS, PostgreSQL and Prisma. Python is not used in the application path.
- The customer-order relationship is one-to-one on `customer_id`, correcting the preliminary PID model.
- Authentication was left out because the prototype has no organisation directory or live confidential dataset.
- Late delivery uses calendar dates, as specified after the audit.
- Seller review scores exclude multi-seller orders.
- Configurable import mapping and CSV export remained Could items and were reduced.

### 9.7 Remaining work

Stage 9 remaining work was DEF-01 to DEF-07, a successful original-file browser upload, optional Could items, and user evaluation. Gap closure later the same day is recorded in section 10.

## 10. Gap-closure regression

Gap classification, corrective action and remaining items are in `docs/testing/defect-register.md`.

### 10.1 Corrective changes tested

- Delivery and orders views show estimated delivery, customer delivery, carrier handover, calendar-day delay and delivery outcome.
- Late-delivery SQL was not changed. Eligible 96,470, late 6,534, on-time 89,936, excluded 8.
- Exceptions view lists the six audit exception types, exclusion statements, filters, sorting, pagination and empty states.
- Import summary shows start and finish times, imported and rejected record counts, and an issue table with file, row, field, rule and reason.
- Failed imports state that the previous successful dataset remains available.

### 10.2 Test evidence

| Check | Result |
| ----- | ------ |
| API unit tests | 17/17 passed |
| API e2e tests | 8/8 passed, including delivery-date and exception-record cases |
| Playwright | 10/10 passed, including delivery dates, exception records and import summary times |
| Independent SQL after restore | 99,441 orders; 96,478 delivered; merchandise 13,221,498.11; late 6,534 |
| Missing-file upload | HTTP 409 `Missing required files: olist_geolocation_dataset.csv.` |
| Failed header import | Status `failed`; `HEADER_MISMATCH`; `previousDatasetRetained` true; dashboard remained 99,441 |
| Restore import | Batch `05312c9a-988b-47d1-8116-7ac1300ec998` succeeded in 417,509 ms; 0 errors; 262,851 warnings |
| Original CSV hashes | All nine SHA-256 hashes matched the dataset audit after restore |
| Zip prefix | `01037` still stored |

One Playwright rerun immediately after Prettier restarted the API watch process failed because the analytical API was briefly unavailable. The subsequent full Playwright run passed 10/10. Existing tests were not weakened.

### 10.3 Optional items

Configurable mapping and CSV export were assessed and left unimplemented. See defect register sections 7 and 8.

### 10.4 Remaining limitations after gap closure

- DEF-06: warning counts by type were still open after gap closure. Section 11 records the later closure.
- DEF-07: status counts remain charted rather than tabulated.
- DEF-09: successful original-file browser upload was not repeated in gap closure. Section 11 records the later browser upload.
- Import issue storage still keeps a bounded warning sample.
- No user study was conducted.

## 11. Pre-demo verification

This pass did not redesign the application or add unapproved features. It closed FR-VAL-03.4, reviewed DEF-07, ran the original-file browser upload, repeated the Stage 9 performance method, and re-ran the automated suites.

### 11.1 Warning counts by type

Warning samples remain capped at 20 stored rows per rule. Complete type totals are stored in `import_warning_counts` and returned as `warningCountsByType`.

The validation unit test created 25 zero-freight item rows. The outcome counted `ZERO_FREIGHT` 25, stored 20 `ZERO_FREIGHT` samples, and kept the overall warning count equal to the sum of type totals.

After the successful original-file upload, the import page showed 0 errors, 262,851 warnings, and this type breakdown:

| Warning type | Count | Stored sample rows |
| ------------ | ----: | -----------------: |
| GEOLOCATION_DUPLICATE_ROWS | 261,831 | 1 |
| MISSING_CATEGORY | 610 | 20 |
| UNTRANSLATED_CATEGORY | 13 | 13 |
| ZERO_FREIGHT | 383 | 20 |
| ZERO_PAYMENT | 9 | 9 |
| ZERO_INSTALLMENTS | 2 | 2 |
| MISSING_OPTIONAL_TIMESTAMP | 1 | 1 |
| PAYMENT_ITEM_MISMATCH | 1 | 1 |
| REUSED_REVIEW_ID | 1 | 1 |
| Type-total sum | 262,851 | 68 stored warning rows |

`MISSING_CATEGORY` 610 and `ZERO_FREIGHT` 383 exceed the stored sample limit. The type totals match the complete import. The same totals remained on the successful batch after a later failed replacement, and they were recorded again after the restore import `9e923ad6-1ac1-41b2-96b3-3d10c73c55b6`.

### 11.2 DEF-07 review

FR-ORD-01.1 requires the order view to show counts for each of the eight source statuses, using the source spellings. It does not require a numeric table. The orders page already charts those eight statuses. The implementation was left unchanged. DEF-07 is recorded as a presentation preference, not a Must defect.

### 11.3 Successful original-file browser upload

The nine original files in `data/raw/olist/` were selected in the import screen and submitted with replacement confirmation.

| Check | Result |
| ----- | ------ |
| File selection | All nine expected CSV names selected; no missing-file message |
| Submission | Upload and import started batch `a403b586-1679-460a-a95d-cbc2830edead` |
| Validation and progress | Summary showed Running, 1% and `Checking source files`, then later completion |
| Completion | Succeeded in 413,701 ms; started 2026-12-21 09:37:54; finished 2026-12-21 09:44:48 |
| Imported and rejected counts | Customers 99,441 / 0 rejected; geolocation 1,000,163 / 0; items 112,650 / 0; payments 103,886 / 0; reviews 99,224 / 0; orders 99,441 / 0; products 32,951 / 0; sellers 3,095 / 0; translations 71 / 0 |
| Dataset after import | Dashboard showed 99,441 orders and merchandise 13,221,498.11. Reports showed the order summary. Orders showed 99,441. |
| Original files | All nine SHA-256 hashes matched the dataset audit after upload |

This browser workflow was not replaced by an API-only upload.

### 11.4 Performance re-measurement

The Stage 9 method was repeated against `http://localhost:3001`: one untimed warmup `GET /dashboard`, then 10 interleaved timings of unfiltered dashboard, date-filtered dashboard (`startDate=2018-01-01&endDate=2018-03-31`), sellers and categories. Forty measured calls plus one warmup call were recorded in each sample. Two samples were taken.

Target: at least 9 of 10 unfiltered dashboard calls at or under 3 seconds; filtered dashboard at or under 3 seconds; sellers and categories at or under 5 seconds.

Sample 1, taken after the successful browser upload:

| Endpoint | Individual times (ms) | Average | Maximum | Target result |
| -------- | --------------------- | ------: | ------: | ------------- |
| Warmup `/dashboard` | 4,277 excluded from the sample | | | |
| Unfiltered dashboard | 3,577; 2,289; 3,191; 3,094; 3,235; 3,371; 3,174; 3,098; 3,115; 3,176 | 3,132.0 | 3,577 | Not met: 1 of 10 at or under 3 seconds |
| Filtered dashboard | 1,984; 1,928; 1,868; 1,924; 1,826; 1,762; 1,964; 1,944; 1,907; 1,866 | 1,897.3 | 1,984 | Met |
| Sellers | 3,304; 3,365; 3,397; 3,333; 3,413; 3,291; 3,271; 3,264; 3,549; 3,200 | 3,338.7 | 3,549 | Met |
| Categories | 2,347; 2,384; 2,394; 2,231; 2,276; 2,344; 2,303; 2,182; 2,385; 2,230 | 2,307.6 | 2,394 | Met |

Sample 2, taken after a short idle pause:

| Endpoint | Individual times (ms) | Average | Maximum | Target result |
| -------- | --------------------- | ------: | ------: | ------------- |
| Warmup `/dashboard` | 3,660 excluded from the sample | | | |
| Unfiltered dashboard | 3,414; 3,326; 3,380; 3,194; 2,026; 3,237; 3,207; 3,284; 3,241; 3,140 | 3,144.9 | 3,414 | Not met: 1 of 10 at or under 3 seconds |
| Filtered dashboard | 1,905; 1,956; 1,983; 1,879; 1,073; 1,907; 1,889; 2,002; 1,840; 1,890 | 1,832.4 | 2,002 | Met |
| Sellers | 3,237; 3,177; 3,224; 3,160; 1,692; 3,289; 3,432; 3,350; 3,284; 3,345 | 3,119.0 | 3,432 | Met |
| Categories | 2,287; 2,241; 2,331; 2,350; 1,908; 2,251; 2,200; 2,251; 2,330; 1,660 | 2,180.9 | 2,350 | Met |

NFR-PER-02 criterion 1 was not met in either repeated sample. Criteria 2 and 3 were met. Stage 9 `EXPLAIN ANALYZE` was not repeated.

### 11.5 Regression

| Check | Result |
| ----- | ------ |
| API unit tests | 18/18 passed, including the warning-count sample-limit case |
| API e2e tests | 10/10 passed after the browser upload and again after restore |
| Playwright | 10/10 passed, including the warning-counts table on the import summary |
| KPI SQL after upload | 99,441 orders; 96,478 delivered; 625 canceled; merchandise 13,221,498.11; freight 2,198,275.64; payment 16,008,872.12; late 6,534; on time 89,936; eligible 96,470; excluded 8 |
| Naive items-payments join | 13,813,828.71; dashboard remained 13,221,498.11 |
| Failed header import | Batch `50a80a8a-16cb-4658-8383-1f1253fe1fac` failed with `HEADER_MISMATCH`; `previousDatasetRetained` true; dashboard remained 99,441 / 13,221,498.11; successful batch `a403b586-1679-460a-a95d-cbc2830edead` kept warning total 262,851 and the same type breakdown |
| Restore after failed import | Local batch `9e923ad6-1ac1-41b2-96b3-3d10c73c55b6` succeeded in 401,304 ms with 262,851 warnings and matching type totals |
| Original CSV hashes | All nine SHA-256 hashes matched the dataset audit after upload and after restore |

Passed tests are the suites and checks listed above. Unresolved limitation: DEF-08 / NFR-PER-02.1. Tests not repeated in this pass: the full Stage 9 negative-import set except the header-mismatch case; Stage 9 constraint checks; Stage 9 `EXPLAIN ANALYZE`; user evaluation.

### 11.6 Remaining limitations

- Unfiltered dashboard response time missed the 3-second target on this machine.
- DEF-07 remains a presentation preference. The status chart was left unchanged.
- Could requirements for configurable mapping and CSV export remain unimplemented.
- Import issue storage still keeps a bounded warning sample. Type totals are stored separately.
- No user study was conducted.

### 9.8 Benefits and satisfaction

The evaluation confirms that the prototype can load the audited files, preserve keys, and return KPI values that match independent SQL. Those are technical results.

No operations manager or seller was observed using the system. User satisfaction, decision quality and live organisational benefit remain unmeasured. Any statement that CommerceIQ would improve a real marketplace is an assumption, not a verified finding.
