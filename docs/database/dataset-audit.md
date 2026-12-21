# Olist dataset audit

This audit inspects the original Brazilian E-Commerce Public Dataset by Olist before any production schema is designed.

- Source directory: `data/raw/olist/`
- Profiling command: `pnpm profile:olist`
- Machine-readable results: `docs/database/profiling-summary.json`
- SQL confirmation schema: `olist_audit` in the local PostgreSQL database
- Raw files were read only. SHA-256 hashes were unchanged after profiling.

Python and pandas were not used.

## Files inspected

| File                                    |   Records | Columns | Duplicate full rows | SHA-256                                                            |
| --------------------------------------- | --------: | ------: | ------------------: | ------------------------------------------------------------------ |
| `olist_customers_dataset.csv`           |    99,441 |       5 |                   0 | `983a422239e1712ded753b3bf9ecf47dc73f144d306029dcfa99e70a226883d2` |
| `olist_geolocation_dataset.csv`         | 1,000,163 |       5 |             261,831 | `b514f6fc991b9566aeba02aa5d67e2c3630f034b60a0e05aa0d082a3b66d88d6` |
| `olist_order_items_dataset.csv`         |   112,650 |       7 |                   0 | `0bc4d068c4fe38cbb01bd90e8746e3c613fe7b4baef75fab7b0e329701c3e279` |
| `olist_order_payments_dataset.csv`      |   103,886 |       5 |                   0 | `4f713964f2815dbbaa40b9488268c55aac3627bfce5aa96cf58d1f3616de3cc0` |
| `olist_order_reviews_dataset.csv`       |    99,224 |       7 |                   0 | `012b61c7593e34f51fa614efdf802b9c7056ce6aae5307ddb93236e7cfc797d7` |
| `olist_orders_dataset.csv`              |    99,441 |       8 |                   0 | `8df58ef3d2d7e9944010f7beecd9b75367f5588ec6e3c91cec19ae3345ef9ecf` |
| `olist_products_dataset.csv`            |    32,951 |       9 |                   0 | `3e6569628a17fbc75fd206ee357b59e20364b9afa90f5b6cd5b4d624c58aa9cc` |
| `olist_sellers_dataset.csv`             |     3,095 |       4 |                   0 | `1f643d2b950373b85735e7794b20986f528d7a000432e7c6f9bcbb44d0846a0e` |
| `product_category_name_translation.csv` |        71 |       2 |                   0 | `a81f0d1f27b27e7293f761bc79e3ce8f348ee39c4b3ed3e49bde38f478586278` |

SQL `COUNT(*)` checks on `olist_audit` matched these record counts.

## File-level findings

### Customers

Columns: `customer_id`, `customer_unique_id`, `customer_zip_code_prefix`, `customer_city`, `customer_state`.

- `customer_id` is unique and complete. It is the candidate primary key of this file.
- `customer_unique_id` has 96,096 distinct values and 2,997 identifiers that appear more than once.
- No missing values.
- Zip prefixes are stored as zero-padded strings such as `01003`. They must remain text. Treating them as integers would drop leading zeros.
- 27 state codes are present.

The customers file is at order-customer grain, not person grain. `customer_id` joins 1:1 to orders. `customer_unique_id` identifies the repeating customer.

### Geolocation

Columns: `geolocation_zip_code_prefix`, `geolocation_lat`, `geolocation_lng`, `geolocation_city`, `geolocation_state`.

- No missing values.
- 19,015 distinct zip prefixes across 1,000,163 rows.
- 17,972 zip prefixes appear more than once.
- 261,831 fully duplicate rows.
- 8,559 zip prefixes have more than one city/state pair.
- 31 rows fall outside a Brazil bounding box of latitude `[-34, 6]` and longitude `[-75, -32]`. Examples include coordinates in Europe and North America attached to Brazilian city and state names.

This file cannot be joined directly to customers or sellers without first reducing it to one row per zip prefix, or another documented grain.

### Orders

Columns: `order_id`, `customer_id`, `order_status`, `order_purchase_timestamp`, `order_approved_at`, `order_delivered_carrier_date`, `order_delivered_customer_date`, `order_estimated_delivery_date`.

- `order_id` is unique and complete.
- `customer_id` is also unique and complete, and every value matches a customers row.
- Purchase timestamps run from `2016-09-04 21:15:19` to `2018-10-17 17:30:18`.
- No invalid timestamp formats were found in the inspected date fields.
- Status counts:

| Status      | Orders |
| ----------- | -----: |
| delivered   | 96,478 |
| shipped     |  1,107 |
| canceled    |    625 |
| unavailable |    609 |
| invoiced    |    314 |
| processing  |    301 |
| created     |      5 |
| approved    |      2 |

Missing timestamps:

- `order_approved_at`: 160
- `order_delivered_carrier_date`: 1,783
- `order_delivered_customer_date`: 2,965
- `order_estimated_delivery_date`: 0
- `order_purchase_timestamp`: 0

