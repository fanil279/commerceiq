# Olist data dictionary

Descriptions are based on inspection of the files in `data/raw/olist/`. Source column names are preserved, including original spellings.

Nullable status reflects empty or missing values in the inspected files. Candidate keys are evidence-based, not final schema decisions.

## `olist_customers_dataset.csv`

| Field                      | Type   | Description                                                            | Nullable | Candidate key            | Related entity         | Quality observations                              |
| -------------------------- | ------ | ---------------------------------------------------------------------- | -------- | ------------------------ | ---------------------- | ------------------------------------------------- |
| `customer_id`              | string | Identifier of the customer record attached to an order.                | No       | Primary key of this file | Order                  | 99,441 distinct values; unique and complete.      |
| `customer_unique_id`       | string | Identifier of the repeating customer person across orders.             | No       | Alternate customer key   | Customer person        | 96,096 distinct values; 2,997 identifiers repeat. |
| `customer_zip_code_prefix` | string | First five digits of the customer zip code, stored with leading zeros. | No       | No                       | Geolocation zip prefix | 14,994 distinct values. Keep as text.             |
| `customer_city`            | string | Customer city name as recorded in the source file.                     | No       | No                       | Customer location      | 4,119 distinct values.                            |
| `customer_state`           | string | Brazilian state code of the customer.                                  | No       | No                       | Customer location      | 27 distinct values.                               |

## `olist_geolocation_dataset.csv`

| Field                         | Type    | Description                                    | Nullable | Candidate key | Related entity                   | Quality observations                                  |
| ----------------------------- | ------- | ---------------------------------------------- | -------- | ------------- | -------------------------------- | ----------------------------------------------------- |
| `geolocation_zip_code_prefix` | string  | Zip-code prefix for a geolocation observation. | No       | No            | Customer and seller zip prefixes | 19,015 distinct values; not unique.                   |
| `geolocation_lat`             | numeric | Latitude of the observation.                   | No       | No            | Location                         | 31 inspected rows fall outside a Brazil bounding box. |
| `geolocation_lng`             | numeric | Longitude of the observation.                  | No       | No            | Location                         | Same out-of-range issue as latitude.                  |
| `geolocation_city`            | string  | City name attached to the observation.         | No       | No            | Location                         | 8,011 distinct values; spelling varies.               |
| `geolocation_state`           | string  | State code attached to the observation.        | No       | No            | Location                         | 27 distinct values.                                   |

No single-column or simple composite key was confirmed for this file. 261,831 rows are exact duplicates.

## `olist_orders_dataset.csv`

| Field                           | Type      | Description                                       | Nullable | Candidate key      | Related entity                 | Quality observations                                                                                   |
| ------------------------------- | --------- | ------------------------------------------------- | -------- | ------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `order_id`                      | string    | Unique order identifier.                          | No       | Primary key        | Order items, payments, reviews | 99,441 distinct values.                                                                                |
| `customer_id`                   | string    | Customer record used by the order.                | No       | Unique foreign key | Customer                       | Unique in this file; 1:1 with customers.                                                               |
| `order_status`                  | string    | Current order status.                             | No       | No                 | Order                          | 8 observed values: delivered, shipped, canceled, unavailable, invoiced, processing, created, approved. |
| `order_purchase_timestamp`      | timestamp | When the order was placed.                        | No       | No                 | Order                          | Range 2016-09-04 21:15:19 to 2018-10-17 17:30:18.                                                      |
| `order_approved_at`             | timestamp | When payment was approved.                        | Yes      | No                 | Order                          | 160 missing values.                                                                                    |
| `order_delivered_carrier_date`  | timestamp | When the order was handed to the carrier.         | Yes      | No                 | Delivery                       | 1,783 missing values; 2 delivered orders are missing this date.                                        |
| `order_delivered_customer_date` | timestamp | When the order was delivered to the customer.     | Yes      | No                 | Delivery                       | 2,965 missing values; 8 delivered orders are missing this date.                                        |
| `order_estimated_delivery_date` | timestamp | Estimated delivery timestamp, stored at midnight. | No       | No                 | Delivery                       | Complete. Compare by calendar date, not clock time.                                                    |

## `olist_order_items_dataset.csv`

| Field                 | Type      | Description                                   | Nullable | Candidate key         | Related entity   | Quality observations                                                             |
| --------------------- | --------- | --------------------------------------------- | -------- | --------------------- | ---------------- | -------------------------------------------------------------------------------- |
| `order_id`            | string    | Order that contains the item.                 | No       | Part of composite key | Order            | 98,666 distinct orders.                                                          |
| `order_item_id`       | integer   | Sequence number of the item within the order. | No       | Part of composite key | Order item       | Values 1 to 21.                                                                  |
| `product_id`          | string    | Product sold on the item row.                 | No       | Foreign key           | Product          | All values match products.                                                       |
| `seller_id`           | string    | Seller of the item.                           | No       | Foreign key           | Seller           | All values match sellers. One order can contain items from more than one seller. |
| `shipping_limit_date` | timestamp | Seller shipping deadline for the item.        | No       | No                    | Fulfilment       | Complete; no invalid formats found.                                              |
| `price`               | numeric   | Item merchandise price, excluding freight.    | No       | No                    | Sales            | Range 0.85 to 6,735.00; no zeros or negatives.                                   |
| `freight_value`       | numeric   | Freight charged for the item.                 | No       | No                    | Sales / delivery | Range 0.00 to 409.68; zeros exist; no negatives.                                 |

