# CommerceIQ design system

This document describes the frontend foundation in `apps/web`. It covers visual tokens, component conventions, application shell behaviour and data-access rules. Analytical dashboards are intentionally out of scope until this foundation is verified.

## Design direction

CommerceIQ is a commercial analytics workspace. The interface uses a restrained enterprise language:

- Light neutral page background with white surfaces.
- Dark navy sidebar navigation.
- Steel-blue primary accent (`#1f4e79`).
- Compact radii, subtle borders and restrained shadows.
- Clear type hierarchy for page titles, section titles and supporting text.

The system avoids decorative gradients, glassmorphism, oversized type and generic admin-dashboard styling.

## Tokens

Tokens live in `src/styles/globals.css` and are exposed through Tailwind theme variables.

| Role            | Token                                     | Usage                        |
| --------------- | ----------------------------------------- | ---------------------------- |
| Page background | `--background`                            | Application canvas           |
| Surface         | `--surface`                               | Cards, tables, header        |
| Primary         | `--primary`                               | Primary actions and focus    |
| Secondary       | `--secondary`                             | Secondary fills              |
| Text            | `--foreground`, `--muted-foreground`      | Hierarchy                    |
| Border          | `--border`, `--input`                     | Structure and controls       |
| Sidebar         | `--sidebar*`                              | Navigation                   |
| Status          | `--success`, `--warning`, `--destructive` | Import and validation states |
| Charts          | `--chart-1` … `--chart-5`                 | Future visualisations        |
| Radius          | `--radius`                                | `0.375rem` base              |
| Shadow          | `--shadow-panel`                          | Restrained surface elevation |
| Breakpoints     | `tablet`, `laptop`, `desktop`             | `48rem`, `64rem`, `80rem`    |

Use these tokens instead of arbitrary colours, spacing or radii.

## Typography and spacing

- Page title: `text-2xl font-semibold`
- Section title: `text-base font-semibold`
- Body and table text: `text-sm`
- Supporting text: `text-sm text-muted-foreground`
- Page padding: `px-4 py-5` on small screens, `lg:px-6` from laptop upwards
- Section gap: `space-y-6`

## Application shell

`AppShell` provides:

- Collapsible desktop sidebar with persisted local state
- Mobile navigation sheet below the `lg` breakpoint
- Top header with current section title
- Main content region with a skip link
- Active navigation state via `aria-current="page"`

Routes are declared in `src/lib/navigation.ts`. Page titles and breadcrumbs use `PageHeader`.

## Component conventions

Shared UI lives in `src/components/ui` (shadcn primitives) and `src/components/shared` (CommerceIQ compositions). Feature views live in `src/features`.

| Need                    | Component                                                      |
| ----------------------- | -------------------------------------------------------------- |
| Actions                 | `Button`                                                       |
| Surfaces                | `Card`, `ChartSurface`                                         |
| Page and section titles | `PageHeader`, `SectionHeader`                                  |
| Tabular data            | `DataTable`                                                    |
| Status                  | `StatusBadge`, `Badge`                                         |
| Forms                   | `FormField`, `Input`, `Select`, `Checkbox`                     |
| Filters                 | `DateFilter`, `SelectFilter`                                   |
| Feedback                | `LoadingState`, `EmptyState`, `ErrorState`, `UnavailableState` |
| Overlays                | `Dialog`, `Sheet`, `Tooltip`                                   |

Rules:

- Compose shadcn primitives rather than duplicating them.
- Keep local interaction state in React.
- Keep server state in TanStack Query.
- Do not add Redux or Zustand.
- Do not display fabricated KPIs, chart series or placeholder API payloads as real data.

## Data access

- `src/lib/api.ts` is the REST client.
- `src/lib/api-error.ts` defines `ApiError` and message helpers.
- `src/lib/query-keys.ts` holds query key factories.
- `src/lib/query-client.ts` configures TanStack Query for the App Router.
- Import endpoints use the shared `importSummarySchema`.

Conventions:

- `GET /imports/latest` returning `404` is an empty dataset state, not an error.
- Unimplemented analytical endpoints render `UnavailableState`.
- Query retries are limited; mutations do not retry automatically.

## Accessibility

- Interactive controls have visible focus styles.
- Icon-only buttons include `aria-label`.
- Loading regions use `role="status"`.
- Error regions use `role="alert"`.
- Tables include captions where the surrounding heading is not sufficient.

## Responsive behaviour

Desktop is the primary analytical layout. The sidebar collapses on laptop and becomes a sheet on tablet and mobile. Filters, cards and summary stats stack on smaller screens. Tables scroll horizontally when needed.
