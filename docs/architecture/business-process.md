# Business process model

## 1. Purpose

This model describes the proposed CommerceIQ analytical process:

CSV files → Import → Validation → Transformation → PostgreSQL → KPI calculations → Dashboard and reports → Operational analysis.

The system supports analytical monitoring. It does not place orders, process payments or manage live deliveries.

Diagram source: `docs/architecture/diagrams/business-process.mmd`

```mermaid
flowchart TD
    start([Start]) --> actor[Operations manager or marketplace seller selects Olist CSV files]
    actor --> upload[Upload files or request local-directory import]
    upload --> present{All nine expected CSV files present?}
    present -->|No| errFiles[Report missing or invalid files]
    errFiles --> keepPrev1[Keep previous successful dataset]
    keepPrev1 --> stopFail([Import stopped])

    present -->|Yes| parse[Parse CSV rows with csv-parse]
    parse --> validate[Validate headers, types, keys and required relationships]
    validate --> blocking{Blocking errors found?}
    blocking -->|Yes| errVal[Write error report and import summary]
    errVal --> keepPrev2[Keep previous successful dataset]
    keepPrev2 --> stopFail

    blocking -->|No| transform[Transform types and preserve source values]
    transform --> load[Load PostgreSQL in foreign-key order inside one transaction]
    load --> integrity{Referential integrity holds?}
    integrity -->|No| rollback[Roll back transaction and report integrity errors]
    rollback --> keepPrev3[Keep previous successful dataset]
    keepPrev3 --> stopFail

    integrity -->|Yes| commit[Commit dataset and record warnings]
    commit --> summary[Present import summary]
    summary --> kpi[Calculate KPIs at documented grains]
    kpi --> dash[Serve dashboard and reports through the API]
    dash --> analyse[User filters views and investigates operational patterns]
    analyse --> decide{Further investigation needed?}
    decide -->|Yes| analyse
    decide -->|No| finish([End analytical session])
```

## 2. Actors

| Actor                      | Type   | Responsibility in the process                                                                                               |
| -------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------- |
| Operations manager         | Human  | Supplies the CSV files, reviews import results, monitors marketplace-wide indicators and investigates operational patterns. |
| Marketplace seller         | Human  | Uses the same process, then restricts seller analysis to a selected seller identifier.                                      |
| CommerceIQ web application | System | Collects files and filters, displays summaries, dashboards and reports.                                                     |
| CommerceIQ API             | System | Parses, validates, transforms, stores, calculates KPIs and returns results.                                                 |
| PostgreSQL                 | System | Stores the active analytical dataset, import metadata and integrity constraints.                                            |

No separate administrator or authentication actor is included. The prototype is a single analytical workspace.

## 3. Activities

| ID  | Activity                      | Actor                                    | Description                                                                       |
| --- | ----------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------- |
| A1  | Select source files           | Operations manager or marketplace seller | Choose the nine Olist CSV files, or request import from `data/raw/olist/`.        |
| A2  | Upload or start import        | Web application and API                  | Transfer files to the API, or point the API at the local directory.               |
| A3  | Check file presence and type  | API                                      | Confirm that the expected CSV files are present.                                  |
| A4  | Parse rows                    | API                                      | Read each file with csv-parse, preserving text identifiers and zip prefixes.      |
| A5  | Validate                      | API                                      | Check headers, types, keys, required relationships and blocking rules.            |
| A6  | Classify issues               | API                                      | Separate blocking errors from data-quality warnings.                              |
| A7  | Transform                     | API                                      | Convert dates, numbers and empty optional fields while keeping source values.     |
| A8  | Load database                 | API and PostgreSQL                       | Insert records in foreign-key order inside one transaction.                       |
| A9  | Enforce integrity             | PostgreSQL                               | Reject unmatched required foreign keys and duplicate keys.                        |
| A10 | Record summary                | API                                      | Store row counts, warnings, errors and elapsed time.                              |
| A11 | Calculate KPIs                | API and PostgreSQL                       | Aggregate at order, item, payment, seller, category or review grain.              |
| A12 | Present dashboard and reports | Web application                          | Display indicators, charts, tables and exclusion counts.                          |
| A13 | Filter and investigate        | Operations manager or marketplace seller | Apply date, status, location, seller or category filters and compare results.     |
| A14 | Review exceptions             | Operations manager or marketplace seller | Inspect missing delivery dates, missing categories and other documented warnings. |

## 4. Inputs

| Input                      | Source                                 | Used by                            |
| -------------------------- | -------------------------------------- | ---------------------------------- |
| Nine Olist CSV files       | User upload or `data/raw/olist/`       | A1 to A8                           |
| Expected headers and types | Data dictionary and shared Zod schemas | A5                                 |
| Active filter values       | User interface                         | A11 to A13                         |
| Seller identifier          | Seller analysis scenario               | A13                                |
| Previously loaded dataset  | PostgreSQL                             | A11 to A13 when a new import fails |

## 5. Outputs

| Output                         | Produced by        | Consumer                                 |
| ------------------------------ | ------------------ | ---------------------------------------- |
| Import identifier and status   | API                | User interface                           |
| Import summary with row counts | API and PostgreSQL | User                                     |
| Error report                   | API                | User                                     |
| Warning and exception counts   | API                | User                                     |
| Active relational dataset      | PostgreSQL         | KPI queries                              |
| KPI result sets                | API                | Dashboard and reports                    |
| Filtered analysis views        | Web application    | Operations manager or marketplace seller |

## 6. Decision points

| ID  | Decision                                                     | Yes path                                             | No path                                            |
| --- | ------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------- |
| D1  | Are all nine expected CSV files present and readable as CSV? | Continue to parsing                                  | Report the file error and stop the import          |
| D2  | Are any blocking validation errors present?                  | Write the error report and keep the previous dataset | Continue to transformation                         |
| D3  | Does the load satisfy referential integrity?                 | Commit the new dataset                               | Roll back and keep the previous dataset            |
| D4  | Is a successful dataset available?                           | Calculate KPIs and open analysis views               | Show the empty state and direct the user to import |
| D5  | Does the user need further investigation?                    | Apply another filter or open another view            | End the analytical session                         |

Quality warnings do not stop the process. They are recorded and shown after a successful commit.

## 7. Error-handling paths

| Path | Trigger                                                     | System response                                          | Dataset outcome                            |
| ---- | ----------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------ |
| E1   | Missing file, wrong extension or unreadable upload          | Return a file-level error and import status `failed`     | Previous successful dataset remains active |
| E2   | Header mismatch or blocking type, key or relationship error | Return row-level errors with file, row and rule          | Previous successful dataset remains active |
| E3   | Database constraint failure during load                     | Roll back the transaction and report the integrity error | Previous successful dataset remains active |
| E4   | Analytical request before any successful import             | Return an empty-state response                           | No KPI values are invented                 |
| E5   | Filter values match no rows                                 | Return empty result sets and keep the filters            | Active dataset unchanged                   |
| E6   | API or database unavailable                                 | Show a retryable error in the interface                  | Active dataset unchanged                   |

Warnings such as missing product categories, reused `review_id` values or payment mismatches follow the success path and appear in the summary.

## 8. Process notes from the dataset audit

- Import order is category translations, customers, sellers, products, orders, order items, payments, reviews and geolocation observations.
- `customer_id` is stored as a one-to-one order customer record. Repeating buyers are identified by `customer_unique_id`.
- KPI calculation happens after storage. Dashboards read aggregated results rather than raw joined CSV extracts.
- Late-delivery classification uses calendar dates.
- Geolocation is loaded for completeness of the nine-file source and is excluded from direct KPI joins.
