# Functional requirements

## 1. Status and sources

This specification defines the functional behaviour of CommerceIQ before implementation.

Sources:

- Approved BISP PID: _Design and Development of a Web-Based E-commerce Operations Intelligence and Decision-Support System Using Public Transaction Data_
- Completed Olist dataset audit: `docs/database/dataset-audit.md`, `docs/database/data-dictionary.md`, `docs/database/relationship-analysis.md`, `docs/database/kpi-definitions.md`
- Current repository structure and selected architecture

These requirements are research-informed requirements for the defined target scenario. They are not confirmed requirements from a real organisation. No external client is assumed.

Intended users are e-commerce operations managers and marketplace sellers analysing historical structured transaction data. The Brazilian E-Commerce Public Dataset by Olist is the development and evaluation source. It is not presented as representative of current Uzbek e-commerce operations.

## 2. Prioritisation

Requirements use MoSCoW priorities:

| Priority | Meaning for this project                                          |
| -------- | ----------------------------------------------------------------- |
| Must     | Required for the agreed core functionality and evaluation         |
| Should   | Strengthens operational analysis and remains inside the PID scope |
| Could    | Optional enhancement; reduced first if the schedule slips         |
| Won't    | Outside the agreed prototype scope                                |

PID objective O2 requires at least eight functional requirements. This specification exceeds that minimum and traces each Must requirement to the PID functional scope.

## 3. Scope decisions used by these requirements

The dataset audit left several calculation choices open. The following decisions apply to every functional requirement that uses the affected measures.

| Topic                      | Decision                                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Default sales measure      | Merchandise value: sum of `order_items.price`. Freight and payment value remain separate measures.                               |
| Default sales population   | Orders with `order_status = 'delivered'` and at least one item row.                                                              |
| Cancelled orders           | Count `order_status = 'canceled'` only. `unavailable` remains a separate status.                                                 |
| Late and on-time delivery  | Compare calendar dates. An order delivered on the estimated date is on time.                                                     |
| Order-level review score   | Latest review for the order, using `review_answer_timestamp`, then `review_creation_date`, then `review_id`.                     |
| Seller review score        | Calculated only from single-seller orders. Multi-seller order reviews stay unattributed.                                         |
| Location filters           | Use customer and seller city/state from the source files. Geolocation is imported and stored, then kept out of direct KPI joins. |
| Authentication             | Out of scope. The prototype is a single analytical workspace. Seller analysis uses a seller identifier filter.                   |
| Other organisations' files | Core import accepts the nine Olist file layouts. Configurable mapping is a Could requirement.                                    |

KPI formulas and exclusion counts are specified in `docs/database/kpi-analytical-design.md`.

## 4. Actors

| Actor              | Role in the requirements                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Operations manager | Imports the dataset, monitors marketplace-wide operational indicators, and investigates patterns across orders, delivery, sellers, categories and reviews.      |
| Marketplace seller | Uses the same application to inspect seller-level volume, merchandise value, freight, delivery outcomes and review indicators for a selected seller identifier. |

Both actors use the same analytical workspace. The seller scenario is a filtered analysis path, not a separate login.

## 5. Functional requirements

### 5.1 CSV upload and import

#### FR-IMP-01 — Upload the Olist CSV files

| Field     | Value                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                     |
| PID trace | 3.1 Data import and validation                                                                           |
| Actors    | Operations manager, Marketplace seller                                                                   |
| Statement | The system shall allow the user to upload the nine Olist CSV files through the web interface for import. |

Acceptance criteria:

1. The import screen accepts `.csv` files and identifies the expected Olist file names.
2. The user can upload all nine files in one import action: customers, geolocation, orders, order items, payments, reviews, products, sellers and category translation.
3. The frontend sends the files to the NestJS API. The frontend does not connect to PostgreSQL.
4. A successful upload starts server-side import processing and returns an import identifier.
5. A non-CSV upload is rejected with a readable error and does not start a database load.

#### FR-IMP-02 — Import the uploaded records

