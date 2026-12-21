# Testing

## Backend

Jest is configured in `apps/api` for unit and integration tests.

```bash
pnpm test
pnpm test:e2e
```

No placeholder tests are included at this stage. The Jest configuration is set to pass when no tests exist.

## Frontend end-to-end

Playwright is configured at the repository root for future end-to-end tests.

```bash
pnpm test:e2e:web
```

Place future browser tests in `e2e/`. No end-to-end specs are included yet.

Planned test cases for the designed requirements are listed in `docs/requirements/traceability-matrix.md`.
