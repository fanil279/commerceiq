# Use-case model

## 1. Purpose

This model identifies the CommerceIQ actors and use cases for the intended operational-manager and seller scenarios.

The prototype has no login, registration or role administration. Both actors use the same analytical workspace. The seller scenario is represented by a seller-restriction use case.

Diagram source: `docs/architecture/diagrams/use-cases.puml`

## 2. Actors

| Actor              | Description                                                                        | Goals                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Operations manager | Intended user who monitors marketplace operations from historical transaction data | Import data, view KPIs, compare sellers and categories, investigate delivery and reviews, and read decision-support reports |
| Marketplace seller | Intended user who needs seller-level operational evidence                          | Use the same analysis views and restrict seller results to one seller identifier                                            |

CommerceIQ is the system boundary. PostgreSQL and the CSV files are supporting systems inside the import and query flow; they are not human actors.

## 3. Use cases

| ID    | Use case                         | Primary actors                         | Summary                                                                                       | Related requirements                                  |
| ----- | -------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| UC-01 | Import Olist dataset             | Operations manager, Marketplace seller | Upload or locally import the nine CSV files and start validation and storage                  | FR-IMP-01, FR-IMP-02, FR-IMP-04, FR-VAL-01, FR-VAL-02 |
| UC-02 | Review import summary and errors | Operations manager, Marketplace seller | Inspect row counts, warnings, blocking errors and whether the previous dataset remains active | FR-IMP-06, FR-IMP-07, FR-VAL-03                       |
| UC-03 | View operational dashboard       | Operations manager, Marketplace seller | View order, sales, delivery and review KPIs for the active date range                         | FR-DSH-01, FR-DSH-02                                  |
| UC-04 | Analyse orders                   | Operations manager, Marketplace seller | Inspect status mix, monetary measures and order-level rows                                    | FR-ORD-01                                             |
| UC-05 | Analyse delivery performance     | Operations manager, Marketplace seller | Review duration, late and on-time outcomes and delivery patterns                              | FR-DEL-01                                             |
| UC-06 | Compare sellers                  | Operations manager, Marketplace seller | Compare sellers by item volume, merchandise value, freight and documented review rules        | FR-SEL-01                                             |
| UC-07 | Analyse product categories       | Operations manager, Marketplace seller | Summarise categories, including missing and untranslated groups                               | FR-CAT-01                                             |
| UC-08 | Analyse customer reviews         | Operations manager, Marketplace seller | Review score averages, distributions and delivery comparison                                  | FR-REV-01                                             |
| UC-09 | Apply interactive filters        | Operations manager, Marketplace seller | Set date, status, state, seller or category filters on the current view                       | FR-FLT-01, FR-DSH-02                                  |
| UC-10 | Review decision-support reports  | Operations manager, Marketplace seller | Read summaries and comparisons that state filters, definitions and exclusions                 | FR-RPT-01                                             |
| UC-11 | Restrict analysis to one seller  | Marketplace seller                     | Limit seller measures to one `seller_id`                                                      | FR-SEL-02                                             |
| UC-12 | Inspect data-quality exceptions  | Operations manager, Marketplace seller | Review excluded or incomplete records that affect interpretation                              | FR-RPT-02, FR-VAL-03                                  |

## 4. Relationships

| Relationship                           | Meaning                                                      |
| -------------------------------------- | ------------------------------------------------------------ |
| UC-02 includes UC-01                   | A summary is produced for an import attempt.                 |
| UC-03 to UC-08 and UC-10 include UC-09 | Analytical views use interactive filters.                    |
| UC-11 extends UC-06                    | Seller restriction is an optional path on seller comparison. |
| UC-12 supports UC-03, UC-05 and UC-08  | Exception counts explain KPI exclusions.                     |

## 5. Main scenarios

### 5.1 Operations manager: late-delivery investigation

1. The manager imports the Olist files and confirms a successful summary.
2. The manager opens the dashboard for a purchase-date range.
3. The manager opens delivery analysis and notes the late-delivery rate and excluded delivered orders.
4. The manager filters by customer state and compares late-delivery patterns.
5. The manager opens the delivery report and the review comparison for late and on-time orders.

### 5.2 Marketplace seller: seller performance review

1. The seller opens seller comparison after a successful import.
2. The seller selects one seller identifier.
3. The system shows that seller's item count, merchandise value and freight for the active filters.
4. The seller reviews the seller score rule, which uses single-seller orders only.
5. The seller returns to the marketplace dashboard without the seller restriction.

## 6. Preconditions and postconditions

| Use case       | Preconditions                                                 | Postconditions                                                                 |
| -------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| UC-01          | API and PostgreSQL are available; source files are accessible | An import attempt is recorded; a successful attempt becomes the active dataset |
| UC-03 to UC-10 | A successful dataset is loaded                                | The user sees results for the active filters, or an empty-result state         |
| UC-11          | Sellers are loaded                                            | Seller measures refer to the selected identifier                               |

## 7. Out of scope for use cases

The model excludes login, user administration, order creation, payment capture, live delivery updates, forecasting and notification management. Those behaviours are outside the agreed analytical scope.

## 8. Diagram

The PlantUML source is the formal UML use-case diagram. A Mermaid overview is included here for repository viewing.

```mermaid
flowchart LR
    manager[Operations manager]
    seller[Marketplace seller]

    subgraph CommerceIQ
      UC01[UC-01 Import dataset]
      UC02[UC-02 Review import summary]
      UC03[UC-03 View dashboard]
      UC04[UC-04 Analyse orders]
      UC05[UC-05 Analyse delivery]
      UC06[UC-06 Compare sellers]
      UC07[UC-07 Analyse categories]
      UC08[UC-08 Analyse reviews]
      UC09[UC-09 Apply filters]
      UC10[UC-10 Review reports]
      UC11[UC-11 Restrict to one seller]
      UC12[UC-12 Inspect exceptions]
    end

    manager --> UC01
    manager --> UC03
    manager --> UC06
    manager --> UC10
    seller --> UC01
    seller --> UC06
    seller --> UC11
    seller --> UC10
    UC03 --> UC09
    UC06 --> UC09
    UC11 --> UC06
    UC02 --> UC01
```
