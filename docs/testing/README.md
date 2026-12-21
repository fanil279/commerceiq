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

Playwright specs live in `e2e/` and exercise the running application at `http://localhost:3000`.

```bash
pnpm test:e2e:web
```

The API on port 3001 and a loaded Olist dataset are required.

## Evaluation records

- `docs/testing/test-plan.md`
- `docs/testing/test-results.md`
- `docs/testing/kpi-verification.md`
- `docs/testing/defect-register.md`
- `docs/testing/evaluation-evidence.json`

Independent evaluation checks can be repeated with:

```bash
node scripts/testing/run-evaluation.mjs
```

The script writes database, KPI, API, import, hash and timing evidence. Negative import uploads use reduced fixtures and must leave the audited order count unchanged.

Requirement-level results are in `docs/requirements/traceability-matrix.md`.
