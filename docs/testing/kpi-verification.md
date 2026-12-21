# KPI verification

## 1. Purpose

This record compares independently calculated SQL results with CommerceIQ API responses for the loaded Olist dataset. The SQL follows `docs/database/kpi-analytical-design.md`. API values were read from the local NestJS service on 21 December 2026.

Evidence: `docs/testing/evaluation-evidence.json`.

## 2. Shared assumptions

| Topic                    | Rule used                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------- |
| Date filter              | `order_purchase_timestamp` from the start date inclusive to the day after the end date |
| Default sales population | `order_status = 'delivered'` and at least one item row                                 |
| Merchandise value        | Sum of `order_items.price`                                                             |
| Freight value            | Sum of `order_items.freight_value`                                                     |
| Payment value            | Sum of `order_payments.payment_value`                                                  |
| Cancelled orders         | `order_status = 'canceled'` only                                                       |
| Unavailable orders       | Counted separately                                                                     |
| Late delivery            | Customer-delivery calendar date later than the estimated calendar date                 |
| On-time delivery         | Customer-delivery calendar date on or before the estimated calendar date               |
| Delivery duration        | Customer delivery timestamp minus purchase timestamp, in days                          |
| Review score             | Latest review per order in `order_review_scores`                                       |
| Seller review score      | Single-seller orders only                                                              |
| Missing category         | Products with a null category labelled `missing`                                       |
| Untranslated categories  | Source names retained                                                                  |
| Timezone                 | Source timestamps used as stored; no conversion applied                                |
| Geolocation              | Stored, then excluded from KPI joins                                                   |

Default dashboard payment total uses all orders in the active filters, including non-delivered orders. Merchandise and freight use the delivered sales population unless a status filter is applied.

## 3. Exclusion rules

| Exclusion                                       |                                     Unfiltered count | Effect                                                                    |
| ----------------------------------------------- | ---------------------------------------------------: | ------------------------------------------------------------------------- |
| Delivered orders missing customer delivery date |                                                    8 | Excluded from duration, late rate and on-time rate                        |
| Orders without items                            |                                                  775 | Remain in order counts; merchandise shown as unavailable on the order row |
| Delivered orders without items                  | reported on the dashboard as `deliveredWithoutItems` | Excluded from merchandise average order value                             |
| Orders without payments                         |                                                    1 | Omitted from the payment total                                            |
| Orders without reviews                          |                                                  768 | Excluded from average review score                                        |
| Multi-seller orders                             |                                                1,278 | Remain in marketplace totals; excluded from seller review attribution     |

## 4. Independent SQL

### 4.1 Total and delivered orders

```sql
SELECT COUNT(*) AS total_orders,
       COUNT(*) FILTER (WHERE order_status = 'delivered') AS delivered_orders,
       COUNT(*) FILTER (WHERE order_status = 'canceled') AS cancelled_orders,
       COUNT(*) FILTER (WHERE order_status = 'unavailable') AS unavailable_orders
FROM orders;
```

### 4.2 Delivered merchandise and freight

```sql
SELECT COALESCE(SUM(i.price), 0) AS merchandise_value,
       COALESCE(SUM(i.freight_value), 0) AS freight_value
FROM order_items i
JOIN orders o ON o.order_id = i.order_id
WHERE o.order_status = 'delivered';
```

This query joins items to orders only. It does not join payments or reviews.

### 4.3 Payment value

```sql
SELECT COALESCE(SUM(payment_value), 0) AS payment_value
FROM order_payments;
```

### 4.4 Delivery duration and late-delivery rate

```sql
SELECT AVG(EXTRACT(EPOCH FROM (order_delivered_customer_date - order_purchase_timestamp)) / 86400.0) AS avg_days,
       COUNT(*) AS eligible_orders,
       COUNT(*) FILTER (
           WHERE order_delivered_customer_date::date > order_estimated_delivery_date::date
       ) AS late_orders,
       COUNT(*) FILTER (
           WHERE order_delivered_customer_date::date <= order_estimated_delivery_date::date
       ) AS on_time_orders
FROM orders
WHERE order_status = 'delivered'
  AND order_delivered_customer_date IS NOT NULL;
```

Late-delivery rate = late orders / eligible orders.

### 4.5 Average review score

```sql
SELECT AVG(review_score) AS average_review_score,
       COUNT(*) AS scored_orders
FROM order_review_scores;
```

### 4.6 Seller comparison

