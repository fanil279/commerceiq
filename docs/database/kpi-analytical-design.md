# KPI and analytical design

## 1. Purpose

This document turns the completed KPI definitions into query design for CommerceIQ. It specifies SQL aggregations, entities, grains, filters, date ranges, exclusion rules and expected outputs.

The formulas follow `docs/database/kpi-definitions.md` and the design decisions in `docs/requirements/functional-requirements.md`. They do not introduce measures that the source files cannot support.

Default date filter: `orders.order_purchase_timestamp` between the selected start date inclusive and end date inclusive. If no range is supplied, the full loaded period is used.

Default sales population for merchandise value, freight value and merchandise average order value: orders with `order_status = 'delivered'` and at least one item row.

## 2. Common filter pattern

Every analytical query starts from `orders` and applies:

```sql
WHERE order_purchase_timestamp >= :start_ts
  AND order_purchase_timestamp < :end_ts_exclusive
  AND (:status IS NULL OR order_status = :status)
  AND (:customer_state IS NULL OR customer_id IN (
        SELECT customer_id FROM customers WHERE customer_state = :customer_state
      ))
```

`:end_ts_exclusive` is the day after the selected end date, so a date-only filter includes the whole end day.

Seller and category views add their own predicates after the order set is chosen. Delivery views keep the same purchase-date range so that dashboard and delivery filters stay consistent.

## 3. Shared order-level aggregates

These derived aggregates are calculated before any cross-child join.

```sql
-- Merchandise and freight at order grain
SELECT order_id,
       SUM(price) AS merchandise_value,
       SUM(freight_value) AS freight_value,
       COUNT(*) AS item_count,
       COUNT(DISTINCT seller_id) AS seller_count
FROM order_items
GROUP BY order_id;

-- Payment value at order grain
SELECT order_id,
       SUM(payment_value) AS payment_value
FROM order_payments
GROUP BY order_id;

-- Latest review at order grain
SELECT DISTINCT ON (order_id)
       order_id,
       review_score,
       review_answer_timestamp,
       review_creation_date,
       review_id
FROM order_reviews
ORDER BY order_id,
         review_answer_timestamp DESC,
         review_creation_date DESC,
         review_id DESC;
```

## 4. KPI specifications

### 4.1 Total orders

| Item        | Design                                         |
| ----------- | ---------------------------------------------- |
| Entities    | `orders`                                       |
| Grain       | Order                                          |
| Aggregation | `COUNT(*)`                                     |
| Filters     | Date range, optional status and customer state |
| Exclusions  | None                                           |
| Output      | Integer count                                  |

```sql
SELECT COUNT(*) AS total_orders
FROM orders
WHERE /* common order filters */;
```

Unfiltered expected result for the audited files: 99,441.

### 4.2 Delivered orders

| Item        | Design                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------- |
| Entities    | `orders`                                                                                       |
| Grain       | Order                                                                                          |
| Aggregation | `COUNT(*)` where `order_status = 'delivered'`                                                  |
| Filters     | Date range and optional customer state                                                         |
| Exclusions  | Non-delivered statuses, including orders that have a delivery timestamp but a different status |
| Output      | Integer count                                                                                  |

Unfiltered expected result: 96,478.

### 4.3 Cancelled orders

| Item        | Design                                           |
| ----------- | ------------------------------------------------ |
| Entities    | `orders`                                         |
| Grain       | Order                                            |
| Aggregation | `COUNT(*)` where `order_status = 'canceled'`     |
| Filters     | Date range and optional customer state           |
| Exclusions  | `unavailable` remains a separate status count    |
| Output      | Integer count, plus a separate unavailable count |

Unfiltered expected results: cancelled 625; unavailable 609.

### 4.4 Merchandise value

| Item        | Design                                                                              |
| ----------- | ----------------------------------------------------------------------------------- |
| Entities    | `orders`, `order_items`                                                             |
| Grain       | Item, then order, then dataset                                                      |
| Aggregation | Sum of item `price` for delivered orders with items                                 |
| Filters     | Date range, optional customer state, seller or category when the view requires them |
| Exclusions  | Non-delivered orders; delivered orders with no items                                |
| Output      | Currency total                                                                      |