| Field     | Value                                                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                                    |
| PID trace | 3.1 Data import and validation; 3.1 Data processing and storage                                                                         |
| Actors    | Operations manager, Marketplace seller                                                                                                  |
| Statement | The system shall import validated Olist records into the relational database while preserving the source identifiers and relationships. |

Acceptance criteria:

1. After a valid nine-file import, the database contains the source record counts from the audit, including 99,441 orders, 112,650 order items and 103,886 payments.
2. Source identifiers are stored unchanged, including `customer_id`, `customer_unique_id`, `order_id`, `review_id`, `product_id` and `seller_id`.
3. Zip-code prefixes remain text and keep leading zeros.
4. Original source spellings are preserved, including `product_name_lenght` and `product_description_lenght`.
5. The original CSV files remain unchanged after import.
6. Import loads parent entities before dependent entities so that foreign keys can be enforced.

#### FR-IMP-03 — Replace a previous successful dataset

| Field     | Value                                                                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Should                                                                                                                                       |
| PID trace | 3.1 Data import and validation                                                                                                               |
| Actors    | Operations manager, Marketplace seller                                                                                                       |
| Statement | The system shall allow a later successful import to replace the currently loaded analytical dataset after the user confirms the replacement. |

Acceptance criteria:

1. If a dataset is already loaded, the import screen states that a new successful import will replace it.
2. The replacement requires an explicit confirmation.
3. A failed replacement leaves the previous successful dataset available for analysis.
4. Raw CSV files in `data/raw/olist/` remain unchanged.

#### FR-IMP-04 — Import from the local Olist directory

| Field     | Value                                                                                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Should                                                                                                                            |
| PID trace | 3.1 Data import and validation                                                                                                    |
| Actors    | Operations manager, Marketplace seller                                                                                            |
| Statement | The system shall support importing the nine Olist files already stored in `data/raw/olist/` for local development and evaluation. |

Acceptance criteria:

1. The API can start an import from the configured local Olist directory.
2. The same validation, storage and summary rules apply as for uploaded files.
3. The local files are read only.

#### FR-IMP-05 — Configurable mapping for other compatible files

| Field     | Value                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------ |
| Priority  | Could                                                                                                                    |
| PID trace | 1. Rationale: configurable import subject to compatible fields                                                           |
| Actors    | Operations manager                                                                                                       |
| Statement | The system may later map another organisation's files onto the CommerceIQ model when the required fields are compatible. |

Acceptance criteria:

1. If implemented, mapping is documented and tested against sample files.
2. Compatibility is not assumed without mapping and testing.
3. This requirement is reduced before any Must requirement if the schedule slips.

### 5.2 Data validation

#### FR-VAL-01 — Validate required fields and formats

| Field     | Value                                                                                               |
| --------- | --------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                |
| PID trace | 3.1 Data import and validation                                                                      |
| Actors    | Operations manager, Marketplace seller                                                              |
| Statement | The system shall validate required fields, data types and timestamp formats for each imported file. |

Acceptance criteria:

1. Each file is checked against the expected header from the data dictionary.
2. Required identifiers, statuses, prices, freight values, payment values and review scores are present and correctly typed.
3. Timestamp fields accept the source datetime format and reject unreadable values.
4. Review scores outside the integers 1 to 5 are treated as blocking errors.
5. Negative `price`, `freight_value` or `payment_value` values are treated as blocking errors.
6. Missing review comment title or message is accepted as an optional field.

#### FR-VAL-02 — Validate keys and relationships

| Field     | Value                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                                              |
| PID trace | 3.1 Data import and validation; 5.1 prevention of incorrect joins                                                                                 |
| Actors    | Operations manager, Marketplace seller                                                                                                            |
| Statement | The system shall validate primary-key uniqueness and the relationships between orders, customers, items, products, sellers, payments and reviews. |

Acceptance criteria:

