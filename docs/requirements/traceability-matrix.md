# Requirements traceability matrix

## 1. Purpose

This matrix links each requirement to implementation, test cases and evaluation results.

Design documents:

- `docs/architecture/business-process.md`
- `docs/architecture/use-cases.md`
- `docs/architecture/system-architecture.md`
- `docs/database/erd.md`
- `docs/database/kpi-analytical-design.md`

Evaluation documents:

- `docs/testing/test-plan.md`
- `docs/testing/test-results.md`
- `docs/testing/kpi-verification.md`
- `docs/testing/defect-register.md`
- `docs/testing/evaluation-evidence.json`

Stage 9 evaluation was completed on 21 December 2026. The same day, a requirements gap analysis closed the interface defects that blocked Must or Should criteria, except DEF-06. A later pre-demo verification closed DEF-06 and DEF-09. Could requirements remain reduced. NFR-PER-02 criterion 1 was not met in the repeated timing samples.

## 2. Functional requirements

| Requirement ID | Implementation status | Test case | Expected result | Actual result | Evidence | Outstanding defects |
| -------------- | --------------------- | --------- | --------------- | ------------- | -------- | ------------------- |
| FR-IMP-01 | Implemented | TC-IMP-01, TC-IMP-02, TC-IMP-03 | Nine CSV files accepted; non-CSV rejected | Browser upload of the nine original Olist files succeeded. Missing-file upload returned 409 in earlier testing. | Upload batch `a403b586-1679-460a-a95d-cbc2830edead` | None |
| FR-IMP-02 | Implemented | TC-IMP-01, TC-DAT-01, TC-DAT-04, TC-IMP-11 | Audited counts stored; zip prefixes and hashes preserved | Counts matched; `01037` retained; hashes unchanged after the browser upload and later restore | Hash recheck; database `01037` and 99,441 orders | None |
| FR-IMP-03 | Implemented | TC-IMP-04, TC-IMP-05 | Confirmation required; failed replacement keeps previous data | Failed header upload left 99,441 orders, merchandise 13,221,498.11 and the successful warning totals | Pre-demo failed import `50a80a8a-16cb-4658-8383-1f1253fe1fac` | None |
| FR-IMP-04 | Implemented | TC-IMP-01 | Local directory import uses the same rules | Restore batch `9e923ad6-1ac1-41b2-96b3-3d10c73c55b6` stored the audited counts and warning type totals | Import summary `local_directory` | None |
| FR-IMP-05 | Reduced Could | Mapping assessment | Implement only if schedule allows | Not implemented. Fixed Olist assumptions and future mapping needs documented. | Defect register section 7 | DEF-10 |
| FR-VAL-01 | Implemented | TC-IMP-05, TC-IMP-06, TC-IMP-07, TC-IMP-09 | Header, required field, type and range errors block import | Stage 9 negative uploads failed the import. Gap-closure header mismatch failed and retained the dataset. | Stage 9 evidence; gap-closure failed import | None |
| FR-VAL-02 | Implemented | TC-IMP-08, TC-IMP-10, TC-INT-01 to TC-INT-03 | Duplicate keys and missing parents rejected | Stage 9 duplicate and missing-parent uploads failed; constraints rejected illegal writes | Evaluation evidence | None |
| FR-VAL-03 | Implemented | TC-IMP-01 | Warnings stored and reported by type; source values unchanged | 262,851 warnings stored; type totals sum to 262,851; `ZERO_FREIGHT` 383 and `MISSING_CATEGORY` 610 exceed the 20-row sample; source hashes unchanged | Import summary; `import_warning_counts`; unit and e2e warning-count tests | None |
| FR-IMP-06 | Implemented | TC-IMP-01, Playwright import summary | Summary shows status, times, files, row counts and warnings | Status, start, finish, duration, file counts, overall warning total and warning counts by type displayed | Import page | None |
| FR-IMP-07 | Implemented | TC-IMP-05 to TC-IMP-10 | Errors show file, row, field and rule; failed import states dataset retention | Issue table shows those fields. Failed import retained 99,441 orders. Import-level 409 messages remain readable. | Failed upload issues; import workspace | None |
| FR-DAT-01 | Implemented | TC-DAT-01, TC-DAT-02 | Source entities, keys and derived import tables present | Counts and key checks passed in Stage 9; 99,441 orders after restore | Evaluation evidence; restore check | None |
| FR-DAT-02 | Implemented | TC-DAT-02, TC-DAT-03 | Required relationships preserved; optional children allowed | Unmatched required keys 0; 775 / 1 / 768 orders without items / payments / reviews | Evaluation evidence; exception counts | None |
| FR-DAT-03 | Implemented | TC-KPI-05, TC-KPI-09 | Child grains stored separately; naive join rejected as KPI method | Dashboard merchandise 13,221,498.11; naive join 13,813,828.71 | KPI verification | None |
| FR-DSH-01 | Implemented | TC-FUN-01, TC-KPI-01 to TC-KPI-08 | Dashboard shows documented KPIs and exclusions | Playwright and API showed 99,441 / 96,478 / 13,221,498.11 after restore | Dashboard page; KPI SQL | None |
| FR-DSH-02 | Implemented | TC-FUN-03, TC-FUN-04, TC-KPI-10 | Date range recalculates KPIs; invalid range rejected | 21,208 orders for Q1 2018; invalid range showed a readable message | Playwright dashboard specs | None |
| FR-ORD-01 | Implemented | TC-FUN-05, TC-FUN-06 | Status counts, monetary summaries and order list | Order list includes delivery dates. The status chart shows the eight source statuses. A numeric table is not required by FR-ORD-01.1. | Orders page; API `/orders` status counts | None |
| FR-DEL-01 | Implemented | TC-KPI-03, TC-KPI-04 | Duration, late rule, exclusions and carrier date display | Duration, late and on-time figures matched SQL; 8 orders excluded. Estimated, customer and carrier dates, delay and outcome are displayed. | Delivery API and page; DEF-01 closed | None |
| FR-SEL-01 | Implemented | TC-KPI-06 | Item-grain seller totals; multi-seller reviews unattributed | 1,278 multi-seller orders reported; review rule shown | Sellers API and page | None |
| FR-SEL-02 | Implemented | TC-FUN-10 | Seller identifier restricts seller totals | Seller filter returned one matching row in Stage 9 | Evaluation evidence API | None |
| FR-CAT-01 | Implemented | TC-KPI-07 | Category totals, missing group, untranslated names | Missing and untranslated labels returned; product exception lists available | `/categories`; `/exceptions/records` | None |
| FR-REV-01 | Implemented | TC-KPI-08 | Latest-review average; unreviewed excluded | Average 4.09 / 5 displayed; 768 unreviewed orders listed as exceptions | `/reviews`; exceptions page | None |
| FR-FLT-01 | Implemented | TC-FUN-03, TC-FUN-07 | Filters refresh views; empty results are not errors | Date filter, search and empty state passed, including exception search | Playwright | None |
| FR-RPT-01 | Implemented | TC-FUN-11 | Five reports with definitions and exclusions | Orders, delivery, sellers, categories and reviews reports rendered | Reports page | None |
| FR-RPT-02 | Implemented | Exception counts and records | User can open exception counts matching the audit, with exclusion statements | Counts 8, 775, 1, 768, 610 and two untranslated names. Record lists state the KPI exclusion. | Exceptions page; `GET /exceptions` and `/exceptions/records` | None |
| FR-RPT-03 | Reduced Could | Export assessment | Implement only if schedule allows | Not implemented | Defect register section 8 | DEF-11 |

