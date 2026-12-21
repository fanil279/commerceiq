# Defect register

## 1. Purpose

This register lists defects and incomplete criteria found during system testing on 21 December 2026, then records later gap closure and the final pre-demo verification completed the same day.

Severity reflects prototype evaluation, not production incident handling.

No critical calculation defect was found in the verified KPI set. Late delivery still uses the calendar-date rule. Carrier handover is displayed and is not used as a substitute for customer delivery.

## 2. Gap classification

Each outstanding item was classified against the approved requirements, not against usefulness.

| Item | Classification | Requirement | Decision |
| ---- | -------------- | ----------- | -------- |
| Carrier delivery date not displayed | A. Mandatory core requirement | FR-DEL-01.6 Must | Display the stored carrier handover date as an order attribute. Do not use it in late-delivery calculations. |
| Exception lists available through the API but not the frontend | B. Required to satisfy an existing requirement adequately | FR-RPT-02 Should | The requirement asks the user to open exception counts and states that each exception list states whether rows were excluded from a named KPI. Counts alone do not provide the list. |
| Import-error wording incomplete | A. Mandatory core requirement | FR-IMP-07 Must, with FR-IMP-06.1 and FR-IMP-07.4 | Show file, row, field and rule; state previous-dataset retention; show start and finish times. |
| Configurable CSV mapping | C. Optional enhancement | FR-IMP-05 Could | Not mandatory for the current milestone. Document assumptions and future work. Do not implement a general mapping engine. |
| CSV export | C. Optional enhancement | FR-RPT-03 Could | Not a committed Must or Should requirement. Leave as a proposed enhancement. |
| Warning counts by type | A. Mandatory core requirement | FR-VAL-03.4 Must | Persist complete warning totals by rule type. Keep the existing stored warning sample limit. |
| Numeric eight-status table | Presentation preference | FR-ORD-01.1 Must | The requirement asks the view to show order counts for each of the eight source statuses. It does not require a numeric table. The existing status chart already shows those eight counts. Leave the chart unchanged. |

Classification D, outside the agreed project scope, does not apply to these items. Mapping and export remain inside the Could scope and are reduced rather than treated as defects against Must functionality.

## 3. Closed defects

| ID | Requirement | Original issue | Classification | Corrective action | Test evidence | Final status |
| -- | ----------- | -------------- | -------------- | ----------------- | ------------- | ------------ |
| DEF-01 | FR-DEL-01.6 | Carrier handover date was stored and unused in the interface. Orders and delivery screens omitted estimated, customer and carrier dates. | A. Mandatory | Orders and delivery APIs now return estimated delivery, customer delivery, carrier handover, calendar-day delay and delivery outcome. Both screens display those fields. Late KPIs are unchanged: 6,534 late, 89,936 on time, 96,470 eligible, 8 excluded. | API `/orders` and `/delivery`; Playwright delivery and orders checks; independent SQL late count 6,534 | Closed |
| DEF-02 | FR-RPT-02 | Exception counts were API-only. The interface had no exception list. | B. Required for adequate Should fulfilment | Added `GET /exceptions/records` and an Exceptions view with audit counts, exclusion statements, filters, sorting, pagination and empty states. Frontend displays API results and does not recompute KPI rules. | Unfiltered counts 8 / 775 / 1 / 768 / 610 and two untranslated category names; Playwright exceptions check | Closed |
| DEF-03 | FR-IMP-07.1 | Import issue samples showed file name and message only. | A. Mandatory | Import issues table shows severity, file, source row, field, rule and reason from `/imports/:id/issues`. | Failed header import returned `sourceRowNumber` 1 and `HEADER_MISMATCH`; successful import UI showed stored warning samples | Closed |
| DEF-04 | FR-IMP-07.4 | Failed imports retained the previous dataset, but the summary did not say so. | A. Mandatory | Failed summaries state that analysis continues to use the previous successful dataset, or that no dataset is loaded. | Header-mismatch import failed; dashboard remained 99,441 orders and merchandise 13,221,498.11; `previousDatasetRetained` true | Closed |
| DEF-05 | FR-IMP-06.1 | Start and finish timestamps were omitted from the summary panel. | A. Mandatory, FR-IMP-06 is Must | Summary panel shows started and finished times from the import API. | Playwright import summary; successful upload batch `a403b586-1679-460a-a95d-cbc2830edead` | Closed |
| DEF-06 | FR-VAL-03.4 | Warning totals appeared by file and as one overall count. Stored warning rows were a capped sample, so grouping `import_issues` under-counted types such as `ZERO_FREIGHT` and `MISSING_CATEGORY`. | A. Mandatory | Persist complete warning totals by rule type on `import_warning_counts`. Keep the 20-row sample limit. The import summary returns the overall warning count and the type breakdown. | Successful original-file upload recorded 262,851 warnings. Type totals: `GEOLOCATION_DUPLICATE_ROWS` 261,831; `MISSING_CATEGORY` 610; `UNTRANSLATED_CATEGORY` 13; `ZERO_FREIGHT` 383; `ZERO_PAYMENT` 9; `ZERO_INSTALLMENTS` 2; `MISSING_OPTIONAL_TIMESTAMP` 1; `PAYMENT_ITEM_MISMATCH` 1; `REUSED_REVIEW_ID` 1. Stored samples remained 20 for `ZERO_FREIGHT` and `MISSING_CATEGORY`. Unit test counted 25 zero-freight warnings with 20 stored samples. Failed replacement left the successful batch totals unchanged. | Closed |
| DEF-09 | FR-IMP-01, test coverage | A successful browser upload of the nine original Olist files had not been repeated. | Coverage gap against a Must upload requirement | The nine original CSVs were selected and submitted through the import screen. The upload succeeded and the dashboard and reports remained available. | Batch `a403b586-1679-460a-a95d-cbc2830edead`, source mode `upload`, 413,701 ms, 0 errors, 262,851 warnings. Original SHA-256 hashes unchanged. | Closed |

