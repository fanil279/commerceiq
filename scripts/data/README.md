# Data scripts

This directory is reserved for TypeScript scripts that will later support dataset ingestion, validation and processing.

## Dataset profiling

The profiling scripts in `scripts/data/profile/` inspect the original Olist CSV files and write `docs/database/profiling-summary.json`.

```bash
pnpm profile:olist
```

These scripts are separate from the production import pipeline. They read `data/raw/olist/` and do not modify the source files.

The SQL checks create a temporary `olist_audit` schema in the local PostgreSQL database. That schema is not the production CommerceIQ model.

No production ingestion or transformation scripts are implemented at this stage.

Requirements for later work:

- Use TypeScript and SQL only.
- Preserve the original files in `data/raw/olist/`.
- Validate records with Zod before loading.
- Do not introduce Python or pandas.
