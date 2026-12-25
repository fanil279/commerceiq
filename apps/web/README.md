# CommerceIQ Web

Next.js frontend for CommerceIQ. See the repository root `README.md` for setup, environment variables and development commands.

The frontend communicates with the NestJS API over REST. It must never access PostgreSQL directly.

## Application

The frontend provides the analytical workspace for the loaded Olist dataset.

- Design tokens and visual language: `docs/design-system.md`
- App Router pages: `/`, `/import`, `/dashboard`, `/orders`, `/delivery`, `/sellers`, `/categories`, `/reviews`, `/reports` and `/exceptions`
- Server state: TanStack Query
- Import and analysis: live NestJS REST endpoints through `NEXT_PUBLIC_API_URL`

If no dataset is loaded, analytical pages show the import empty state. Configurable mapping and CSV export are not implemented.

## Commands

```bash
pnpm --filter @commerceiq/web dev
pnpm --filter @commerceiq/web typecheck
pnpm --filter @commerceiq/web lint
pnpm --filter @commerceiq/web build
```

`NEXT_PUBLIC_API_URL` must point at the running API, for example `http://localhost:3001`.