```sql
SELECT COALESCE(SUM(i.price), 0) AS merchandise_value
FROM orders o
JOIN order_items i ON i.order_id = o.order_id
WHERE o.order_status = 'delivered'
  AND /* common order filters */;
```

This query is safe because it joins only items to orders. It does not join payments or reviews.

### 4.5 Freight value

| Item        | Design                                                                             |
| ----------- | ---------------------------------------------------------------------------------- |
| Entities    | `orders`, `order_items`                                                            |
| Grain       | Item, then dataset                                                                 |
| Aggregation | Sum of item `freight_value` for the same delivered population as merchandise value |
| Filters     | Same as merchandise value                                                          |
| Exclusions  | Same as merchandise value                                                          |
| Output      | Currency total, labelled separately from merchandise value                         |

Zero freight remains included.

### 4.6 Payment value

| Item        | Design                                                                                        |
| ----------- | --------------------------------------------------------------------------------------------- |
| Entities    | `orders`, `order_payments`                                                                    |
| Grain       | Payment, then order, then dataset                                                             |
| Aggregation | Sum of order-level payment totals                                                             |
| Filters     | Date range, optional status and customer state                                                |
| Exclusions  | Orders with no payment row are omitted from the payment total and counted as missing payments |
| Output      | Currency total                                                                                |

```sql
SELECT COALESCE(SUM(p.payment_value), 0) AS payment_value
FROM orders o
JOIN (
    SELECT order_id, SUM(payment_value) AS payment_value
    FROM order_payments
    GROUP BY order_id
) p ON p.order_id = o.order_id
WHERE /* common order filters */;
```

Dashboard default payment population: all orders in the date range, so that payment mix can be inspected across statuses. Reports must label that population. Zero payment values remain included.

Unfiltered payment sum expected from the audit: 16,008,872.12.

### 4.7 Merchandise average order value

| Item        | Design                                                                             |
| ----------- | ---------------------------------------------------------------------------------- |
| Entities    | `orders`, `order_items`                                                            |
| Grain       | Order                                                                              |
| Aggregation | Sum of order merchandise value divided by the count of delivered orders with items |
| Filters     | Date range and optional customer state                                             |
| Exclusions  | Orders with no item rows                                                           |
| Output      | Currency average                                                                   |

```sql
SELECT SUM(m.merchandise_value) / COUNT(*) AS merchandise_aov
FROM orders o
JOIN (
    SELECT order_id, SUM(price) AS merchandise_value
    FROM order_items
    GROUP BY order_id
) m ON m.order_id = o.order_id
WHERE o.order_status = 'delivered'
  AND /* common order filters */;
```

Item-row `AVG(price)` is not average order value.

### 4.8 Average delivery duration

| Item        | Design                                                                                  |
| ----------- | --------------------------------------------------------------------------------------- |
| Entities    | `orders`                                                                                |
| Grain       | Order                                                                                   |
| Aggregation | Average of `order_delivered_customer_date - order_purchase_timestamp`                   |
| Filters     | Date range and optional customer state                                                  |
| Exclusions  | Orders that are not delivered; delivered orders missing `order_delivered_customer_date` |
| Output      | Average duration in days, plus eligible count and excluded delivered count              |

```sql
SELECT AVG(order_delivered_customer_date - order_purchase_timestamp) AS avg_delivery_interval,
       COUNT(*) AS eligible_orders
FROM orders
WHERE order_status = 'delivered'
  AND order_delivered_customer_date IS NOT NULL
  AND /* date and state filters */;
```

Unfiltered excluded delivered orders expected from the audit: 8. Carrier date is not used.

Duration is calculated from the recorded timestamps. The source files do not state a timezone, so no timezone conversion is applied.

### 4.9 Late-delivery rate

