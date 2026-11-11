# ADR 0005: Finish the constitution tree and inject adapters into presentation

## Status

Accepted. Completes phase 4 of ADR 0004 and replaces its compatibility re-exports.

## Context

After ADR 0004 phases 1–4, these were still outside the constitution's tree: `src/components`, `src/hooks`, `src/lib`, `src/theme`, `src/types`, `src/data`, `src/mocks`, `src/i18n.ts` and `src/metrics.ts`. The last four only re-exported `domain/` or `infrastructure/`. Every page and the data hooks also imported `tenderRepository` from `app/composition.ts`, and the metric functions from `infrastructure/telemetry`. That is presentation depending on the composition root and on infrastructure. Infrastructure also had a React hook (`useTenderPatches`) so pages could re-render on saved edits.

## Decision

1. **Move every folder into the tree.** The move is mechanical: no behaviour changes.

   | Was | Now |
   |---|---|
   | `components/` (incl. `tender/ui.tsx`) | `presentation/components/` |
   | `hooks/useTenderData.ts`, `hooks/useTenderAccess.tsx` | `presentation/features/tender/` |
   | `hooks/useDraft.ts`, `hooks/useActor.ts` | `shared/hooks/` |
   | `lib/dates.ts` | `shared/utilities/dates.ts` |
   | `theme/` | `shared/ui/theme/` |
   | `mocks/tenders.ts` | `infrastructure/tender/fixtures.ts` (only the fixture adapter reads it) |
   | `APP_ID` in `infrastructure/configuration/messages.ts` | `shared/constants/app.ts` (messages re-exports it) |
   | `types/tender.ts`, `data/tenderEdits.ts`, `i18n.ts`, `metrics.ts` | Deleted. Callers import the real module |

2. **Tender actions are domain events.** `TENDER_ACTIONS`, `ACTION_OUTCOMES`, `STEP_UP_ACTIONS` and a `TenderTelemetry` port live in `domain/tender/events.ts`. `infrastructure/telemetry/metrics.ts` re-exports the vocabulary (it is still the metric contract) and exports `tenderTelemetry`, the adapter.

3. **Saved edits are observed through the port.** `TenderRepository` gains `readPatches()` and `subscribePatches(listener)`. Infrastructure drops React. `useTenderPatches()` in presentation uses `useSyncExternalStore` over the port.

4. **Presentation gets adapters from context.** `presentation/features/tender/services.tsx` defines `TenderServicesProvider`, `useTenderRepository()`, `useTenderTelemetry()` and `useTenderPatches()`. `app/routes.tsx` mounts the provider with `tenderServices` from `app/composition.ts`. It is the only module where presentation meets an adapter. A page or hook rendered without the provider throws a clear error.

5. **Use the constitution's sub-folder names, not a per-domain folder.** This remote has one domain, so `tender/` folders inside each layer added nothing.

   | Was | Now |
   |---|---|
   | `domain/tender/model.ts` | `domain/entities/tender.ts` |
   | `domain/tender/patch.ts` | `domain/value-objects/tender-patch.ts` |
   | `domain/tender/repository.ts` | `domain/repositories/tender-repository.ts` |
   | `domain/tender/events.ts` | `domain/events/tender-events.ts` |
   | `domain/tender/rules.ts` | `domain/rules/tender-rules.ts` |
   | `application/tender/commands.ts`, `queries.ts` | `application/commands/tender-commands.ts`, `application/queries/tender-queries.ts` |
   | `application/tender/index.ts` | `application/use-cases/tender.ts` (what presentation imports) |
   | `app/routes.tsx` | `app/routes/index.tsx` (`src/App.tsx` still imports `./app/routes`) |
   | `app/composition.ts` | `app/providers/composition.ts` |
   | `infrastructure/tender/fixture-repository.ts`, `fixtures.ts` | `infrastructure/api/fixture-tender-repository.ts`, `infrastructure/api/tender-fixtures.ts` |

   Folders with nothing to hold yet (`presentation/widgets`, `application/services`, `infrastructure/auth`, `infrastructure/federation`, `shared/types`, `app/configuration`) are not created empty. Auth is the shell's and the SDK's; federation is `rsbuild.config.ts` and `config/`.

6. **The rules say so.** `.dependency-cruiser.cjs` drops the `composition` edge from pages and React from infrastructure, and replaces the `types`, `data`, `facades`, `lib`, `ui`, `theme` and `hooks` components with `shared-kernel`, `shared`, `components` and `features`. ESLint refuses `app/` (types aside) in `presentation/`. `arch-lint.test.ts` and `layer-rules.test.ts` prove both new refusals.

## Consequences

- The tree matches the constitution. The only files left at the root of `src/` are `App.tsx` (the federation expose the shell preset loads), `index.css` and `env.d.ts`.
- Replacing the fixture adapter with an HTTP adapter still changes `app/composition.ts` only. Tests can render a page with a fake repository by wrapping it in `TenderServicesProvider`.
- Pages still call SDK hooks (`useT`, `useStepUp`, `useRouteTemplate`) directly. That is the platform SDK consumed as the constitution's `useAuth()`/`AuthContext`, and is not changed here.
- Still open, unchanged by this ADR: TanStack Query and Zustand (ADR 0002), i18next and `platform-design-system` (ADR 0003), and a Playwright journey against a real API (ADR 0004 phase 5).
