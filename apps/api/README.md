# CommerceIQ API

NestJS REST API for CommerceIQ. See the repository root `README.md` for setup, environment variables and development commands.

Local API documentation is available at `http://localhost:3001/docs` after the API is running.

## Import

The API owns CSV parsing, validation and PostgreSQL writes. Apply migrations before importing:

```bash
pnpm --filter @commerceiq/api exec prisma migrate deploy
```

Then start an import from `data/raw/olist/`:

```bash
curl -X POST http://localhost:3001/imports/local -H "Content-Type: application/json" -d "{}"
```

See `docs/database/import-pipeline.md` for endpoints, validation rules and summary fields.
