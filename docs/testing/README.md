# Testing

## Backend

Jest is configured in `apps/api` for unit and integration tests.

```bash
pnpm test
pnpm test:e2e
```

Analytical unit tests cover query validation and SQL helper behaviour. Analytical e2e tests compare API responses with independent PostgreSQL calculations against the imported dataset. Run them after the local database is loaded.

```bash
pnpm --filter @commerceiq/api test
pnpm --filter @commerceiq/api test:e2e
```

## Frontend end-to-end

Playwright is configured at the repository root for future end-to-end tests.

```bash
pnpm test:e2e:web
```

Place future browser tests in `e2e/`. No end-to-end specs are included yet.

Planned test cases for the designed requirements are listed in `docs/requirements/traceability-matrix.md`.