| Item        | Design                                                                         |
| ----------- | ------------------------------------------------------------------------------ |
| Entities    | `orders`                                                                       |
| Grain       | Order                                                                          |
| Aggregation | Late eligible delivered orders divided by eligible delivered orders            |
| Filters     | Date range and optional customer state                                         |
| Exclusions  | Non-delivered orders; delivered orders missing `order_delivered_customer_date` |
| Output      | Rate, late count, eligible count, excluded count                               |

```sql
SELECT COUNT(*) FILTER (
           WHERE order_delivered_customer_date::date > order_estimated_delivery_date::date
       )::numeric / COUNT(*) AS late_delivery_rate,
       COUNT(*) FILTER (
           WHERE order_delivered_customer_date::date > order_estimated_delivery_date::date
       ) AS late_orders,
       COUNT(*) AS eligible_orders
FROM orders
WHERE order_status = 'delivered'
  AND order_delivered_customer_date IS NOT NULL
  AND /* date and state filters */;
```

An order delivered on the estimated calendar date is not late. The audit timestamp comparison found 7,826 delivered orders after the estimate timestamp and 88,644 on or before it, among 96,470 delivered orders with the required timestamps. Implementation and evaluation must recompute those figures with the calendar-date rule before reporting.

### 4.10 On-time delivery rate

| Item        | Design                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------- |
| Entities    | `orders`                                                                                        |
| Grain       | Order                                                                                           |
| Aggregation | On-time eligible delivered orders divided by the same eligible population as late-delivery rate |
| Filters     | Same as late-delivery rate                                                                      |
| Exclusions  | Same as late-delivery rate                                                                      |
| Output      | Rate and on-time count                                                                          |

On-time means `order_delivered_customer_date::date <= order_estimated_delivery_date::date`. The two rates sum to 1 for the eligible population.

### 4.11 Seller performance

| Item        | Design                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| Entities    | `order_items`, `orders`, `sellers`, optionally `order_reviews`                                                  |
| Grain       | Item for sales measures; single-seller order for review measures                                                |
| Aggregation | Sum item count, merchandise value and freight by `seller_id`                                                    |
| Filters     | Date range, order status, seller identifier, seller state                                                       |
| Exclusions  | Review attribution excludes multi-seller orders                                                                 |
| Output      | One row per seller with item count, merchandise value, freight, distinct order count, and optional review score |

```sql
SELECT i.seller_id,
       COUNT(*) AS item_count,
       COUNT(DISTINCT i.order_id) AS order_count,
       SUM(i.price) AS merchandise_value,
       SUM(i.freight_value) AS freight_value
FROM order_items i
JOIN orders o ON o.order_id = i.order_id
JOIN sellers s ON s.seller_id = i.seller_id
WHERE o.order_status = 'delivered'
  AND /* date filters */
  AND (:seller_id IS NULL OR i.seller_id = :seller_id)
  AND (:seller_state IS NULL OR s.seller_state = :seller_state)
GROUP BY i.seller_id;
```

Seller review score:

```sql
SELECT i.seller_id,
       AVG(r.review_score) AS seller_review_score,
       COUNT(*) AS scored_orders
FROM (
    SELECT order_id, MIN(seller_id) AS seller_id
    FROM order_items
    GROUP BY order_id
    HAVING COUNT(DISTINCT seller_id) = 1
) i
JOIN order_review_scores r ON r.order_id = i.order_id
GROUP BY i.seller_id;
```

`order_review_scores` is the latest-review derived set. Multi-seller orders are omitted from this score. Unfiltered multi-seller order count expected from the audit: 1,278.

### 4.12 Product-category performance

| Item        | Design                                                                  |
| ----------- | ----------------------------------------------------------------------- |
| Entities    | `order_items`, `products`, `product_category_translations`, `orders`    |
| Grain       | Item, then category                                                     |
| Aggregation | Item count, merchandise value and distinct orders by reporting category |
| Filters     | Date range and optional category                                        |
| Exclusions  | Non-delivered orders for the default sales view                         |
| Output      | One row per reporting category                                          |

