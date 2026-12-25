# Database design

## 1. Purpose

This document defines the CommerceIQ conceptual model, logical ERD, keys, cardinalities, integrity rules and normalisation decisions.

The design follows the completed Olist audit. Source fields are taken from `docs/database/data-dictionary.md`. Fields that do not exist in the source files are marked as derived application fields.

Diagram sources:

- Conceptual model: `docs/database/diagrams/conceptual-erd.mmd`
- Logical ERD: `docs/database/diagrams/logical-erd.puml`

The temporary profiling schema `olist_audit` is not the production model.

## 2. Conceptual data model

CommerceIQ stores historical marketplace transactions for analysis. The principal concepts are:

| Concept                 | Meaning in the source                                                 |
| ----------------------- | --------------------------------------------------------------------- |
| Customer record         | The customer row attached to one order                                |
| Repeating buyer         | The person identified by `customer_unique_id` across customer records |
| Order                   | One marketplace order with status and timestamps                      |
| Order item              | One product-seller line on an order, with price and freight           |
| Product                 | One catalogue product and its category attributes                     |
| Seller                  | One marketplace seller and location attributes                        |
| Payment                 | One payment sequence on an order                                      |
| Review                  | One review of an order                                                |
| Category translation    | Portuguese-to-English category lookup                                 |
| Geolocation observation | One coordinate observation for a zip prefix                           |

```mermaid
erDiagram
    CUSTOMER_RECORD ||--|| ORDER : places
    ORDER ||--o{ ORDER_ITEM : contains
    ORDER ||--o{ PAYMENT : receives
    ORDER ||--o{ REVIEW : receives
    PRODUCT ||--o{ ORDER_ITEM : sold_as
    SELLER ||--o{ ORDER_ITEM : fulfils
    CATEGORY_TRANSLATION |o--o{ PRODUCT : translates
    GEOLOCATION_OBSERVATION }o--o{ CUSTOMER_RECORD : zip_prefix_lookup
    GEOLOCATION_OBSERVATION }o--o{ SELLER : zip_prefix_lookup
```

### 2.1 Correction to the preliminary PID model

The PID preliminary model expected one customer to many orders. The audit found that `customer_id` is unique in both the customers file and the orders file, and the two files join one-to-one. Repeat purchasing is represented by `customer_unique_id`, which has 96,096 distinct values across 99,441 customer records.

The production model therefore keeps the source grain:

- `customers.customer_id` identifies the order customer record
- `customers.customer_unique_id` identifies the repeating buyer
- No separate buyer table is required for the agreed KPIs

## 3. Logical ERD

```mermaid
erDiagram
    customers ||--|| orders : customer_id
    orders ||--o{ order_items : order_id
    orders ||--o{ order_payments : order_id
    orders ||--o{ order_reviews : order_id
    products ||--o{ order_items : product_id
    sellers ||--o{ order_items : seller_id
    product_category_translations |o--o{ products : product_category_name
    import_batches ||--o{ import_file_results : import_batch_id
    import_batches ||--o{ import_issues : import_batch_id
    import_batches ||--o{ import_warning_counts : import_batch_id
```

Geolocation observations are stored and are omitted from the enforced-relationship diagram because zip-prefix joins are many-to-many and are not used as foreign keys.

## 4. Entity definitions

Types below are logical PostgreSQL types. Source column names are preserved.

### 4.1 `customers`

Grain: one customer record per order.  
Primary key: `customer_id`

| Column                     | Type | Null | Source |
| -------------------------- | ---- | ---- | ------ |
| `customer_id`              | text | No   | Yes    |
| `customer_unique_id`       | text | No   | Yes    |
| `customer_zip_code_prefix` | text | No   | Yes    |
| `customer_city`            | text | No   | Yes    |
| `customer_state`           | text | No   | Yes    |

Index: `customer_unique_id` for repeating-buyer lookup.

### 4.2 `orders`

Grain: one order.  
Primary key: `order_id`  
Foreign key: `customer_id` → `customers.customer_id`  
Unique: `customer_id`

| Column                          | Type      | Null | Source |
| ------------------------------- | --------- | ---- | ------ |
| `order_id`                      | text      | No   | Yes    |
| `customer_id`                   | text      | No   | Yes    |
| `order_status`                  | text      | No   | Yes    |
| `order_purchase_timestamp`      | timestamp | No   | Yes    |
| `order_approved_at`             | timestamp | Yes  | Yes    |
| `order_delivered_carrier_date`  | timestamp | Yes  | Yes    |
| `order_delivered_customer_date` | timestamp | Yes  | Yes    |
| `order_estimated_delivery_date` | timestamp | No   | Yes    |

Allowed status values: `delivered`, `shipped`, `canceled`, `unavailable`, `invoiced`, `processing`, `created`, `approved`.

