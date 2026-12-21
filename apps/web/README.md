# CommerceIQ Web

Next.js frontend for CommerceIQ. See the repository root `README.md` for setup, environment variables and development commands.

The frontend communicates with the NestJS API over REST. It must never access PostgreSQL directly.

## Foundation

The current frontend stage establishes the design system, application shell, shared components and API/query conventions. Full analytical dashboards are not implemented yet.

- Design tokens and visual language: `docs/design-system.md`
- App Router pages: workspace, import, and analytical section placeholders
- Server state: TanStack Query
- Import data: live `/imports` API contract
- Unimplemented analytical APIs: explicit unavailable states

## Commands

```bash
pnpm --filter @commerceiq/web dev
pnpm --filter @commerceiq/web typecheck
pnpm --filter @commerceiq/web lint
pnpm --filter @commerceiq/web build
```

`NEXT_PUBLIC_API_URL` must point at the running API, for example `http://localhost:3001`.
