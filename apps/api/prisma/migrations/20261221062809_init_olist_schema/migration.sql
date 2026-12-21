-- CreateTable
CREATE TABLE "customers" (
    "customer_id" TEXT NOT NULL,
    "customer_unique_id" TEXT NOT NULL,
    "customer_zip_code_prefix" TEXT NOT NULL,
    "customer_city" TEXT NOT NULL,
    "customer_state" TEXT NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("customer_id")
);

-- CreateTable
CREATE TABLE "orders" (
    "order_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "order_status" TEXT NOT NULL,
    "order_purchase_timestamp" TIMESTAMP(0) NOT NULL,
    "order_approved_at" TIMESTAMP(0),
    "order_delivered_carrier_date" TIMESTAMP(0),
    "order_delivered_customer_date" TIMESTAMP(0),
    "order_estimated_delivery_date" TIMESTAMP(0) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "order_id" TEXT NOT NULL,
    "order_item_id" INTEGER NOT NULL,
    "product_id" TEXT NOT NULL,
    "seller_id" TEXT NOT NULL,
    "shipping_limit_date" TIMESTAMP(0) NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "freight_value" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("order_id","order_item_id")
);

-- CreateTable
CREATE TABLE "order_payments" (
    "order_id" TEXT NOT NULL,
    "payment_sequential" INTEGER NOT NULL,
    "payment_type" TEXT NOT NULL,
    "payment_installments" INTEGER NOT NULL,
    "payment_value" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "order_payments_pkey" PRIMARY KEY ("order_id","payment_sequential")
);

-- CreateTable
CREATE TABLE "order_reviews" (
    "review_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "review_score" INTEGER NOT NULL,
    "review_comment_title" TEXT,
    "review_comment_message" TEXT,
    "review_creation_date" TIMESTAMP(0) NOT NULL,
    "review_answer_timestamp" TIMESTAMP(0) NOT NULL,

    CONSTRAINT "order_reviews_pkey" PRIMARY KEY ("review_id","order_id")
);

-- CreateTable
CREATE TABLE "products" (
    "product_id" TEXT NOT NULL,
    "product_category_name" TEXT,
    "product_name_lenght" INTEGER,
    "product_description_lenght" INTEGER,
    "product_photos_qty" INTEGER,
    "product_weight_g" INTEGER,
    "product_length_cm" INTEGER,
    "product_height_cm" INTEGER,
    "product_width_cm" INTEGER,

    CONSTRAINT "products_pkey" PRIMARY KEY ("product_id")
);

-- CreateTable
CREATE TABLE "sellers" (
    "seller_id" TEXT NOT NULL,
    "seller_zip_code_prefix" TEXT NOT NULL,
    "seller_city" TEXT NOT NULL,
    "seller_state" TEXT NOT NULL,

    CONSTRAINT "sellers_pkey" PRIMARY KEY ("seller_id")
);

-- CreateTable
CREATE TABLE "product_category_translations" (
    "product_category_name" TEXT NOT NULL,
    "product_category_name_english" TEXT NOT NULL,

    CONSTRAINT "product_category_translations_pkey" PRIMARY KEY ("product_category_name")
);

-- CreateTable
CREATE TABLE "geolocation_observations" (
    "geolocation_observation_id" BIGSERIAL NOT NULL,
    "geolocation_zip_code_prefix" TEXT NOT NULL,
    "geolocation_lat" DECIMAL(65,30) NOT NULL,
    "geolocation_lng" DECIMAL(65,30) NOT NULL,
    "geolocation_city" TEXT NOT NULL,
    "geolocation_state" TEXT NOT NULL,

    CONSTRAINT "geolocation_observations_pkey" PRIMARY KEY ("geolocation_observation_id")
);

-- CreateTable
CREATE TABLE "import_batches" (
    "import_batch_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "source_mode" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "finished_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "elapsed_ms" INTEGER,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "warning_count" INTEGER NOT NULL DEFAULT 0,
    "current_step" TEXT,
    "progress_percent" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "import_batches_pkey" PRIMARY KEY ("import_batch_id")
);

-- CreateTable
CREATE TABLE "import_file_results" (
    "import_file_result_id" UUID NOT NULL,
    "import_batch_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "rows_read" INTEGER NOT NULL,
    "rows_stored" INTEGER NOT NULL,
    "rows_rejected" INTEGER NOT NULL,
    "warning_count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "import_file_results_pkey" PRIMARY KEY ("import_file_result_id")
);

-- CreateTable
CREATE TABLE "import_issues" (
    "import_issue_id" UUID NOT NULL,
    "import_batch_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "source_row_number" INTEGER,
    "field_name" TEXT,
    "severity" TEXT NOT NULL,
    "rule_code" TEXT NOT NULL,
    "message" TEXT NOT NULL,

    CONSTRAINT "import_issues_pkey" PRIMARY KEY ("import_issue_id")
);