### 4.3 `order_items`

Grain: one item sequence within an order.  
Primary key: `(order_id, order_item_id)`  
Foreign keys: `order_id` → `orders.order_id`; `product_id` → `products.product_id`; `seller_id` → `sellers.seller_id`

| Column                | Type          | Null | Source |
| --------------------- | ------------- | ---- | ------ |
| `order_id`            | text          | No   | Yes    |
| `order_item_id`       | integer       | No   | Yes    |
| `product_id`          | text          | No   | Yes    |
| `seller_id`           | text          | No   | Yes    |
| `shipping_limit_date` | timestamp     | No   | Yes    |
| `price`               | numeric(12,2) | No   | Yes    |
| `freight_value`       | numeric(12,2) | No   | Yes    |

### 4.4 `order_payments`

Grain: one payment sequence within an order.  
Primary key: `(order_id, payment_sequential)`  
Foreign key: `order_id` → `orders.order_id`

| Column                 | Type          | Null | Source |
| ---------------------- | ------------- | ---- | ------ |
| `order_id`             | text          | No   | Yes    |
| `payment_sequential`   | integer       | No   | Yes    |
| `payment_type`         | text          | No   | Yes    |
| `payment_installments` | integer       | No   | Yes    |
| `payment_value`        | numeric(12,2) | No   | Yes    |

### 4.5 `order_reviews`

Grain: one review-order pair.  
Primary key: `(review_id, order_id)`  
Foreign key: `order_id` → `orders.order_id`

| Column                    | Type      | Null | Source |
| ------------------------- | --------- | ---- | ------ |
| `review_id`               | text      | No   | Yes    |
| `order_id`                | text      | No   | Yes    |
| `review_score`            | integer   | No   | Yes    |
| `review_comment_title`    | text      | Yes  | Yes    |
| `review_comment_message`  | text      | Yes  | Yes    |
| `review_creation_date`    | timestamp | No   | Yes    |
| `review_answer_timestamp` | timestamp | No   | Yes    |

`review_id` alone is not a primary key. The audit found 789 review identifiers on more than one order.

### 4.6 `products`

Grain: one product.  
Primary key: `product_id`

| Column                       | Type    | Null | Source |
| ---------------------------- | ------- | ---- | ------ |
| `product_id`                 | text    | No   | Yes    |
| `product_category_name`      | text    | Yes  | Yes    |
| `product_name_lenght`        | integer | Yes  | Yes    |
| `product_description_lenght` | integer | Yes  | Yes    |
| `product_photos_qty`         | integer | Yes  | Yes    |
| `product_weight_g`           | integer | Yes  | Yes    |
| `product_length_cm`          | integer | Yes  | Yes    |
| `product_height_cm`          | integer | Yes  | Yes    |
| `product_width_cm`           | integer | Yes  | Yes    |

### 4.7 `sellers`

Grain: one seller.  
Primary key: `seller_id`

| Column                   | Type | Null | Source |
| ------------------------ | ---- | ---- | ------ |
| `seller_id`              | text | No   | Yes    |
| `seller_zip_code_prefix` | text | No   | Yes    |
| `seller_city`            | text | No   | Yes    |
| `seller_state`           | text | No   | Yes    |

### 4.8 `product_category_translations`

Grain: one Portuguese category name.  
Primary key: `product_category_name`

| Column                          | Type | Null | Source |
| ------------------------------- | ---- | ---- | ------ |
| `product_category_name`         | text | No   | Yes    |
| `product_category_name_english` | text | No   | Yes    |

### 4.9 `geolocation_observations`

Grain: one source geolocation row.  
Primary key: `geolocation_observation_id` — derived application field

| Column                        | Type            | Null | Source  |
| ----------------------------- | --------------- | ---- | ------- |
| `geolocation_observation_id`  | bigint identity | No   | Derived |
| `geolocation_zip_code_prefix` | text            | No   | Yes     |
| `geolocation_lat`             | numeric         | No   | Yes     |
| `geolocation_lng`             | numeric         | No   | Yes     |
| `geolocation_city`            | text            | No   | Yes     |
| `geolocation_state`           | text            | No   | Yes     |

The source file has no reliable key. Exact duplicate rows are retained so that the stored count can match the audited 1,000,163 rows.

### 4.10 Derived application tables

These tables support import summaries. They are not Olist source entities.

#### `import_batches`

Primary key: `import_batch_id` uuid

