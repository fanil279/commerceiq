# CSV import pipeline

The import pipeline loads the nine Olist CSV files into the production PostgreSQL schema. Parsing, validation, persistence and orchestration are separate NestJS services.

## Responsibilities

| Component                  | Location                                         | Responsibility                                             |
| -------------------------- | ------------------------------------------------ | ---------------------------------------------------------- |
| `ImportsController`        | `apps/api/src/imports/imports.controller.ts`     | HTTP endpoints and Swagger documentation                   |
| `ImportsService`           | `apps/api/src/imports/imports.service.ts`        | Batch lifecycle, progress, replacement rules and summaries |
| `CsvParserService`         | `apps/api/src/imports/csv/csv-parser.service.ts` | Streaming CSV reads with csv-parse                         |
| `ImportValidationService`  | `apps/api/src/imports/validation/`               | Headers, types, keys, relationships and warnings           |
| `ImportPersistenceService` | `apps/api/src/imports/persistence/`              | Transactional load in foreign-key order                    |

The import page in `apps/web` can start an upload or a local-directory import. Local import can also be started from the API. Local import reads `data/raw/olist/` and does not modify those files.

## Endpoints

| Method | Path                  | Purpose                                              |
| ------ | --------------------- | ---------------------------------------------------- |
| `POST` | `/imports`            | Upload the nine CSV files as multipart field `files` |
| `POST` | `/imports/local`      | Import from `OLIST_DATA_DIR`                         |
| `GET`  | `/imports/latest`     | Latest import summary                                |
| `GET`  | `/imports/:id`        | One import summary and a bounded issue sample        |
| `GET`  | `/imports/:id/issues` | Paginated stored errors and warning samples          |

Swagger: [http://localhost:3001/docs](http://localhost:3001/docs)

If a dataset is already active, replacement requires `confirmReplace=true`. A failed import leaves the previous successful dataset in place.

## Processing rules

1. Confirm that all nine expected files are present.
2. Stream each file. The full geolocation file is not loaded into memory as one array of rows.
3. Reject header mismatches, missing required fields, invalid types, duplicate keys and missing parents.
4. Record quality warnings without rewriting source values.
5. If any blocking error exists, stop before changing analytical tables.
6. If validation succeeds, replace analytical tables inside one database transaction.
7. Insert parents before children: translations, customers, sellers, products, orders, items, payments, reviews, geolocation.
8. Store file counts, duration, errors, warning samples and complete warning totals by type on the import batch.

Invalid records are not silently discarded. A blocking invalid record fails the import and remains available through the issues endpoint.

Warning samples in `import_issues` are capped at 20 rows per rule. Complete type totals are stored in `import_warning_counts` and returned as `warningCountsByType`. The overall `warningCount` equals the sum of those type totals. The import summary also returns a bounded issue sample.

## Local execution

1. Start PostgreSQL with `pnpm db:up`.
2. Apply migrations with `pnpm --filter @commerceiq/api exec prisma migrate deploy`.
3. Start the API with `pnpm dev:api`.
4. Run:

```bash
curl -X POST http://localhost:3001/imports/local -H "Content-Type: application/json" -d "{}"
```

On PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3001/imports/local -ContentType 'application/json' -Body '{}'
```

Poll `GET /imports/latest` until `status` is `succeeded` or `failed`.

## Environment

| Variable          | Purpose                                                                       |
| ----------------- | ----------------------------------------------------------------------------- |
| `OLIST_DATA_DIR`  | Local Olist directory. Default `../../data/raw/olist` from `apps/api`.        |
| `IMPORT_WORK_DIR` | Working directory for uploaded files. Default `../../data/processed/imports`. |

Upload limit: 80 MB per file.