These missing delivery dates are often consistent with non-delivered statuses. They are not automatically errors. Eight delivered orders still lack `order_delivered_customer_date`. Six non-delivered orders have a customer delivery timestamp.

### Order items

Columns: `order_id`, `order_item_id`, `product_id`, `seller_id`, `shipping_limit_date`, `price`, `freight_value`.

- 112,650 item rows covering 98,666 orders.
- Composite key `(order_id, order_item_id)` is unique.
- `order_item_id` is a sequence within the order, from 1 to 21.
- No missing values.
- No negative or zero `price` values. Observed range: 0.85 to 6,735.00.
- No negative `freight_value`. Observed range: 0.00 to 409.68.
- Every `product_id` and `seller_id` matches the products and sellers files.

775 orders have no item rows. Most of those orders are `unavailable` or `canceled`.

### Payments

Columns: `order_id`, `payment_sequential`, `payment_type`, `payment_installments`, `payment_value`.

- 103,886 payment rows covering 99,440 orders.
- Composite key `(order_id, payment_sequential)` is unique.
- Payment types: `credit_card` 76,795; `boleto` 19,784; `voucher` 5,775; `debit_card` 1,529; `not_defined` 3.
- `payment_installments` includes 0 in 2 credit-card rows. That is unexpected for an instalment count.
- 9 payment rows have `payment_value = 0`: 6 voucher and 3 `not_defined`.
- No negative payment values.
- One delivered order has no payment row: `bfbd0f9bdef84302105ad712db648a6c`.

### Reviews

Columns: `review_id`, `order_id`, `review_score`, `review_comment_title`, `review_comment_message`, `review_creation_date`, `review_answer_timestamp`.

- 99,224 review rows covering 98,673 orders.
- `review_id` is not unique: 98,410 distinct values, and 789 review identifiers appear on more than one order.
- `(review_id, order_id)` is unique.
- Scores are integers from 1 to 5 only.
- `review_comment_title` is missing in 87,658 rows.
- `review_comment_message` is missing in 58,274 rows.
- Missing comment text is a legitimate optional field, not a load error.
- 547 orders have more than one review. The maximum is 3 reviews per order.
- 768 orders have no review.

### Products

Columns: `product_id`, `product_category_name`, `product_name_lenght`, `product_description_lenght`, `product_photos_qty`, `product_weight_g`, `product_length_cm`, `product_height_cm`, `product_width_cm`.

- `product_id` is unique and complete.
- Source column names preserve the original spellings `product_name_lenght` and `product_description_lenght`.
- 610 products have no category, name length, description length or photo quantity.
- 2 products have no weight or dimensions: `09ff539a621711667c43eba6a3bd8466`, `5eb564652db742ff8f28759cd8d2652a`.
- 4 products have `product_weight_g = 0`.
- 73 distinct non-null category names.

### Sellers

Columns: `seller_id`, `seller_zip_code_prefix`, `seller_city`, `seller_state`.

- `seller_id` is unique and complete.
- No missing values.
- 23 state codes.
- One seller city is numeric text: seller `ceb7b4fb9401cd378de7886317ad1b47` has city `04482255`, state `RJ`, zip `22790`.

### Category translation

Columns: `product_category_name`, `product_category_name_english`.

- 71 rows.
- Both columns are unique and complete.
- Two product categories have no translation: `pc_gamer`, `portateis_cozinha_e_preparadores_de_alimentos`.

## Data-quality classification

### Genuine issues

- Duplicate geolocation rows and non-unique zip prefixes.
- Geolocation coordinates outside Brazil.
- `review_id` reused across orders.
- Products with missing category or physical attributes.
- Product weight of zero.
- Seller city stored as a numeric string.
- Two product categories without English translations.
- Two credit-card payments with zero instalments.
- One delivered order without a payment row.
- Eight delivered orders without a customer delivery timestamp.
- Six non-delivered orders with a customer delivery timestamp.
- Payment totals differ from item price plus freight by more than 0.05 in 260 orders.

### Legitimately optional or status-dependent fields

- Review comment title and message.
- Order approval and delivery timestamps for orders that have not reached those stages.
- Missing item rows for many unavailable or canceled orders.
- Missing reviews for some orders.

No source records were deleted, replaced or corrected.

## Profiling notes

- Zip prefixes were inferred as integers by the profiler because the values are numeric characters. The source files store them as zero-padded text, so the data dictionary treats them as strings.
- String min/max values are lexicographic, not numeric. Numeric min/max values are recorded separately where the field is numeric.
- Review comment fields remain strings even when a comment happens to contain digits.

## Reproducibility

Re-run:

```bash
pnpm db:up
pnpm profile:olist
```

The script reads `data/raw/olist/`, writes `docs/database/profiling-summary.json`, and recreates the temporary `olist_audit` schema. It does not modify the CSV files and does not create the production CommerceIQ schema.