| Column             | Type      | Purpose                                      |
| ------------------ | --------- | -------------------------------------------- |
| `import_batch_id`  | uuid      | Batch identifier                             |
| `status`           | text      | `running`, `succeeded` or `failed`           |
| `source_mode`      | text      | `upload` or `local_directory`                |
| `started_at`       | timestamp | Start time                                   |
| `finished_at`      | timestamp | Finish time                                  |
| `is_active`        | boolean   | Marks the dataset currently used by analysis |
| `elapsed_ms`       | integer   | Import duration                              |
| `error_count`      | integer   | Blocking error total                         |
| `warning_count`    | integer   | Overall warning total                        |
| `current_step`     | text      | Current import step                          |
| `progress_percent` | integer   | Import progress                              |

#### `import_file_results`

Primary key: `import_file_result_id` uuid  
Foreign key: `import_batch_id` → `import_batches.import_batch_id`

| Column          | Type    | Purpose              |
| --------------- | ------- | -------------------- |
| `file_name`     | text    | Source file          |
| `rows_read`     | integer | Parsed rows          |
| `rows_stored`   | integer | Rows written         |
| `rows_rejected` | integer | Rows rejected        |
| `warning_count` | integer | File-level warnings  |

#### `import_issues`

Primary key: `import_issue_id` uuid  
Foreign key: `import_batch_id` → `import_batches.import_batch_id`

| Column              | Type    | Purpose                 |
| ------------------- | ------- | ----------------------- |
| `file_name`         | text    | Source file             |
| `source_row_number` | integer | CSV row where available |
| `field_name`        | text    | Field where available   |
| `severity`          | text    | `error` or `warning`    |
| `rule_code`         | text    | Stable rule identifier  |
| `message`           | text    | Readable explanation    |

Warning samples stored in `import_issues` are capped at 20 rows per rule. Complete type totals are stored separately so that capped samples do not under-count warnings.

#### `import_warning_counts`

Primary key: `import_warning_count_id` uuid  
Foreign key: `import_batch_id` → `import_batches.import_batch_id`  
Unique: `(import_batch_id, rule_code)`

| Column                    | Type    | Purpose                          |
| ------------------------- | ------- | -------------------------------- |
| `import_warning_count_id` | uuid    | Warning-count row identifier     |
| `import_batch_id`         | uuid    | Import batch                     |
| `rule_code`               | text    | Stable warning rule identifier   |
| `warning_count`           | integer | Complete count for that rule     |

## 5. Cardinalities

| Relationship                           | Cardinality  | Audit evidence                                                                    |
| -------------------------------------- | ------------ | --------------------------------------------------------------------------------- |
| Customer record to order               | 1 to 1       | 99,441 customers, 99,441 orders, unique `customer_id` on both sides               |
| Repeating buyer to customer records    | 1 to many    | 96,096 `customer_unique_id` values                                                |
| Order to order items                   | 1 to 0..many | 98,666 orders have items; 775 have none; maximum 21 items                         |
| Order to payments                      | 1 to 0..many | 99,440 orders have payments; 1 delivered order has none; maximum 29 payments      |
| Order to reviews                       | 1 to 0..many | 98,673 orders have reviews; 768 have none; 547 have more than one; maximum 3      |
| Product to order items                 | 1 to many    | Every product appears in at least one item                                        |
| Seller to order items                  | 1 to many    | Every seller appears in at least one item; 1,278 orders have more than one seller |
| Category translation to products       | 0..1 to many | 610 products have no category; two categories have no translation                 |
| Zip prefix to geolocation observations | many to many | Many observations per zip; some customer and seller zips have no observation      |
| Import batch to file results           | 1 to many    | Derived                                                                           |
| Import batch to issues                 | 1 to many    | Derived                                                                           |
| Import batch to warning counts         | 1 to many    | Derived; one row per warning rule on the batch                                    |

Optional children are stored as absence of rows. The model does not invent placeholder item, payment or review records.

## 6. Referential integrity rules

| Rule                                                              | Enforcement                                                                                                                                                   |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every order references one customer record                        | Foreign key and unique `orders.customer_id`                                                                                                                   |
| Every item, payment and review references one order               | Foreign keys                                                                                                                                                  |
| Every item references one product and one seller                  | Foreign keys                                                                                                                                                  |
| Orders may have zero items, payments or reviews                   | No minimum-child constraint                                                                                                                                   |
| Products may have a null category                                 | Nullable `product_category_name`                                                                                                                              |
| Untranslated categories remain valid products                     | No foreign key from `products.product_category_name` to translations                                                                                          |
| Customer and seller zip prefixes do not require a geolocation row | No geolocation foreign key                                                                                                                                    |
| Review uniqueness is `(review_id, order_id)`                      | Composite primary key                                                                                                                                         |
| Payment values, prices and freight cannot be negative             | Check constraints                                                                                                                                             |
| Review scores must be integers from 1 to 5                        | Check constraint                                                                                                                                              |
| At most one import batch is active                                | Partial unique index on `is_active = true`                                                                                                                    |
| Delete behaviour                                                  | Restrict deletes of parent analytical rows while children exist. Replacement import truncates or deletes in child-to-parent order inside the load transaction |

