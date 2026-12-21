# Data scripts

This directory is reserved for TypeScript scripts that will later support dataset ingestion, validation and processing.

No ingestion or transformation scripts are implemented at this stage.

Requirements for later work:

- Use TypeScript and SQL only.
- Preserve the original files in `data/raw/olist/`.
- Validate records with Zod before loading.
- Do not introduce Python or pandas.