## 3. Non-functional requirements

| Requirement ID | Implementation status | Test case | Expected result | Actual result | Evidence | Outstanding defects |
| -------------- | --------------------- | --------- | --------------- | ------------- | -------- | ------------------- |
| NFR-USA-01 | Implemented | TC-FUN-02 | Core views reachable; headings identify the view | Playwright reached import, dashboard, orders, delivery, sellers, categories, reviews, reports and exceptions | `e2e/workspace.spec.ts` | None |
| NFR-USA-02 | Implemented | TC-FUN-04, TC-FUN-07 | Empty states and exclusions explained | Empty search, exception empty state and failed-import retention statement are present | Playwright; import summary | None |
| NFR-USA-03 | Implemented | TC-FUN-03 | Shared date controls; clear restores full period | Dashboard date filter and Clear filters passed | `e2e/dashboard.spec.ts` | None |
| NFR-PER-01 | Implemented | TC-PER-01 | Full import finishes and records duration | Browser upload `a403b586-1679-460a-a95d-cbc2830edead` succeeded in 413,701 ms. Restore `9e923ad6-1ac1-41b2-96b3-3d10c73c55b6` succeeded in 401,304 ms. | Import summary | None |
| NFR-PER-02 | Partial | TC-PER-02 to TC-PER-04 | Dashboard 3 s; sellers and categories 5 s | Two repeated samples each had 1 of 10 unfiltered dashboard calls at or under 3 seconds. Filtered dashboard, sellers and categories stayed within target. | Pre-demo timing samples in test results section 11.4 | DEF-08 |
| NFR-PER-03 | Implemented | TC-PER-05, TC-KPI-09 | Grain-safe queries; no geolocation KPI joins | Merchandise SQL joins items to delivered orders | KPI verification | None |
| NFR-REL-01 | Implemented | TC-IMP-05 to TC-IMP-10 | Failed import leaves previous dataset | Header-mismatch failure left 99,441 orders, merchandise 13,221,498.11 and the successful warning totals | Pre-demo failed import | None |
| NFR-REL-02 | Implemented | Local startup | Documented commands start the stack | Frontend, API and database queries succeeded during gap closure | Local stack | None |
| NFR-REL-03 | Implemented | Repeat dashboard | Same request returns same KPIs | Dashboard totals after restore matched the verified figures | Dashboard API | None |
| NFR-INT-01 | Implemented | TC-INT-01 to TC-INT-04 | Keys and constraints reject illegal writes | Stage 9 constraint checks passed | Evaluation evidence | None |
| NFR-INT-02 | Implemented | TC-KPI-01 to TC-KPI-08 | Displayed KPIs match independent SQL | After the browser upload: 99,441 orders, 96,478 delivered, merchandise 13,221,498.11, late orders 6,534 | SQL and API | None |
| NFR-INT-03 | Implemented | TC-IMP-11, TC-DAT-04 | Hashes, zip prefixes and `canceled` preserved | All nine hashes matched after the browser upload and restore; `01037` stored | Hash recheck | None |
| NFR-MNT-01 | Implemented | Repository review | Layers remain separated | Frontend, API and shared package boundaries held | Source layout | None |
| NFR-MNT-02 | Implemented | KPI documentation | Dashboard KPIs have documented definitions | KPI design and verification documents record formulas. Late rule unchanged. | KPI design; KPI verification | None |
| NFR-MNT-03 | Implemented | Existing build scripts | API and web remain independently buildable | Shared build and API/web typecheck passed in this stage | `pnpm` scripts | None |
| NFR-SEC-01 | Implemented | TC-FUN-08 | Only the API holds database credentials | Frontend still uses `NEXT_PUBLIC_API_URL` | Stage 9 search | None |
| NFR-SEC-02 | Implemented | TC-IMP-02, TC-FUN-09 | Uploads and query parameters validated | Missing-file upload 409; invalid analytical filters 400 | Gap-closure and Stage 9 checks | None |
| NFR-SEC-03 | Implemented | Error responses | CORS configured; errors omit secrets | User-facing import and analytical errors show API messages, not stack traces | Import error state; API 400/409 bodies | None |
| NFR-RSP-01 | Implemented | TC-FUN-12 | Usable at 1280 px and 768 px | Desktop Playwright passed; 768 px navigation reached Orders | `e2e/workspace.spec.ts` | None |
| NFR-RSP-02 | Implemented | Filter change | Loading or updating state shown | Analytical pages show loading and updating states | Analytics query state; Playwright waits | None |

