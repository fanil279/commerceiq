# Analytical SQL logic

This note records the SQL used by the CommerceIQ analytical API. The formulas follow `docs/database/kpi-definitions.md` and `docs/database/kpi-analytical-design.md`. Aggregation happens in PostgreSQL. The frontend only displays API results.

## Grain-safe building blocks

Child tables are reduced to order grain before they are combined with orders:

- `order_merchandise`: `SUM(price)`, `SUM(freight_value)` and item counts by `order_id`
- `order_payment_totals`: `SUM(payment_value)` by `order_id`
- `order_review_scores`: latest review per order, using `review_answer_timestamp`, then `review_creation_date`, then `review_id`
- `order_seller_counts`: distinct sellers per order

A query that sums `price` after joining items to payments or reviews is not used. Those joins multiply item rows.

## Common filters

Order-level queries start from `orders` and apply:

- purchase timestamp from the start date inclusive
- purchase timestamp before the day after the end date
- optional exact `order_status`
- optional customer state through `customers`
- optional seller identifier or seller state through `EXISTS` on `order_items`
- optional reporting category through `EXISTS` on items, products and translations

Seller, category and product predicates use `EXISTS` or item-level `WHERE` clauses. They do not join child rows into an order count.

When a seller or category filter is present, item-level sales measures also keep that restriction on `order_items`. Order counts still use the matching order set. This prevents a seller-filtered merchandise total from including other sellers' items on the same order.

## Dashboard and order KPIs

Total, delivered, cancelled and unavailable orders use `COUNT(*)` on `orders`. Cancelled means `order_status = 'canceled'` only.

Default merchandise and freight values sum item `price` and `freight_value` for delivered orders with items. If a status filter is supplied, that status becomes the sales population. Payment value sums `order_payment_totals` for the filtered orders and stays separate from merchandise value.

Merchandise average order value is delivered merchandise value divided by the delivered sales-order count.

## Delivery KPIs

Delivery duration, late-delivery rate and on-time delivery rate use delivered orders with a customer delivery date. The eight delivered orders missing that date are excluded.

Duration is the average of `(order_delivered_customer_date - order_purchase_timestamp)` in days, calculated as epoch seconds divided by 86,400.

Late delivery compares calendar dates:

```sql
order_delivered_customer_date::date > order_estimated_delivery_date::date
```

Delivery on the estimate date is on time. On-time and late rates use the same eligible population.

## Review KPIs

Average review score and the score distribution use `order_review_scores`, so each order contributes at most one latest review. Orders without a review are excluded from the average and counted separately.

## Seller KPIs

Seller item count, distinct orders, merchandise value and freight are aggregated from `order_items`. Seller review score uses latest order reviews and only single-seller orders:

```sql
SELECT order_id, MIN(seller_id) AS seller_id
FROM order_items
GROUP BY order_id
HAVING COUNT(DISTINCT seller_id) = 1
```

Multi-seller order reviews are not attributed to a seller.

## Category and product KPIs

Reporting category:

1. missing source category → `missing`
2. English translation when present
3. otherwise the source category name, including `pc_gamer` and `portateis_cozinha_e_preparadores_de_alimentos`

Item counts and sales measures are aggregated from item rows. Payments are not joined.

Category and product review scores use latest order reviews. Distinct `(category, order_id)` or `(product_id, order_id)` pairs are built first, then joined to `order_review_scores`. An order with items in two categories contributes its review once to each category.

## Independent verification anchors

Unfiltered checks against the imported Olist dataset:

| Measure                                | Independent SQL result |
| -------------------------------------- | ---------------------: |
| Total orders                           |                 99,441 |
| Delivered orders                       |                 96,478 |
| Cancelled orders                       |                    625 |
| Delivered merchandise value            |          13,221,498.11 |
| Delivered freight value                |           2,198,275.64 |
| Payment value                          |          16,008,872.12 |
| Eligible delivered orders              |                 96,470 |
| Late delivered orders                  |                  6,534 |
| On-time delivered orders               |                 89,936 |
| Delivered orders missing customer date |                      8 |
| Average delivery days                  |     12.558217098051975 |
| Average latest review score            |     4.0863863468223324 |
| Unreviewed orders                      |                    768 |
| Multi-seller orders                    |                  1,278 |

A naive delivered-item join to `order_payments` produced merchandise value `13,813,828.71` on the same dataset, compared with the grain-safe delivered merchandise total `13,221,498.11`. Analytical queries therefore keep payments out of item aggregations.

These anchors are verification evidence for the loaded dataset. API responses remain the source used by the application.