1. Duplicate `customer_id`, `order_id`, `product_id` or `seller_id` values are blocking errors.
2. Duplicate `(order_id, order_item_id)`, `(order_id, payment_sequential)` or `(review_id, order_id)` values are blocking errors.
3. `review_id` is allowed to repeat across different orders.
4. An order whose `customer_id` is missing from the customers file is a blocking error.
5. An item, payment or review whose `order_id` is missing from the orders file is a blocking error.
6. An item whose `product_id` or `seller_id` is missing from the products or sellers file is a blocking error.
7. Customer and order `customer_id` values must remain one-to-one.

#### FR-VAL-03 — Classify quality issues separately from blocking errors

| Field     | Value                                                                                                           |
| --------- | --------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                            |
| PID trace | 3.1 identify missing or inconsistent values; 4. Data quality and completeness                                   |
| Actors    | Operations manager, Marketplace seller                                                                          |
| Statement | The system shall distinguish blocking import errors from data-quality warnings that can be stored and reported. |

Acceptance criteria:

1. Blocking errors prevent the new dataset from becoming the active analytical dataset.
2. The following conditions are stored as warnings when they match the audited source: missing optional timestamps consistent with status, products with no category, untranslated categories, geolocation duplicates, reused `review_id` values across orders, zero freight, zero payment values, and payment totals that differ from item price plus freight by more than 0.05.
3. Missing review comments do not create warnings.
4. The import summary shows warning counts by type.
5. Quality warnings do not silently rewrite source values.

### 5.3 Import summaries and error reporting

#### FR-IMP-06 — Provide an import summary

| Field     | Value                                                                 |
| --------- | --------------------------------------------------------------------- |
| Priority  | Must                                                                  |
| PID trace | 3.1 provide an import summary                                         |
| Actors    | Operations manager, Marketplace seller                                |
| Statement | The system shall present an import summary after each import attempt. |

Acceptance criteria:

1. The summary shows import status, start and finish times, and the files processed.
2. The summary shows rows read, rows stored and rows rejected for each file.
3. The summary shows blocking-error counts and warning counts.
4. After the audited Olist files load successfully, the summary reports the known source counts for all nine files.
5. The latest summary remains available from the import screen after the page is reopened.

#### FR-IMP-07 — Report import errors

| Field     | Value                                                                                                            |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                             |
| PID trace | 3.1 Data import and validation                                                                                   |
| Actors    | Operations manager, Marketplace seller                                                                           |
| Statement | The system shall report import errors with enough detail for the user to identify the file, row and failed rule. |

Acceptance criteria:

1. Each reported error includes file name, source row number where available, field name where available, and a plain-language reason.
2. The interface lists errors without requiring the user to inspect server logs.
3. When the error list is long, the interface shows a bounded sample and the total error count.
4. A failed import states that analysis continues to use the previous successful dataset, or that no dataset is loaded.

### 5.4 Structured data storage

#### FR-DAT-01 — Store records in a relational model

| Field     | Value                                                                                                            |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                             |
| PID trace | 3.1 Data processing and storage                                                                                  |
| Actors    | System, used by both user actors                                                                                 |
| Statement | The system shall store imported records in PostgreSQL using the logical model defined in `docs/database/erd.md`. |

Acceptance criteria:

1. The production schema contains the source entities: customer records, orders, order items, payments, reviews, products, sellers, category translations and geolocation observations.
2. Primary keys and foreign keys match the audit candidate keys and observed relationships.
3. `orders.customer_id` is unique, reflecting the observed one-to-one customer-record relationship.
4. Geolocation observations use a derived application identifier because the source file has no reliable key.
5. Import metadata uses derived application tables identified as such in the ERD.

#### FR-DAT-02 — Preserve source relationships

| Field     | Value                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                         |
| PID trace | 3.1 preserve relationships between orders, customers, products, sellers, payments and reviews                                |
| Actors    | System                                                                                                                       |
| Statement | The system shall preserve the audited relationships among customers, orders, items, products, sellers, payments and reviews. |

Acceptance criteria:

1. Every stored order references one stored customer record.
2. Every stored item, payment and review references one stored order.
3. Every stored item references one stored product and one stored seller.
4. Orders without items, payments or reviews can be stored, because those absences occur in the source.
5. Products with a missing category can be stored.
6. Category translation is a lookup. Untranslated product categories remain stored.

#### FR-DAT-03 — Support grain-safe aggregation

| Field     | Value                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Priority  | Must                                                                                                                                                         |
| PID trace | 4. Incorrect joins or aggregation could produce misleading indicators; 5.1 duplicated totals                                                                 |
| Actors    | System                                                                                                                                                       |
| Statement | The system shall store child records at their source grains so that KPI queries can aggregate items, payments and reviews before combining them with orders. |

Acceptance criteria:

1. Merchandise value is stored on item rows, payment value on payment rows, and review score on review rows.
2. The schema does not store a copied order-level payment total on item rows, or a copied item price on payment rows.
3. Analytical queries documented in `docs/database/kpi-analytical-design.md` aggregate each child grain before joining.
4. A verification query that sums item price after a naive items-payments-reviews join is treated as an invalid KPI method.

### 5.5 Operational dashboard

#### FR-DSH-01 — Display operational KPIs

| Field     | Value                                                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Priority  | Must                                                                                                                                             |
| PID trace | 3.1 Operational dashboard                                                                                                                        |
| Actors    | Operations manager, Marketplace seller                                                                                                           |
| Statement | The system shall display an operational dashboard with order volume, order status, sales-related indicators and the documented operational KPIs. |

Acceptance criteria:

1. The dashboard shows total orders, delivered orders, cancelled orders, merchandise value, freight value, payment value, merchandise average order value, average delivery duration, late-delivery rate, on-time delivery rate and average review score.
2. Each KPI label states the measure and the population used.
3. Order counts are calculated from order rows, not from joined item, payment or review rows.
4. Merchandise value, freight value and payment value are shown as separate figures.
5. Delivery and review KPIs show the count of excluded orders beside the indicator.
6. If no successful import exists, the dashboard shows an empty state that directs the user to import data.

#### FR-DSH-02 — Filter the dashboard by date

| Field     | Value                                                                   |
| --------- | ----------------------------------------------------------------------- |
| Priority  | Must                                                                    |
| PID trace | 3.1 Operational dashboard with date-based filtering                     |
| Actors    | Operations manager, Marketplace seller                                  |
| Statement | The system shall filter dashboard KPIs by an order purchase-date range. |

Acceptance criteria:

1. The user can set a start date and an end date based on `order_purchase_timestamp`.
2. Applying the range recalculates every dashboard KPI for orders inside that range.
3. Clearing the range restores the full loaded period, which for the audited files runs from 2016-09-04 to 2018-10-17.
4. An end date earlier than the start date is rejected with a readable message.
5. The active date range remains visible while the dashboard is displayed.

### 5.6 Order analysis

#### FR-ORD-01 — Analyse order activity

| Field     | Value                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------ |
| Priority  | Must                                                                                                         |
| PID trace | 1. analysis of order activity; 3.1 Operational dashboard                                                     |
| Actors    | Operations manager, Marketplace seller                                                                       |
| Statement | The system shall provide an order-analysis view of volume, status, monetary measures and order-level detail. |

Acceptance criteria:

1. The view shows order counts by each of the eight source statuses, using the source spellings.
2. The view shows merchandise value, freight value and payment value for the current filters.
3. The view can list orders with identifier, status, purchase timestamp, customer state and order-level merchandise value.
4. Orders with no items show merchandise value as unavailable or zero according to the documented rule, and remain visible in order counts.
5. Filtering the order view updates both the summaries and the order list.

### 5.7 Delivery analysis

#### FR-DEL-01 — Analyse delivery performance

| Field     | Value                                                                                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                                                           |
| PID trace | 3.1 Delivery performance analysis                                                                                                                              |
| Actors    | Operations manager, Marketplace seller                                                                                                                         |
| Statement | The system shall calculate delivery duration, compare actual and estimated delivery dates, identify late deliveries and display delivery-performance patterns. |

