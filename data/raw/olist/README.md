# Raw Olist dataset

Place the original Brazilian E-Commerce Public Dataset by Olist in this directory after repository initialisation.

## Expected location

Extract the original CSV files directly into:

```text
data/raw/olist/
```

The dataset contains nine CSV files. Do not rename, edit or overwrite those source files.

## Preservation rules

- Keep the original files unchanged.
- Do not commit the CSV files to Git.
- Treat this directory as the immutable source of truth for later ingestion.
- Write cleaned or transformed outputs to `data/processed/`, never back into this directory.

Column names, relationships and data-quality rules will be documented only after the actual files have been inspected.
