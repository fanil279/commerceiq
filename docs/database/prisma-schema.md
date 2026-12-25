# Prisma schema

The production schema is defined in `apps/api/prisma/schema.prisma` and applied with Prisma migrations.

## Source tables

| Prisma model                 | Table                           | Primary key                          |
| ---------------------------- | ------------------------------- | ------------------------------------ |
| `Customer`                   | `customers`                     | `customer_id`                        |
| `Order`                      | `orders`                        | `order_id`; unique `customer_id`     |
| `OrderItem`                  | `order_items`                   | `(order_id, order_item_id)`          |
| `OrderPayment`               | `order_payments`                | `(order_id, payment_sequential)`     |
| `OrderReview`                | `order_reviews`                 | `(review_id, order_id)`              |
| `Product`                    | `products`                      | `product_id`                         |
| `Seller`                     | `sellers`                       | `seller_id`                          |
| `ProductCategoryTranslation` | `product_category_translations` | `product_category_name`              |
| `GeolocationObservation`     | `geolocation_observations`      | derived `geolocation_observation_id` |

## Derived application tables

| Prisma model          | Table                    | Primary key                          |
| --------------------- | ------------------------ | ------------------------------------ |
| `ImportBatch`         | `import_batches`         | `import_batch_id`                    |
| `ImportFileResult`    | `import_file_results`    | `import_file_result_id`              |
| `ImportIssue`         | `import_issues`          | `import_issue_id`                    |
| `ImportWarningCount`  | `import_warning_counts`  | `import_warning_count_id`; unique `(import_batch_id, rule_code)` |

`error_count`, `warning_count`, `current_step`, `progress_percent` and file-level `warning_count` support import reporting. They are application fields, not Olist source columns. Warning samples in `import_issues` are capped at 20 rows per rule. Complete type totals are stored in `import_warning_counts`.

## Types and constraints

- Financial values use `DECIMAL(12,2)`.
- Source timestamps use `TIMESTAMP(0)` without time zone conversion.
- Zip prefixes remain `TEXT`.
- Review scores are constrained to 1–5.
- Prices, freight and payment values cannot be negative.
- Order status is constrained to the eight source values.
- Category translation is a lookup without a foreign key from products, so untranslated categories can load.
- Geolocation has no foreign key to customers or sellers.

## Derived views

- `order_merchandise`
- `order_payment_totals`
- `order_review_scores`
- `order_seller_counts`

These views keep KPI aggregation at the correct grain. They do not replace the source tables.

## Analytical indexes

In addition to the source-key indexes, orders have:

- `(order_status, order_purchase_timestamp)` for status and purchase-date filters
- `order_delivered_customer_date` for delivery eligibility checks

## Commands

```bash
pnpm prisma:generate
pnpm --filter @commerceiq/api exec prisma migrate deploy
pnpm prisma:studio
```
