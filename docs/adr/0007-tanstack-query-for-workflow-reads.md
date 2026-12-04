# 0007: TanStack Query for the Workflow and identity reads (amends 0002)

**Status:** Accepted (2026-12-01). Amends [0002](0002-server-and-client-state.md) for the Workflow reads C7 and C7a need (LLD §15 item 19). Same decision as mfe-dashboard's ADR 0010 and mfe-admin's ADR 0001.

## Context

C7 (Stages and workflows), C7a (instance activity) and later C7b are built from several services: Execution instances, events and tasks, Definition workflows and version nodes, and IAM people and departments. They need ID-keyed caches shared between screens, request de-duplication, cursor paging, and cache updates from events and the 30 s refresh. The SDK's `useApi` keeps no cache and has no keys. Until now ADR 0002 and the arch-lint rule refused any server-state library because there was no API at all.

## Decision

- Use TanStack Query (`@tanstack/react-query`) for the Workflow and IAM reads and the mutations that follow. Tender data still comes through the `TenderRepository` port and `useApi` (fixtures and signed-in edits in SDK storage).
- HTTP still goes through the SDK `ApiClient` (route templates, Problem Details, auth, telemetry). TanStack Query owns caching, de-duplication, retries and invalidation only; it never calls `fetch`.
- Query keys are built in one place (`src/application/queries/keys.ts`) as plain arrays that include the workspace slug.
- One `QueryClient` per mount of `./App`, created in `src/app/`, never at module level, cleared on unmount.
- Only `src/presentation` and `src/app` import the package. Domain rules, use cases, ports and adapters never do. `.dependency-cruiser.cjs` (`tanstack-query-only-in-presentation-and-app`) and `test/unit/sdk/dependency-rules.test.ts` enforce it; SWR, axios and ky stay refused everywhere.
- Retries: none on 4xx except 429; reads at most twice on network errors, timeouts, 429 and 5xx; a mutation is never retried automatically except with the same `Idempotency-Key` on 429 or 503.
- Bundled in this remote, as in mfe-admin. The shell shares only React and the SDK subpaths.

## Rejected alternative

A cache behind the ports with `useApi`. We would own de-duplication, staleness, invalidation and event patching for the life of the remote.

## Consequences

- Bundle size grows; `npm run budget` is checked when the first Workflow screen lands.
- The package was added with the first code that uses it (build step 3, 2026-12-01): `@tanstack/react-query` `^5`, bundled, +13.5 KB. The component map in `.dependency-cruiser.cjs` allows it for `features` and `routes`.
- 0002 still holds for everything not listed above.
- The cache is private to this remote.
