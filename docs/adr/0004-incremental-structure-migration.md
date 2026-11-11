# ADR 0004: Move the tree only after the ports exist

## Status

Accepted. Phase 3's re-exports and the folders phase 4 left at the root of `src/` were removed by [ADR 0005](0005-complete-tree-and-inject-adapters.md).

## Context

The constitution requires `src/app`, `src/presentation`, `src/application`, `src/domain`, `src/infrastructure`, `src/shared`, and `src/tests`. This remote exposes `./App` from `src/App.tsx`, and the coverage gate imports the current paths. Moving every file before a repository port exists would rename modules and leave the same page-level rules in place.

## Decision

Migrate in this order:

1. Record the decisions (this set of ADRs).
2. Add domain rules, a `TenderRepository` port, a fixture adapter, and use cases. Pages call the use cases. Routes and `./App` stay. This phase is in `src/domain/tender`, `src/application/tender`, `src/infrastructure/tender`, and `src/app/composition.ts`.
3. Move storage, telemetry, and i18n under `src/infrastructure`, and re-export the old paths. This phase is in `src/infrastructure/storage/tender-edits.ts`, `src/infrastructure/telemetry/metrics.ts`, and `src/infrastructure/configuration` (messages and locales). `src/data/tenderEdits.ts`, `src/metrics.ts`, and `src/i18n.ts` re-export them.
4. Move pages, layouts, and tests into the constitution tree. Update the federation entry only by re-exporting it from `src/App.tsx` until the shell preset is changed. This phase puts routes in `src/app/routes.tsx`, bootstrap in `src/app/bootstrap`, layouts in `src/app/layouts`, pages in `src/presentation/pages`, and Vitest in `src/tests`. `src/App.tsx` re-exports the routes module, and the preset still exposes `./src/App.tsx`.
5. Replace the fixture adapter when a tenders API exists. Replace `ui.tsx` when the design-system package exists.

Vitest remains the coverage gate. Playwright is added for a critical journey when that journey has a shell and an API to run against. `PUBLIC_APP1_URL` was to stay a standalone fallback until every environment mounted `auth.signInUrl` in `/config/runtime.json`; superseded on 2026-11-11 (build once, deploy everywhere): it is removed, and logout without `auth.signInUrl` reloads the page root.

## Consequences

The source tree does not match the constitution on the day these ADRs are accepted. Each later phase has to keep the 95% coverage gate and the shell route `/t/:slug/tenders` working.
