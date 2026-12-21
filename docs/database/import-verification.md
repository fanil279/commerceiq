# Import verification

This record documents the local import of the actual Olist files. Results were queried from PostgreSQL after the import completed. They were not assumed.

- First import batch: `deee5859-96e5-441c-9920-6631d30e7e38`, succeeded in 156,285 ms
- Replacement import batch: `736025f9-e174-444d-b073-b609232c6fcc`, succeeded in 198,553 ms
- Source mode: `local_directory`
- Active batch after replacement: `736025f9-e174-444d-b073-b609232c6fcc`
- Blocking errors: 0
- Rejected rows: 0

The first import loaded an empty database. The second import replaced that dataset after `confirmReplace=true`. Both completed with the source record counts below.

## Record counts

| Table                           | Source / audit count | Database count |
| ------------------------------- | -------------------: | -------------: |
| `customers`                     |               99,441 |         99,441 |
| `orders`                        |               99,441 |         99,441 |
| `order_items`                   |              112,650 |        112,650 |
| `order_payments`                |              103,886 |        103,886 |
| `order_reviews`                 |               99,224 |         99,224 |
| `products`                      |               32,951 |         32,951 |
| `sellers`                       |                3,095 |          3,095 |
| `product_category_translations` |                   71 |             71 |
| `geolocation_observations`      |            1,000,163 |      1,000,163 |

No source rows were excluded.

## Integrity checks

| Check                                           | Result |
| ----------------------------------------------- | ------ |
| Orders missing a customer                       | 0      |
| Customers missing an order                      | 0      |
| Items, payments or reviews missing an order     | 0      |
| Items missing a product or seller               | 0      |
| Duplicate `orders.customer_id`                  | 0      |
| Duplicate `(review_id, order_id)`               | 0      |
| Distinct `review_id` values                     | 98,410 |
| Orders without items                            | 775    |
| Orders without payments                         | 1      |
| Orders without reviews                          | 768    |
| Multi-seller orders                             | 1,278  |
| Products with missing category                  | 610    |
| Products with untranslated category             | 13     |
| Delivered orders missing customer delivery date | 8      |

## Monetary integrity

| Measure           |   Audit total | Database total |
| ----------------- | ------------: | -------------: |
| Item price sum    | 13,591,643.70 |  13,591,643.70 |
| Item freight sum  |  2,251,909.54 |   2,251,909.54 |
| Payment value sum | 16,008,872.12 |  16,008,872.12 |

`order_merchandise` and `order_payment_totals` returned the same totals.

Payment totals differed from item price plus freight by more than 0.05 in 260 orders, matching the audit.

An inner join of orders, items, payments and reviews produced 117,329 rows and 97,916 distinct orders, matching the audit join-risk check. A left join produced 119,143 rows because it retained orders that lack items, payments or reviews.

## Warnings recorded, not corrected

- 383 item rows with zero freight
- 9 payment rows with zero value
- 2 payment rows with zero instalments
- 610 products with missing category
- Untranslated categories `pc_gamer` and `portateis_cozinha_e_preparadores_de_alimentos`
- 789 reused `review_id` values
- 261,831 extra duplicate geolocation rows
- Missing optional order timestamps

## Source file preservation

SHA-256 hashes of the nine raw CSV files were unchanged after import.