Reporting category rule:

1. If `product_category_name` is null, use `missing`.
2. If an English translation exists, use the English name.
3. Otherwise use the Portuguese source name.

```sql
SELECT CASE
           WHEN p.product_category_name IS NULL THEN 'missing'
           ELSE COALESCE(t.product_category_name_english, p.product_category_name)
       END AS category_label,
       COUNT(*) AS item_count,
       COUNT(DISTINCT i.order_id) AS order_count,
       SUM(i.price) AS merchandise_value
FROM order_items i
JOIN orders o ON o.order_id = i.order_id
JOIN products p ON p.product_id = i.product_id
LEFT JOIN product_category_translations t
       ON t.product_category_name = p.product_category_name
WHERE o.order_status = 'delivered'
  AND /* date filters */
GROUP BY 1;
```

Payments and reviews are not joined in this query. The untranslated categories remain visible under their source names.

### 4.13 Average review score

| Item        | Design                                                           |
| ----------- | ---------------------------------------------------------------- |
| Entities    | `orders`, `order_reviews`                                        |
| Grain       | Order, after latest-review selection                             |
| Aggregation | Average of order-level scores                                    |
| Filters     | Date range, optional status, customer state and delivery outcome |
| Exclusions  | Orders with no review                                            |
| Output      | Average score, scored-order count, unreviewed-order count        |

```sql
SELECT AVG(r.review_score) AS average_review_score,
       COUNT(*) AS scored_orders
FROM orders o
JOIN order_review_scores r ON r.order_id = o.order_id
WHERE /* common order filters */;
```

Unfiltered unreviewed orders expected from the audit: 768. Missing reviews are not treated as score zero.

A secondary labelled measure may show the review-row average. The dashboard default is the order-level latest-review average.

### 4.14 Review distribution

| Item        | Design                                                    |
| ----------- | --------------------------------------------------------- |
| Entities    | `order_reviews` or the order-level review set             |
| Grain       | Default: order-level latest review. Secondary: review row |
| Aggregation | Count and share of scores 1 to 5                          |
| Filters     | Date range and optional status or customer state          |
| Exclusions  | Orders with no review for the order-level distribution    |
| Output      | Five buckets with counts and shares                       |

The interface must state the grain. The audit review-row counts remain source evidence: 11,424; 3,151; 8,179; 19,142; 57,328. Those counts are not the default order-level KPI.

## 5. Status breakdown

The dashboard and order view also return counts for all eight source statuses. This is an order-grain `GROUP BY order_status` on `orders`.

## 6. Delivery and review comparison

The review view can compare average order-level scores for late and on-time delivered orders. Both groups use the eligible delivery population and the latest-review rule. Delivered orders missing a customer delivery date stay outside both groups.

## 7. Outputs expected by the interface

| View       | Required outputs                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------- |
| Dashboard  | KPI values, populations, exclusion counts, active date range                                       |
| Orders     | Status counts, monetary totals, paged order rows                                                   |
| Delivery   | Duration, late rate, on-time rate, eligible and excluded counts, optional month or state breakdown |
| Sellers    | Ranked seller rows and the active seller restriction                                               |
| Categories | Category rows including `missing` and untranslated labels                                          |
| Reviews    | Average score, distribution, unreviewed count, late versus on-time comparison                      |
| Reports    | The same measures with printed filter and definition text                                          |

## 8. Verification anchors

Independent SQL checks for the unfiltered audited dataset shall confirm:

- Total orders 99,441
- Delivered orders 96,478
- Cancelled orders 625
- Unavailable orders 609
- Item price sum 13,591,643.70
- Freight sum 2,251,909.54
- Payment value sum 16,008,872.12
- Delivered orders missing customer delivery date: 8
- Orders with no review: 768
- Multi-seller orders: 1,278

Merchandise dashboard totals will be lower than the unfiltered item-price sum because the default sales population is delivered orders with items.
