# KPI definitions supported by the Olist dataset

These definitions describe whether each indicator can be calculated from the inspected source fields. They are not dashboard results.

Where a KPI is supported, the calculation must keep the correct grain. Order-level, item-level and payment-level totals are different measures.

Coverage counts below come from `docs/database/profiling-summary.json` and the SQL checks in the `olist_audit` schema.

## 1. Total orders

1. **Business meaning:** Number of orders placed, regardless of fulfilment outcome.
2. **Required source fields:** `orders.order_id`
3. **Calculation logic:** `COUNT(DISTINCT order_id)` from the orders file.
4. **Inclusion and exclusion rules:** Include every order row. Do not count item, payment or review rows.
5. **Data-quality limitations:** `order_id` is unique and complete, so this KPI is supported.
6. **Aggregation problems:** Counting orders after joining items, payments or reviews will over-count unless `COUNT(DISTINCT order_id)` is used.

## 2. Delivered orders

1. **Business meaning:** Orders whose recorded status is delivered.
2. **Required source fields:** `orders.order_id`, `orders.order_status`
3. **Calculation logic:** Count orders where `order_status = 'delivered'`.
4. **Inclusion and exclusion rules:** Use status, not the presence of a delivery timestamp alone. Six non-delivered orders have a customer delivery timestamp.
5. **Data-quality limitations:** 8 delivered orders lack `order_delivered_customer_date`. Status and timestamp completeness are not identical.
6. **Aggregation problems:** Same join-multiplication risk as total orders.

## 3. Cancelled orders

1. **Business meaning:** Orders whose recorded status is canceled.
2. **Required source fields:** `orders.order_id`, `orders.order_status`
3. **Calculation logic:** Count orders where `order_status = 'canceled'`.
4. **Inclusion and exclusion rules:** Use the source spelling `canceled`. Do not merge `unavailable` into cancelled unless a later business rule explicitly does so.
5. **Data-quality limitations:** The dataset also contains `unavailable`, which is a different status.
6. **Aggregation problems:** Same as other order counts.

## 4. Order value and sales-related measures

The dataset supports more than one monetary measure. They must not be mixed.

### 4a. Merchandise value

1. **Business meaning:** Value of goods sold, excluding freight.
2. **Required source fields:** `order_items.order_id`, `order_items.price`
3. **Calculation logic:** Sum `price` at item grain, or first sum `price` by `order_id` and then sum those order totals.
4. **Inclusion and exclusion rules:** Recommended default for delivered-sales reporting: orders with `order_status = 'delivered'` and at least one item row. Document any inclusion of other statuses.
5. **Data-quality limitations:** 775 orders have no items, so they contribute no merchandise value. Item prices are complete and non-negative.
6. **Aggregation problems:** Summing `price` after joining payments or reviews duplicates item values.

### 4b. Freight value

1. **Business meaning:** Freight charged on item rows.
2. **Required source fields:** `order_items.freight_value`
3. **Calculation logic:** Sum `freight_value` at item grain, or aggregate to order first.
4. **Inclusion and exclusion rules:** Keep freight separate from merchandise value unless a combined measure is explicitly requested.
5. **Data-quality limitations:** Zero freight exists and is valid in the source. Negative freight was not found.
6. **Aggregation problems:** Same join risk as merchandise value.

### 4c. Payment value

1. **Business meaning:** Amount recorded as paid.
2. **Required source fields:** `order_payments.order_id`, `order_payments.payment_value`
3. **Calculation logic:** Sum `payment_value` by `order_id` first, then aggregate orders.
4. **Inclusion and exclusion rules:** Decide whether zero-value voucher or `not_defined` payments remain in the total.
5. **Data-quality limitations:** One delivered order has no payment row. 260 orders have payment totals that differ from item price plus freight by more than 0.05.
6. **Aggregation problems:** Payment value is not interchangeable with merchandise value.

The inspected file totals, before any status filter, are:

- Item price sum: 13,591,643.70
- Item freight sum: 2,251,909.54
- Payment value sum: 16,008,872.12

These totals are audit evidence only. They are not approved KPI outputs.

## 5. Average order value

1. **Business meaning:** Typical monetary value of an order, using one documented definition of order value.
2. **Required source fields:** `orders.order_id` plus either aggregated item value or aggregated payment value.
3. **Calculation logic:** `SUM(order_value) / COUNT(orders with a defined order value)`. Merchandise AOV should use order-level `SUM(price)`. Payment AOV should use order-level `SUM(payment_value)`.
4. **Inclusion and exclusion rules:** Exclude orders with no defined value for the chosen measure. For delivered merchandise AOV, exclude delivered orders with no items if such rows exist. Do not average item-row prices.
5. **Data-quality limitations:** AOV is meaningful only after the value definition is chosen. Payment-based and merchandise-based AOV will differ.
6. **Aggregation problems:** Averaging `price` on item rows produces average item price, not average order value. Averaging after a payments join duplicates orders with multiple payments.

## 6. Average delivery duration

1. **Business meaning:** Average time from purchase to customer delivery.
2. **Required source fields:** `order_purchase_timestamp`, `order_delivered_customer_date`, `order_status`
3. **Calculation logic:** For eligible orders, average `order_delivered_customer_date - order_purchase_timestamp`.
4. **Inclusion and exclusion rules:** Include delivered orders that have both timestamps. Exclude the 8 delivered orders missing the customer delivery date. Do not use carrier date as a substitute unless a separate carrier-duration KPI is defined.
5. **Data-quality limitations:** Timezone is not stated in the source files. Duration should be calculated from the recorded timestamps without inventing a timezone conversion.
6. **Aggregation problems:** This is an order-level KPI. Do not join items or payments before averaging.

## 7. Late-delivery rate

1. **Business meaning:** Share of delivered orders that arrived after the estimated delivery date.
2. **Required source fields:** `order_status`, `order_delivered_customer_date`, `order_estimated_delivery_date`
3. **Calculation logic:** Among eligible delivered orders, count those whose customer delivery timestamp is later than the estimate, then divide by the eligible delivered-order count.
4. **Inclusion and exclusion rules:** Use delivered orders with both dates. Compare calendar dates, because estimated delivery is stored at midnight. An order delivered on the estimated date is not late.
5. **Data-quality limitations:** 8 delivered orders cannot be classified. The estimate is a promise date, not a carrier SLA field.
6. **Aggregation problems:** Keep the calculation at order grain.

Supporting coverage from the audit: 96,470 delivered orders had purchase, delivery and estimate timestamps. Of those, 7,826 were delivered after the estimate timestamp and 88,644 were on or before it. These counts use timestamp comparison and must be rechecked with the date-level rule before reporting.

## 8. On-time delivery rate

1. **Business meaning:** Share of delivered orders that arrived on or before the estimated delivery date.
2. **Required source fields:** Same as late-delivery rate.
3. **Calculation logic:** `1 - late_delivery_rate` on the same eligible population, or a direct count of on-time orders divided by eligible delivered orders.
4. **Inclusion and exclusion rules:** Same eligible population as late-delivery rate, so the two rates sum to 100% of classified delivered orders.
5. **Data-quality limitations:** Same missing-date limitation as late delivery.
6. **Aggregation problems:** Same order-grain requirement.

## 9. Seller performance

1. **Business meaning:** Comparison of sellers using order volume, merchandise value, freight, delivery outcomes or reviews.
2. **Required source fields:** `order_items.seller_id`, `order_items.order_id`, `order_items.price`, `order_items.freight_value`, plus order status and delivery fields, and optionally reviews.
3. **Calculation logic:** Aggregate item measures by `seller_id`. For delivery or review measures, first decide how to treat multi-seller orders.
4. **Inclusion and exclusion rules:** Attribute item price and freight to the item seller. Do not assign a whole multi-seller order to one seller without a documented rule. 1,278 orders have more than one seller.
5. **Data-quality limitations:** Reviews are recorded at order grain, not seller grain. A review on a multi-seller order cannot be attributed cleanly to one seller.
6. **Aggregation problems:** Joining reviews or payments to items before grouping by seller duplicates seller totals.