Acceptance criteria:

1. Average delivery duration uses delivered orders that have both purchase and customer-delivery timestamps.
2. The eight delivered orders missing `order_delivered_customer_date` are excluded from duration, late and on-time calculations and reported separately.
3. Late delivery means the customer-delivery calendar date is later than the estimated calendar date.
4. On-time and late rates use the same eligible delivered population and sum to 100 percent of that population.
5. The view shows late-delivery counts and rates by purchase month or customer state when those breakdowns are requested.
6. Carrier handover date is displayed as an order attribute and is not used as a substitute for customer delivery date.

### 5.8 Seller comparisons

#### FR-SEL-01 — Compare seller performance

| Field     | Value                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                         |
| PID trace | 3.1 Seller and product analysis                                                                                              |
| Actors    | Operations manager, Marketplace seller                                                                                       |
| Statement | The system shall compare sellers using item volume, merchandise value, freight and documented delivery or review indicators. |

Acceptance criteria:

1. Seller merchandise value and freight are summed from item rows for that `seller_id`.
2. A multi-seller order contributes each item to its own seller and is not assigned wholly to one seller.
3. The comparison can rank or sort sellers by item count, merchandise value or freight.
4. Seller review score uses only single-seller orders and states that rule on the screen.
5. The 1,278 audited multi-seller orders remain visible in marketplace totals and are excluded from seller review attribution.
6. Seller state can be used as a filter or grouping attribute.

#### FR-SEL-02 — Support the seller analysis scenario

| Field     | Value                                                                                 |
| --------- | ------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                  |
| PID trace | 1. intended users include marketplace sellers                                         |
| Actors    | Marketplace seller                                                                    |
| Statement | The system shall allow the user to restrict seller analysis to one seller identifier. |

Acceptance criteria:

1. The seller view accepts a `seller_id` selection from the loaded sellers.
2. After selection, item counts, merchandise value and freight refer to that seller only.
3. Marketplace-wide dashboard totals remain available without the seller restriction.
4. The selected seller identifier remains visible while the restricted view is open.

### 5.9 Product-category analysis

#### FR-CAT-01 — Analyse product categories

| Field     | Value                                                                                                |
| --------- | ---------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                 |
| PID trace | 3.1 Seller and product analysis                                                                      |
| Actors    | Operations manager, Marketplace seller                                                               |
| Statement | The system shall summarise product categories using item counts, merchandise value and order counts. |

Acceptance criteria:

1. Category merchandise value is summed from item rows joined to products.
2. The English category name is shown when a translation exists.
3. Products with no category appear in an explicit `missing` group.
4. The untranslated categories `pc_gamer` and `portateis_cozinha_e_preparadores_de_alimentos` remain visible under their source names.
5. Category totals are calculated without joining payments or reviews to item rows.
6. The view can be filtered by the same purchase-date range used on the dashboard.

### 5.10 Customer review analysis

#### FR-REV-01 — Analyse customer reviews

| Field     | Value                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                        |
| PID trace | 1. customer evaluations examined alongside delivery; intended review analysis in project README and O4 operational analysis |
| Actors    | Operations manager, Marketplace seller                                                                                      |
| Statement | The system shall analyse customer review scores and their relationship to orders and delivery outcomes.                     |

Acceptance criteria:

1. The review view shows average order-level score using the latest-review rule.
2. The review view shows the distribution of scores from 1 to 5 and states whether the distribution is order-level or review-level.
3. Orders with no review are excluded from averages and reported as unreviewed.
4. Missing comment text does not remove a review from score analysis.
5. The view can compare average scores for on-time and late delivered orders in the eligible delivery population.
6. `review_id` is not treated as a unique review key.

### 5.11 Interactive filtering

#### FR-FLT-01 — Filter analytical views