-- CreateIndex
CREATE INDEX "customers_customer_unique_id_idx" ON "customers"("customer_unique_id");

-- CreateIndex
CREATE INDEX "customers_customer_state_idx" ON "customers"("customer_state");

-- CreateIndex
CREATE UNIQUE INDEX "orders_customer_id_key" ON "orders"("customer_id");

-- CreateIndex
CREATE INDEX "orders_order_status_idx" ON "orders"("order_status");

-- CreateIndex
CREATE INDEX "orders_order_purchase_timestamp_idx" ON "orders"("order_purchase_timestamp");

-- CreateIndex
CREATE INDEX "order_items_product_id_idx" ON "order_items"("product_id");

-- CreateIndex
CREATE INDEX "order_items_seller_id_idx" ON "order_items"("seller_id");

-- CreateIndex
CREATE INDEX "order_reviews_order_id_idx" ON "order_reviews"("order_id");

-- CreateIndex
CREATE INDEX "order_reviews_review_score_idx" ON "order_reviews"("review_score");

-- CreateIndex
CREATE INDEX "products_product_category_name_idx" ON "products"("product_category_name");

-- CreateIndex
CREATE INDEX "sellers_seller_state_idx" ON "sellers"("seller_state");

-- CreateIndex
CREATE UNIQUE INDEX "product_category_translations_product_category_name_english_key" ON "product_category_translations"("product_category_name_english");

-- CreateIndex
CREATE INDEX "geolocation_observations_geolocation_zip_code_prefix_idx" ON "geolocation_observations"("geolocation_zip_code_prefix");

-- CreateIndex
CREATE INDEX "import_batches_started_at_idx" ON "import_batches"("started_at");

-- CreateIndex
CREATE INDEX "import_file_results_import_batch_id_idx" ON "import_file_results"("import_batch_id");

-- CreateIndex
CREATE INDEX "import_issues_import_batch_id_severity_idx" ON "import_issues"("import_batch_id", "severity");

-- CreateIndex
CREATE INDEX "import_issues_import_batch_id_rule_code_idx" ON "import_issues"("import_batch_id", "rule_code");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("customer_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("order_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("product_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "sellers"("seller_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("order_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_reviews" ADD CONSTRAINT "order_reviews_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("order_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "import_file_results" ADD CONSTRAINT "import_file_results_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("import_batch_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "import_issues" ADD CONSTRAINT "import_issues_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("import_batch_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- Check constraints from the approved ERD
ALTER TABLE "orders" ADD CONSTRAINT "orders_order_status_check" CHECK ("order_status" IN ('delivered', 'shipped', 'canceled', 'unavailable', 'invoiced', 'processing', 'created', 'approved'));
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_price_check" CHECK ("price" >= 0);
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_freight_value_check" CHECK ("freight_value" >= 0);
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_payment_value_check" CHECK ("payment_value" >= 0);
ALTER TABLE "order_reviews" ADD CONSTRAINT "order_reviews_review_score_check" CHECK ("review_score" BETWEEN 1 AND 5);
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_status_check" CHECK ("status" IN ('running', 'succeeded', 'failed'));
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_source_mode_check" CHECK ("source_mode" IN ('upload', 'local_directory'));
ALTER TABLE "import_issues" ADD CONSTRAINT "import_issues_severity_check" CHECK ("severity" IN ('error', 'warning'));

-- At most one active analytical dataset
CREATE UNIQUE INDEX "import_batches_one_active_idx" ON "import_batches" ("is_active") WHERE "is_active" = true;

-- Derived grain-safe views. These do not replace the source tables.
CREATE VIEW "order_merchandise" AS
SELECT
    oi.order_id,
    SUM(oi.price) AS merchandise_value,
    SUM(oi.freight_value) AS freight_value,
    COUNT(*) AS item_count,
    COUNT(DISTINCT oi.seller_id) AS seller_count
FROM "order_items" oi
GROUP BY oi.order_id;

CREATE VIEW "order_payment_totals" AS
SELECT
    op.order_id,
    SUM(op.payment_value) AS payment_value,
    COUNT(*) AS payment_count
FROM "order_payments" op
GROUP BY op.order_id;

CREATE VIEW "order_review_scores" AS
SELECT DISTINCT ON (r.order_id)
    r.order_id,
    r.review_id,
    r.review_score,
    r.review_creation_date,
    r.review_answer_timestamp
FROM "order_reviews" r
ORDER BY r.order_id, r.review_answer_timestamp DESC, r.review_creation_date DESC, r.review_id DESC;

CREATE VIEW "order_seller_counts" AS
SELECT
    oi.order_id,
    COUNT(DISTINCT oi.seller_id) AS seller_count
FROM "order_items" oi
GROUP BY oi.order_id;