Candidate key: `(order_id, order_item_id)`.

## `olist_order_payments_dataset.csv`

| Field                  | Type    | Description                                      | Nullable | Candidate key         | Related entity | Quality observations                                            |
| ---------------------- | ------- | ------------------------------------------------ | -------- | --------------------- | -------------- | --------------------------------------------------------------- |
| `order_id`             | string  | Order that received the payment.                 | No       | Part of composite key | Order          | 99,440 distinct orders; one delivered order has no payment row. |
| `payment_sequential`   | integer | Sequence number of the payment within the order. | No       | Part of composite key | Payment        | Values 1 to 29.                                                 |
| `payment_type`         | string  | Payment method.                                  | No       | No                    | Payment        | credit_card, boleto, voucher, debit_card, not_defined.          |
| `payment_installments` | integer | Number of instalments.                           | No       | No                    | Payment        | Range 0 to 24; two credit-card rows have 0.                     |
| `payment_value`        | numeric | Amount of this payment row.                      | No       | No                    | Payment        | Range 0.00 to 13,664.08; 9 zero values.                         |

Candidate key: `(order_id, payment_sequential)`.

## `olist_order_reviews_dataset.csv`

| Field                     | Type      | Description                                      | Nullable | Candidate key         | Related entity | Quality observations                                                   |
| ------------------------- | --------- | ------------------------------------------------ | -------- | --------------------- | -------------- | ---------------------------------------------------------------------- |
| `review_id`               | string    | Review identifier.                               | No       | Not unique alone      | Review         | 98,410 distinct values; 789 identifiers appear on more than one order. |
| `order_id`                | string    | Order being reviewed.                            | No       | Part of composite key | Order          | 98,673 distinct orders; 547 orders have multiple reviews.              |
| `review_score`            | integer   | Review score.                                    | No       | No                    | Review         | Only values 1 to 5.                                                    |
| `review_comment_title`    | string    | Optional review title.                           | Yes      | No                    | Review         | Missing in 87,658 rows.                                                |
| `review_comment_message`  | string    | Optional review message.                         | Yes      | No                    | Review         | Missing in 58,274 rows.                                                |
| `review_creation_date`    | timestamp | Date the review was created, stored at midnight. | No       | No                    | Review         | Complete.                                                              |
| `review_answer_timestamp` | timestamp | When the review was answered.                    | No       | No                    | Review         | Complete.                                                              |

Candidate key: `(review_id, order_id)`.

## `olist_products_dataset.csv`

| Field                        | Type    | Description                                       | Nullable | Candidate key         | Related entity       | Quality observations                                                    |
| ---------------------------- | ------- | ------------------------------------------------- | -------- | --------------------- | -------------------- | ----------------------------------------------------------------------- |
| `product_id`                 | string  | Unique product identifier.                        | No       | Primary key           | Order item           | 32,951 distinct values.                                                 |
| `product_category_name`      | string  | Portuguese category name.                         | Yes      | Foreign key candidate | Category translation | 610 missing; 73 distinct non-null values.                               |
| `product_name_lenght`        | integer | Length of the product name in the source listing. | Yes      | No                    | Product              | Missing with the same 610 rows as category. Original spelling retained. |
| `product_description_lenght` | integer | Length of the product description.                | Yes      | No                    | Product              | Same 610 missing rows. Original spelling retained.                      |
| `product_photos_qty`         | integer | Number of product photos.                         | Yes      | No                    | Product              | Same 610 missing rows; observed values 1 to 20.                         |
| `product_weight_g`           | integer | Product weight in grams.                          | Yes      | No                    | Product              | 2 missing; 4 zeros.                                                     |
| `product_length_cm`          | integer | Product length in centimetres.                    | Yes      | No                    | Product              | 2 missing.                                                              |
| `product_height_cm`          | integer | Product height in centimetres.                    | Yes      | No                    | Product              | 2 missing.                                                              |
| `product_width_cm`           | integer | Product width in centimetres.                     | Yes      | No                    | Product              | 2 missing.                                                              |

## `olist_sellers_dataset.csv`

| Field                    | Type   | Description                                        | Nullable | Candidate key | Related entity         | Quality observations                                       |
| ------------------------ | ------ | -------------------------------------------------- | -------- | ------------- | ---------------------- | ---------------------------------------------------------- |
| `seller_id`              | string | Unique seller identifier.                          | No       | Primary key   | Order item             | 3,095 distinct values.                                     |
| `seller_zip_code_prefix` | string | Seller zip-code prefix, stored with leading zeros. | No       | No            | Geolocation zip prefix | 2,246 distinct values. Keep as text.                       |
| `seller_city`            | string | Seller city name.                                  | No       | No            | Seller location        | 611 distinct values; one value is numeric text `04482255`. |
| `seller_state`           | string | Seller state code.                                 | No       | No            | Seller location        | 23 distinct values.                                        |

## `product_category_name_translation.csv`

| Field                           | Type   | Description                                         | Nullable | Candidate key        | Related entity     | Quality observations                                                  |
| ------------------------------- | ------ | --------------------------------------------------- | -------- | -------------------- | ------------------ | --------------------------------------------------------------------- |
| `product_category_name`         | string | Portuguese category name used in the products file. | No       | Primary key          | Product category   | 71 distinct values.                                                   |
| `product_category_name_english` | string | English translation of the category name.           | No       | Unique alternate key | Category reporting | 71 distinct values. Two product categories are absent from this file. |