Category translation is a lookup used by reporting queries. Leaving it unconstrained allows the two untranslated source categories to load.

## 7. Normalisation considerations

The source files are already close to third normal form. The production model keeps that structure.

| Decision                                                               | Reason                                                             |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Keep customers, orders, items, payments and reviews in separate tables | Each file has a different grain                                    |
| Keep price and freight on item rows                                    | Those values belong to the item, not the order header              |
| Keep payment value on payment rows                                     | An order can have several payments                                 |
| Keep review score on review rows                                       | An order can have several reviews                                  |
| Keep category name on products and translation in a lookup             | Translation is a separate source file                              |
| Keep city and state on customers and sellers                           | Those attributes are complete in the source files                  |
| Store geolocation separately                                           | Zip prefix is not a unique location key                            |
| Do not store merchandise totals on `orders`                            | A stored copy would duplicate item facts and could drift           |
| Do not copy payment totals onto item rows                              | That would mix grains                                              |
| Use query-time aggregation or SQL views for order-level measures       | Views can expose derived order value without changing source grain |

SQL views implemented for analysis, all derived:

- `order_merchandise`: one row per order with `SUM(price)` and `SUM(freight_value)`
- `order_payment_totals`: one row per order with `SUM(payment_value)`
- `order_review_scores`: one row per reviewed order using the latest-review rule
- `order_seller_counts`: one row per order with distinct seller count

These views support grain-safe KPIs. They do not replace the source tables.

Zip prefixes remain text. Treating them as integers would drop leading zeros.

## 8. Preventing incorrect aggregation and duplicated financial totals

The audit showed that a naive join of orders, items, payments and reviews produced 117,329 rows for 97,916 orders. Summing `price`, `payment_value` or `review_score` after that join would duplicate totals.

The model prevents that in four ways.

1. **Grain separation.** Merchandise value lives only on `order_items.price`. Freight lives only on `order_items.freight_value`. Amount paid lives only on `order_payments.payment_value`. Review score lives only on `order_reviews.review_score`.
2. **Child-first aggregation.** Order-level merchandise, payment and review measures are calculated by aggregating or selecting within one child table before any join to another child table.
3. **Distinct order counts.** Order volume uses `orders.order_id` directly. Counts never use joined item, payment or review rows.
4. **Separate monetary KPIs.** Dashboard and reports show merchandise value, freight value and payment value as different figures. Payment value is not treated as merchandise value. The audit totals before status filters remain distinct: item price 13,591,643.70, freight 2,251,909.54, payment value 16,008,872.12.

Safe pattern:

1. Aggregate items to order grain for merchandise, freight and seller allocation.
2. Aggregate payments to order grain for amount paid.
3. Reduce reviews to the documented order-level rule.
4. Join those order-level results to `orders`.

Seller and category sales follow the item grain. They are not calculated after joining payments or reviews.

## 9. Orders, items, payments and reviews

These four entities need particular care.

### Orders

`orders` is the hub for status, purchase date and delivery timestamps. Delivery KPIs are order-level and must not join items or payments before averaging or classifying lateness.

### Order items

Items carry the only seller and product references. Seller performance starts here. An order with items from two sellers contributes to both sellers through its item rows. The order itself is not copied onto each seller as a whole-order sale.

### Payments

Payments are independent of items. An order can have several payments, including vouchers. Payment totals are summed by `order_id` first. Zero payment values are retained. The delivered order with no payment remains stored and is excluded from payment-based averages.

### Reviews

Reviews are independent of items and payments. `review_id` can repeat across orders, so the composite key is required. Average review score uses the latest review per order, then averages those order scores. A review-row average is a different measure and is labelled as such when shown.

## 10. Load order

1. `product_category_translations`
2. `customers`
3. `sellers`
4. `products`
5. `orders`
6. `order_items`
7. `order_payments`
8. `order_reviews`
9. `geolocation_observations`

This order satisfies every enforced foreign key.

## 11. Integrity checks after the audited load

| Check                                       | Expected result |
| ------------------------------------------- | --------------- |
| `customers` rows                            | 99,441          |
| `orders` rows                               | 99,441          |
| `order_items` rows                          | 112,650         |
| `order_payments` rows                       | 103,886         |
| `order_reviews` rows                        | 99,224          |
| `products` rows                             | 32,951          |
| `sellers` rows                              | 3,095           |
| `product_category_translations` rows        | 71              |
| `geolocation_observations` rows             | 1,000,163       |
| Orders missing a customer                   | 0               |
| Items, payments or reviews missing an order | 0               |
| Items missing a product or seller           | 0               |
| Orders with duplicate `customer_id`         | 0               |
