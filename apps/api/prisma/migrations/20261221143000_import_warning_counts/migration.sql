-- Persist complete warning totals by rule type for each import batch.
CREATE TABLE "import_warning_counts" (
    "import_warning_count_id" UUID NOT NULL,
    "import_batch_id" UUID NOT NULL,
    "rule_code" TEXT NOT NULL,
    "warning_count" INTEGER NOT NULL,

    CONSTRAINT "import_warning_counts_pkey" PRIMARY KEY ("import_warning_count_id")
);

CREATE UNIQUE INDEX "import_warning_counts_import_batch_id_rule_code_key" ON "import_warning_counts"("import_batch_id", "rule_code");

CREATE INDEX "import_warning_counts_import_batch_id_idx" ON "import_warning_counts"("import_batch_id");

ALTER TABLE "import_warning_counts" ADD CONSTRAINT "import_warning_counts_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("import_batch_id") ON DELETE CASCADE ON UPDATE RESTRICT;