```sql
SELECT i.seller_id,
       COUNT(*) AS item_count,
       SUM(i.price) AS merchandise_value
FROM order_items i
JOIN orders o ON o.order_id = i.order_id
WHERE o.order_status = 'delivered'
GROUP BY i.seller_id
ORDER BY SUM(i.price) DESC
LIMIT 1;
```

### 4.7 Product-category totals

Category merchandise uses item rows joined to products. The independent check sums delivered item price and compares it with the sum of category merchandise returned by `/categories`.

### 4.8 Naive join rejected as a KPI method

```sql
SELECT COALESCE(SUM(i.price), 0)
FROM orders o
JOIN order_items i ON i.order_id = o.order_id
JOIN order_payments p ON p.order_id = o.order_id
WHERE o.order_status = 'delivered';
```

This query multiplies item rows by payment rows. It is recorded only as a join-risk check.

## 5. Results

| KPI                                  |                      Independent SQL |                                              API | Match                              |
| ------------------------------------ | -----------------------------------: | -----------------------------------------------: | ---------------------------------- |
| Total orders                         |                               99,441 |                                           99,441 | Yes                                |
| Delivered orders                     |                               96,478 |                                           96,478 | Yes                                |
| Cancelled orders                     |                                  625 |                                              625 | Yes                                |
| Unavailable orders                   |                                  609 |                                              609 | Yes                                |
| Delivered merchandise                |                        13,221,498.11 |                                    13,221,498.11 | Yes                                |
| Delivered freight                    |                         2,198,275.64 |                                     2,198,275.64 | Yes                                |
| Payment value                        |                        16,008,872.12 |                                    16,008,872.12 | Yes                                |
| All-item price sum                   |                        13,591,643.70 | Orders page unfiltered merchandise 13,591,643.70 | Yes                                |
| Average delivery days                |                   12.558217098051975 |                               12.558217098051976 | Yes, within floating-point display |
| Eligible delivered orders            |                               96,470 |                                           96,470 | Yes                                |
| Late orders                          |                                6,534 |                                            6,534 | Yes                                |
| On-time orders                       |                               89,936 |                                           89,936 | Yes                                |
| Late-delivery rate                   | 6,534 / 96,470 = 0.06773090079817559 |                              0.06773090079817559 | Yes                                |
| On-time delivery rate                |                   0.9322690992018244 |                               0.9322690992018244 | Yes                                |
| Excluded delivered orders            |                                    8 |                                                8 | Yes                                |
| Average review score                 |                   4.0863863468223324 |                                4.086386346822333 | Yes                                |
| Scored orders                        |                               98,673 |                                           98,673 | Yes                                |
| Unreviewed orders                    |                                  768 |                                              768 | Yes                                |
| Multi-seller orders                  |                                1,278 |                                            1,278 | Yes                                |
| Date filter 2018-01-01 to 2018-03-31 |                               21,208 |                                           21,208 | Yes                                |
| Top seller merchandise               |                           226,987.93 |                                       226,987.93 | Yes                                |
| Category merchandise sum             |                        13,221,498.11 |                                    13,221,498.11 | Yes                                |
| Naive delivered merchandise          |                        13,813,828.71 |                     Dashboard uses 13,221,498.11 | Naive method differs, as required  |

The top seller by delivered merchandise was `4869f7a5dfa277a7dca6462dcf3b52b2`, with 1,148 items.

`/categories` returned the `missing` group and the untranslated labels `pc_gamer` and `portateis_cozinha_e_preparadores_de_alimentos`.

`/reviews` used grain `order_latest_review`. On-time scored orders averaged 4.290386055923885. Late scored orders averaged 2.270490518727472.

Two consecutive unfiltered dashboard requests returned identical KPI objects.

## 6. One-to-many join control

The verified dashboard merchandise total matches the item-to-order SQL. The naive items-payments join produced 13,813,828.71, which is 592,330.60 higher than the grain-safe total. The API result follows the grain-safe figure.

Seller merchandise is summed from item rows for one `seller_id`. Category merchandise is summed from item rows joined to products. Neither calculation joins payments or reviews onto item rows.

## 7. Interpretation limits

These figures describe the historical Olist extract. They do not measure current marketplace performance in Uzbekistan or any other live organisation. Differences between late-delivery counts from timestamp comparison in the original audit and the calendar-date rule used here are expected. Evaluation uses the documented calendar-date rule: 6,534 late orders and 89,936 on-time orders among 96,470 eligible delivered orders.
