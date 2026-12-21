# Olist relationship analysis

This analysis uses the inspected files only. Cardinalities below are observed, not assumed from an external schema diagram.

## Entity grains

| Entity               | Observed grain                                                         | Candidate key                    |
| -------------------- | ---------------------------------------------------------------------- | -------------------------------- |
| Customer record      | One row per `customer_id`, and each `customer_id` is used by one order | `customer_id`                    |
| Customer person      | One repeating buyer identified across orders                           | `customer_unique_id`             |
| Order                | One row per order                                                      | `order_id`                       |
| Order item           | One row per item sequence within an order                              | `(order_id, order_item_id)`      |
| Payment              | One row per payment sequence within an order                           | `(order_id, payment_sequential)` |
| Review               | One row per review-order pair                                          | `(review_id, order_id)`          |
| Product              | One row per product                                                    | `product_id`                     |
| Seller               | One row per seller                                                     | `seller_id`                      |
| Category translation | One row per Portuguese category name                                   | `product_category_name`          |
| Geolocation          | Many observations per zip prefix                                       | No reliable key confirmed        |

## Observed relationships

### Customer record to order

- `orders.customer_id` -> `customers.customer_id`
- Cardinality: one-to-one
- 99,441 orders, 99,441 customer records, 0 unmatched rows on either side
- SQL confirmation: 0 orders missing a customer

This is not a one-to-many customer-to-orders relationship. Repeat purchasing is represented by `customer_unique_id`, which has 96,096 distinct values.

### Order to order items

- `order_items.order_id` -> `orders.order_id`
- Cardinality: one-to-many
- 98,666 orders have items
- 775 orders have no items
- 9,803 orders have more than one item
- Maximum items on one order: 21
- SQL confirmation: 0 items missing an order

Orders without items are concentrated in `unavailable` (603) and `canceled` (164), with a few `created`, `invoiced` and `shipped` orders.

### Order to payments

- `order_payments.order_id` -> `orders.order_id`
- Cardinality: one-to-many
- 99,440 orders have payments
- 1 delivered order has no payment
- 2,961 orders have more than one payment
- Maximum payments on one order: 29
- SQL confirmation: 0 payments missing an order

### Order to reviews

- `order_reviews.order_id` -> `orders.order_id`
- Cardinality: one-to-many
- 98,673 orders have reviews
- 768 orders have no review
- 547 orders have more than one review
- Maximum reviews on one order: 3
- `review_id` alone is not a safe primary key because 789 review identifiers appear on multiple orders
- SQL confirmation: 0 reviews missing an order

### Order item to product

- `order_items.product_id` -> `products.product_id`
- Cardinality: many-to-one
- 32,951 distinct products in items and 32,951 products in the products file
- 0 unmatched product identifiers
- Every product in the products file appears in at least one item row

### Order item to seller

- `order_items.seller_id` -> `sellers.seller_id`
- Cardinality: many-to-one
- 3,095 distinct sellers in items and 3,095 sellers in the sellers file
- 0 unmatched seller identifiers
- 1,278 orders contain items from more than one seller

Seller performance cannot be taken from the orders file alone. The seller is recorded on the item row.

### Product to category translation

- `products.product_category_name` -> `product_category_name_translation.product_category_name`
- Cardinality: many-to-one, with gaps
- 73 distinct product categories
- 71 translation rows
- 610 products have no category
- Untranslated categories: `pc_gamer`, `portateis_cozinha_e_preparadores_de_alimentos`

### Zip prefix to geolocation

- `customers.customer_zip_code_prefix` -> `geolocation.geolocation_zip_code_prefix`
- `sellers.seller_zip_code_prefix` -> `geolocation.geolocation_zip_code_prefix`
- Cardinality: many-to-many if joined directly
- 157 customer zip prefixes and 7 seller zip prefixes have no geolocation row
- Geolocation has 19,015 zip prefixes and many rows per prefix
- 8,559 zip prefixes map to more than one city/state pair

A direct join from customers or sellers to geolocation will multiply rows and can attach conflicting city, state or coordinate values.

## Join and aggregation risks

A naive SQL join of orders, items, payments and reviews produced:

- 117,329 joined rows
- 97,916 distinct orders

That row count is larger than the item, payment or review tables because the three child tables are independent one-to-many relationships. Summing `price`, `payment_value` or `review_score` after that join would duplicate totals.

Safe aggregation pattern:

1. Aggregate items to order grain first, for merchandise value, freight and seller allocation.
2. Aggregate payments to order grain first, for amount paid.
3. Aggregate or select reviews to a documented order-level rule first.
4. Join those order-level results to orders.

Do not compute order value by summing item prices after joining payments or reviews.

## Payment versus item totals

After aggregating to order grain, 98,665 orders had both item rows and payment rows. In 260 of those orders, `SUM(price + freight_value)` differed from `SUM(payment_value)` by more than 0.05.

Possible reasons include vouchers, split payments, missing freight treatment, or genuine mismatches. The audit does not correct these rows. Sales KPIs must state whether they use item merchandise value, item plus freight, or payment value.

## Misleading relationships to avoid

- Treating `customer_id` as a stable person identifier.
- Treating `review_id` as unique.
- Joining geolocation on zip prefix without reducing geolocation first.
- Attributing an entire multi-seller order to one seller.
- Using order status as a substitute for delivery timestamps without checking missing dates.
- Assuming every delivered order has items, a payment and a review.
