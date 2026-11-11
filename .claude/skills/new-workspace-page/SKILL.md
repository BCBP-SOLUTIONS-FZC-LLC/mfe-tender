---
name: new-workspace-page
description: Add a tender workspace screen (a tab under /t/:slug/tenders/:tenderId/<path>) end to end in mfe-tender — route, nav tab, catalogue file, page, query use case, repository method, tests and CHANGELOG — so catalog, arch-lint, coverage and changelog checks pass first time.
argument-hint: <screen-key> <route-path> "<Title>"   e.g. evaluation evaluation "Evaluation"
---

# New workspace page

Arguments: `$ARGUMENTS` → `<screen>` (catalogue prefix and file name, camelCase), `<path>` (URL segment, kebab-case), `<Title>`.

Templates are beside this file: `templates/Page.tsx`, `templates/screen.json`, `templates/page.test.tsx`. Replace `__Screen__` (PascalCase), `__screen__` (catalogue prefix), `__path__` (URL segment) and `__Title__`.

## Steps (all of them; each one has a CI check)

1. **Domain** — if the screen shows new rows, add the entity type to `src/domain/entities/tender.ts` and a method to the `TenderRepository` port in `src/domain/repositories/tender-repository.ts`. A decision the user can make goes in `src/domain/rules/tender-rules.ts` as a `plan*` function returning `{ ok: true, … }` or `{ ok: false, failure }`, with a test in `test/unit/domain/`. A new telemetry action name (`recordAction('<screen>_<verb>', …)`) must be added to the closed set `TENDER_ACTIONS` in `src/domain/events/tender-events.ts` (it is a metric label value; `test/unit/metrics` and `npm run metrics-check` refuse anything else) and listed in `docs/observability.md`.
2. **Infrastructure** — implement the method in `src/infrastructure/api/fixture-tender-repository.ts` with rows in `tender-fixtures.ts`.
3. **Application** — a query in `src/application/queries/tender-queries.ts` that returns **copies** (`.map((row) => ({ ...row }))`), re-exported from `src/application/use-cases/tender.ts`. Add it to `test/unit/application/use-cases.test.ts` (the copy case).
4. **Catalogue** — `src/infrastructure/configuration/locales/en/<screen>.json` from `templates/screen.json`; every key starts with `<screen>.`. Import and spread it in `src/infrastructure/configuration/messages.ts`. Add the tab label `workspace.nav<Screen>` to `locales/en/workspace.json`. No literal English in JSX (`test/unit/i18n/tender-text.test.ts`).
5. **Page** — `src/presentation/pages/tender/<Screen>Page.tsx` from `templates/Page.tsx`: `useRouteTemplate('/t/:slug/tenders/:tenderId/<path>')`, the repository from `useTenderRepository()`, data through `useReadFixture` (or a hook in `features/tender/useTenderData.ts` when it needs load/fail/retry), writes wrapped in `UpdateOnly` and recorded with `useTenderTelemetry().recordAction`. Logical layout classes only.
6. **Route and tab** — `<Route path="<path>" element={<<Screen>Page />} />` inside the `:tenderId` route in `src/app/routes/index.tsx`; `{ to: '<path>', label: t('workspace.nav<Screen>') }` in the nav list of `src/app/layouts/TenderWorkspaceLayout.tsx`.
7. **Tests** — `test/unit/tender/<screen>-page.test.tsx` from `templates/page.test.tsx` (`renderPage` + `fakeRepository`: rows, empty state, a refused and an accepted action, read-only viewer). Add a navigation case to `test/e2e/app-flows.test.tsx` that opens the tab from the workspace.
8. **Docs** — the route in README's routes table and `docs/architecture/mermaid/tender-nav.mmd` **and** its fence in `ARCHITECTURE.md` (`test/unit/docs/diagrams.test.ts`). A new metric label value goes in `docs/observability.md`.
9. **CHANGELOG** — `### Added (YYYY-MM-DD — <screen> screen)` under `[Unreleased]`.
10. **Verify** — `npm run test:ci`, `npx tsc -p tsconfig.test.json`, `npx eslint .`, `npm run arch-lint`. All green before you report.
