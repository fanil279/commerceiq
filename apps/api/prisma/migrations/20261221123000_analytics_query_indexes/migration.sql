-- Composite and delivery-date indexes for analytical filters.
CREATE INDEX "orders_order_status_order_purchase_timestamp_idx" ON "orders"("order_status", "order_purchase_timestamp");
CREATE INDEX "orders_order_delivered_customer_date_idx" ON "orders"("order_delivered_customer_date");