Seller performance based on item count and merchandise value is supported. Seller-level review score is only reliable for single-seller orders, or after a documented allocation rule.

## 10. Product-category performance

1. **Business meaning:** Comparison of categories by items sold, merchandise value or orders.
2. **Required source fields:** `order_items.product_id`, `order_items.price`, `products.product_id`, `products.product_category_name`, optionally the translation file.
3. **Calculation logic:** Join items to products, then aggregate by category. Use the English translation when a match exists.
4. **Inclusion and exclusion rules:** Keep uncategorised products in an explicit `unknown` or `missing` group. Keep the two untranslated categories visible rather than dropping them.
5. **Data-quality limitations:** 610 products have no category. Two categories have no English translation.
6. **Aggregation problems:** Category sales must be summed from item rows or from item-to-category aggregates. Do not join payments before summing category sales.

## 11. Average review score

1. **Business meaning:** Average customer review score.
2. **Required source fields:** `order_reviews.review_score`, `order_reviews.order_id`
3. **Calculation logic:** Prefer an order-level rule, such as the latest review or the mean score per order, then average those order scores. A review-row average is a different measure and must be labelled as such.
4. **Inclusion and exclusion rules:** Exclude orders with no review from the average. Do not treat missing reviews as score zero.
5. **Data-quality limitations:** 768 orders have no review. 547 orders have multiple reviews. `review_id` is not unique.
6. **Aggregation problems:** Averaging review scores after joining items or payments duplicates reviews.

## 12. Review distribution

1. **Business meaning:** Count or share of reviews at each score from 1 to 5.
2. **Required source fields:** `order_reviews.review_score`
3. **Calculation logic:** Count review rows by `review_score`, or count orders by a documented order-level score rule.
4. **Inclusion and exclusion rules:** State whether the distribution is review-level or order-level.
5. **Data-quality limitations:** All observed scores are valid integers from 1 to 5. The choice of grain still matters because some orders have multiple reviews.
6. **Aggregation problems:** A join to items changes the distribution toward orders with more items if rows are counted after the join.

Observed review-row score counts:

| Score | Review rows |
| ----- | ----------: |
| 1     |      11,424 |
| 2     |       3,151 |
| 3     |       8,179 |
| 4     |      19,142 |
| 5     |      57,328 |

These counts are audit evidence for the source distribution. They are not an order-level KPI.

## KPI support summary

| KPI                          | Supported by source fields                              | Required grain      |
| ---------------------------- | ------------------------------------------------------- | ------------------- |
| Total orders                 | Yes                                                     | Order               |
| Delivered orders             | Yes, with status/timestamp exceptions                   | Order               |
| Cancelled orders             | Yes, using `canceled` only                              | Order               |
| Merchandise value            | Yes                                                     | Item, then order    |
| Freight value                | Yes                                                     | Item, then order    |
| Payment value                | Yes, with one missing payment order and 260 mismatches  | Payment, then order |
| Average order value          | Yes, after the value definition is chosen               | Order               |
| Average delivery duration    | Yes, excluding delivered orders without a customer date | Order               |
| Late-delivery rate           | Yes, using date comparison                              | Order               |
| On-time delivery rate        | Yes, using the same eligible population                 | Order               |
| Seller performance           | Yes for item measures; limited for reviews              | Item / seller       |
| Product-category performance | Yes, with missing and untranslated categories           | Item / category     |
| Average review score         | Yes, after choosing review-level or order-level logic   | Review or order     |
| Review distribution          | Yes, after choosing review-level or order-level logic   | Review or order     |