| Field     | Value                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                        |
| PID trace | 3.1 Decision-support reporting: interactive filtering                                                                       |
| Actors    | Operations manager, Marketplace seller                                                                                      |
| Statement | The system shall provide interactive filters that apply consistently to the relevant dashboard, analysis views and reports. |

Acceptance criteria:

1. The user can filter by purchase-date range and order status.
2. Order, delivery and review views also accept customer state.
3. Seller views accept seller identifier and seller state.
4. Category views accept category.
5. Changing a filter refreshes the visible KPIs, charts and tables for that view.
6. Active filters are visible and can be cleared.
7. Filter values that match no rows produce an empty-result state rather than an error.

### 5.12 Decision-support reports

#### FR-RPT-01 — Provide operational reports

| Field     | Value                                                                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Priority  | Must                                                                                                                                                       |
| PID trace | 3.1 Decision-support reporting                                                                                                                             |
| Actors    | Operations manager, Marketplace seller                                                                                                                     |
| Statement | The system shall provide clear operational summaries and comparisons that help the user investigate order, delivery, seller, category and review patterns. |

Acceptance criteria:

1. The reports area can produce an order summary, a delivery summary, a seller comparison, a category summary and a review summary for the active filters.
2. Each report states the date range, filters, measure definitions and exclusion counts used.
3. A delivery report identifies late-delivery volume and rate for the eligible population.
4. A seller report compares sellers without assigning multi-seller orders wholly to one seller.
5. Reports use the same KPI definitions as the dashboard.

#### FR-RPT-02 — Show data-quality exceptions used in decisions

| Field     | Value                                                                             |
| --------- | --------------------------------------------------------------------------------- |
| Priority  | Should                                                                            |
| PID trace | 3.1 identify missing or inconsistent values; 4. documented exclusion rules        |
| Actors    | Operations manager, Marketplace seller                                            |
| Statement | The system shall list the data-quality exceptions that affect KPI interpretation. |

Acceptance criteria:

1. The user can open counts for delivered orders missing a customer delivery date, orders without items, orders without payments, orders without reviews, uncategorised products and untranslated categories.
2. Each exception list states whether the rows were excluded from a named KPI.
3. Exception counts for the unfiltered audited dataset match the audit figures where those figures are defined.

#### FR-RPT-03 — Export a report table

| Field     | Value                                                  |
| --------- | ------------------------------------------------------ |
| Priority  | Could                                                  |
| PID trace | 3.1 clear summaries; optional reporting enhancement    |
| Actors    | Operations manager, Marketplace seller                 |
| Statement | The system may export the current report table as CSV. |

Acceptance criteria:

1. If implemented, the exported file contains the same rows and filters as the on-screen table.
2. Export is reduced before Must reporting if the schedule slips.

## 6. Out of scope

The following functions are outside the agreed prototype:

- Placing orders, taking payments or managing live deliveries
- User registration, login, roles and organisation administration
- Creating, editing or deleting operational transactions as a CRUD business system
- Forecasting, machine learning, chatbots and other advanced AI features
- Email or in-app alerting
- Live marketplace integrations
- Production certification or processing of live sensitive customer data

## 7. Trace to PID functional scope

| PID functional scope          | Requirements                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------- |
| Data import and validation    | FR-IMP-01, FR-IMP-02, FR-IMP-03, FR-IMP-04, FR-VAL-01, FR-VAL-02, FR-VAL-03, FR-IMP-06, FR-IMP-07 |
| Data processing and storage   | FR-IMP-02, FR-DAT-01, FR-DAT-02, FR-DAT-03                                                        |
| Operational dashboard         | FR-DSH-01, FR-DSH-02, FR-ORD-01                                                                   |
| Delivery performance analysis | FR-DEL-01                                                                                         |
| Seller and product analysis   | FR-SEL-01, FR-SEL-02, FR-CAT-01                                                                   |
| Decision-support reporting    | FR-FLT-01, FR-RPT-01, FR-RPT-02, FR-REV-01                                                        |
| Optional configurable import  | FR-IMP-05                                                                                         |