## 4. PID functional scope

| PID scope item | Requirements | Evaluation result |
| -------------- | ------------ | ----------------- |
| Data import and validation | FR-IMP-01 to FR-IMP-07, FR-VAL-01 to FR-VAL-03 | Implemented, including warning counts by type and a successful original-file browser upload |
| Data processing and storage | FR-DAT-01 to FR-DAT-03 | Implemented and verified |
| Operational dashboard | FR-DSH-01, FR-DSH-02, FR-ORD-01 | Implemented; order status counts are charted |
| Delivery performance analysis | FR-DEL-01 | KPI rules verified; dates, delay, outcome and carrier handover displayed |
| Seller and product analysis | FR-SEL-01, FR-SEL-02, FR-CAT-01 | Implemented and verified |
| Decision-support reporting | FR-FLT-01, FR-RPT-01, FR-RPT-02, FR-REV-01 | Reports, reviews and exception lists implemented |

## 5. PID objectives

| Objective | Evaluation evidence |
| --------- | ------------------- |
| O2 dataset audit and requirements | Audit documents plus this requirements set |
| O3 analysis and design | Process model, use cases, ERD and architecture |
| O4 implementation | Working import, storage, API and analytical interface, including delivery dates and exception lists |
| O5 testing and evaluation | Test plan, test results, KPI verification, defect register and this matrix |

## 6. Evaluation verification

| Check | Result |
| ----- | ------ |
| Selected KPIs match independent SQL | Pass after the original-file browser upload |
| Audited record counts and keys | Pass, 99,441 orders and `01037` |
| Negative import cases retain the previous dataset | Pass, including retained warning totals |
| Playwright workflows use the running application | Pass, 10/10 |
| Unfiltered dashboard response time | Not met in the repeated samples. See DEF-08. |
| User satisfaction measured | Not done. No user research was conducted. |
| Live organisational benefit measured | Not done. Results remain technical. |

## 7. Known design decisions carried into evaluation

- Default sales measure is merchandise value on delivered orders with items.
- `unavailable` stays separate from `canceled`.
- Late delivery uses calendar dates. Delivery on the estimate date is on time.
- Order-level delay displayed in the interface is the calendar-day difference between customer delivery and the estimated date.
- Carrier handover is displayed and is not used to decide lateness.
- Order-level review score uses the latest review.
- Seller review scores use single-seller orders only.
- Authentication remains out of scope for this prototype.
- Configurable import and CSV export remain unimplemented Could requirements.