## 4. Remaining defects and observations

| ID | Severity | Requirement | Summary | Evidence | Status |
| -- | -------- | ----------- | ------- | -------- | ------ |
| DEF-07 | Low | FR-ORD-01.1 | Order status counts are shown in a chart. The page does not present a numeric table of all eight source statuses. | FR-ORD-01.1 requires the view to show counts for the eight source statuses. It does not require a numeric table. The orders chart displays `delivered`, `shipped`, `canceled`, `unavailable`, `invoiced`, `processing`, `created` and `approved`. API counts were 96,478 / 1,107 / 625 / 609 / 314 / 301 / 5 / 2. | Not mandatory. Implementation unchanged. |
| DEF-08 | Medium | NFR-PER-02.1 | Unfiltered dashboard calls exceeded 3 seconds in the repeated ten-call samples. | Sample 1 after warmup: 2,289-3,577 ms; 1 of 10 at or under 3 seconds; average 3,132 ms; maximum 3,577 ms. Sample 2: 2,026-3,414 ms; 1 of 10 at or under 3 seconds; average 3,144.9 ms; maximum 3,414 ms. Filtered dashboard, sellers and categories stayed within their targets. | Open performance defect |

## 5. Optional enhancements not implemented

| ID | Requirement | Result |
| -- | ----------- | ------ |
| DEF-10 | FR-IMP-05 configurable mapping | Not implemented. Reduced as a Could requirement. Feasibility notes are in section 7. |
| DEF-11 | FR-RPT-03 CSV export | Not implemented. Reduced as a Could requirement. Current reports remain on-screen tables. |

## 6. Closed or rejected observations

| ID | Summary | Result |
| -- | ------- | ------ |
| OBS-01 | Cursor browser injection of `data-cursor-ref` can produce a hydration warning. | Not an application defect. Playwright Chromium loads were used for verification. |
| OBS-02 | Naive items-payments join inflates delivered merchandise to 13,813,828.71. | Expected join-risk result. Dashboard uses 13,221,498.11. |
| OBS-03 | DEF-07 requested a numeric eight-status table. | Rejected as a Must defect. FR-ORD-01.1 is met by the existing status chart. |

## 7. Configurable mapping assessment

FR-IMP-05 is Could. Compatibility with another organisation's files is not assumed.

Current fixed Olist import assumptions:

- Exactly nine files, using the audited Olist filenames in `OLIST_FILE_NAMES`.
- Exact header names and header order from `OLIST_FILE_HEADERS`.
- Source status spelling `canceled`, not `cancelled`.
- Order and customer identifiers remain one-to-one on `customer_id`.
- Timestamps use the source format already accepted by the import parsers.
- Zip prefixes remain text, including `01037`.
- Blocking validation, replacement confirmation and rollback stay tied to this Olist contract.

Fields that another dataset would need to map:

- File names and column headers onto the nine CommerceIQ source entities.
- Status values onto the eight source statuses.
- Identifier, date, money and category fields onto the stored types.
- Optional translation fields if category names are not already English.
- Any extra columns, which would be ignored only after an explicit mapping decision.

Compatibility limitations:

- A file set that lacks required keys, uses a different grain, or uses incompatible status rules cannot be treated as Olist-compatible without mapping and testing.
- Mapping would need its own fixtures, rejection cases and KPI checks. It is not a rename-only convenience.

Potential future implementation:

- A documented mapping profile for file names, headers, status values and date formats.
- Validation of a mapped sample before any replacement import.
- Retention of the current fixed Olist path as the default.

This stage did not implement a mapping engine.

## 8. CSV export assessment

FR-RPT-03 is Could. The reporting area already provides five named on-screen reports with definitions, exclusions and pagination. Export is a proposed enhancement and was not implemented, so mandatory defect resolution was not delayed.

## 9. Critical evaluation notes

Closed Must interface gaps: DEF-01, DEF-03, DEF-04, DEF-05 and DEF-06.

Closed Should gap: DEF-02.

Closed coverage gap: DEF-09.

DEF-07 remains a presentation preference and is not a Must defect.

Open Must non-functional criterion: DEF-08, unfiltered dashboard response time.

Could items DEF-10 and DEF-11 remain unimplemented by design.

No user study was run. These defects are technical findings only.
