# Tests

Vitest 5, happy-dom and Testing Library, laid out like mfe-dashboard's and platform-reactcommon's `test/`. Every test lives here; `src/` holds only the six constitution layers (and `assets/`), which `unit/architecture/layers.test.ts` checks. `npm test` runs `unit/`, `integration/`, `e2e/` and `contract/`; `npm run test:ci` adds coverage and the gate (`.github/scripts/coverage-gate.mjs`: 95% on every metric, and every `src/domain/` file above 95%).

| Suite | Command | What it covers |
|---|---|---|
| `unit/` | `npm run test-unit` | One area of `src/` at a time, grouped by folder (below). |
| `integration/` | `npm run test-integration` | The built remote, loaded the way web-shell loads it. |
| `contract/` | `npm run test-contract` | Each Workflow, IAM and R&G (`llm-retrieval-generation.yaml`: R-4, R-6, R-7, W-1, P-1, P-3) adapter through the real SDK client against the SHA-256-pinned Swagger in `contract/swagger/`, requests validated against the operation schema (`requestProblems`) as well as answers (`PIN.json`; `npm run contracts:check`, `contracts:pin`). |
| `e2e/` | `npm run test-e2e` | User flows through the whole `App`: list, intake, workspace navigation, workspace commands, the standalone redirect, and the real routes over the real Workflow and IAM adapters against a fake backend (`workflow-api.test.tsx`: a degraded run, a paused run, a 403, failed joins, the start preview). |
| `smoke/` | `npm run test-smoke` | nginx and the image, against `SMOKE_BASE_URL` ([smoke/README.md](smoke/README.md)). Not in `npm test`. |
| `browser/` | `npm run test-browser` | The production standalone build in Chromium, Firefox and WebKit ([browser/README.md](browser/README.md)). Build first. Not in `npm test`. |

## `unit/`

| Folder | Covers |
|---|---|
| `architecture/` | `layers.test.ts`: exactly `app`, `presentation`, `application`, `domain`, `infrastructure`, `shared` (plus `assets`) under `src/`, no tests there, each layer's import directions, no package or browser API in `domain/` and `application/`, no SDK storage, metrics or config in `presentation/`. `arch-lint.test.ts` and `layer-rules.test.ts` prove every `.dependency-cruiser.cjs` and ESLint layer rule fires on probe files |
| `domain/` | The tender rules (`plan*`) as pure functions, every accepted and refused path; `ingestion-rules` (index status, holds, the 13 quarantine reasons and remedies) and `evidence-rules` (tiers, roll-up, degradation notices, eligibility; suggestions and `planGeneration` beside the other rules) |
| `application/` | The query and command use cases over an in-memory repository (no React, no SDK runtime, no infrastructure): copies, the intake rows key, a patch saved only on acceptance; `stage-run-join`, `run-activity` (the Workflow joins, best effort) |
| `infrastructure/` | The fixture adapter through the query use cases, patch subscription, and storage or meters that refuse; the Workflow adapters' problem reader, fixtures, polling event source and composition switch (`workflow-adapters`); the R&G mappers (`rg-mappers`) and the fixture `LlmPort` (`fixture-llm`) |
| `app/` | `main.tsx`, the standalone host page (`standalone-*.test.ts`), the shipped and the dev `runtime.json` against the SDK schema, `workspaceBasename` and routing under `/t/<slug>/tenders` (`remote`), `TenderWorkspaceLayout` (`workspace-layout`) |
| `authz/` | `read:tender` / `update:tender` as the shell grants them: a viewer and a read-only tenant see no writes; the bid decision asks for step-up (`useStepUp`) when the login is too old |
| `tender/` | The pages (the LLM parts of C5, C6, C8, C12 and C16, and the C4 index status and R-6 role, in `llm-screens`, `llm-errors` and `documents-ingestion`, with the fixture `LlmPort` or one that fails): list, intake, access (fixture and, with an injected port, IAM's live grants), activity (through `App`, with one repository method overridden), the other workspace pages and their data hooks (with a fake repository), and the load-failed state |
| `components/` | The UI kit and icons (`presentational`); axe-core over the LLM states (`tender/llm-a11y`: structure, no contrast); the evidence badge, notices, gap report and source list (`llm-components`); the unreadable-diagram path of the bpmn-js graph (`run-progress-graph`; drawing is checked in `browser/`) |
| `hooks/` | `useActorName` and `useDraft` |
| `theme/` | Stored and applied theme mode and app theme, and the tender UI helpers (deadlines, lifecycle tones) |
| `i18n/` | `tenders` messages through the SDK, the `en` catalogue against the source (no missing, unused or unprefixed key: `catalog`), and no hard-coded user-facing text in pages, layouts and components (`tender-text`) |
| `metrics/` | The observability standard for `src/infrastructure/telemetry/metrics.ts` (`metrics`: namespace, suffixes, labels, vocabulary, and loads, load time and actions recorded from the UI) and `.github/scripts/metrics-check.mjs` against the SDK (`metrics-check`) |
| `monitoring/` | `monitoring/` against the metric contract: rules, SLOs and the dashboard use only this remote's metrics, labels and values; every metric is on the dashboard; alerts have runbooks in `docs/observability.md`; SLO objectives equal the alert thresholds. promtool runs separately (`npm run rules-check`, `dashboards-check`) |
| `claude/` | The Claude Code guard hooks in `.claude/hooks` (blocked and allowed inputs) and the `/release` CHANGELOG script |
| `sdk/` | No reimplemented SDK (`dependency-rules`: no hand-rolled HTTP client, raw storage, `Intl` formatting, SWR, axios, ky, Zustand or i18next, and TanStack Query outside `presentation` and `app`), and no module-level name that copies an SDK export or hand-built problem body (`no-sdk-duplicates`) |
| `docs/` | `ARCHITECTURE.md` and `docs/pipeline/README.md` embed each `docs/**/mermaid/*.mmd` exactly |

## `integration/remote-entry.test.tsx`

Builds the `remote` environment of `rsbuild.config.ts` into a temporary directory (`fixtures/remote-build.ts`, in a child process; `dist/` is untouched). It then runs `remoteEntry.js` as a classic script and checks:

- `var __platform_mfe_tenders` is defined synchronously as `{ init, get }`, as the SDK's `loadRemote` reads it;
- every share key the container consumes is one the shell provides, no SDK code is bundled, and the standalone-only SDK `core` is never shared;
- `init(shareScope)` then `get('./App')` renders the tenders list with the test's own React and SDK handed over as the shell's singletons (the signed-in user proves the SDK is the shell's);
- without the shell's SDK the load fails, because there is no fallback copy, and an unknown module is rejected;
- every lazy stylesheet is pinned by its sha384;
- the logos are emitted under `assets/` and loaded from the remote's public path (`__webpack_require__.p`), never a root-relative `/image/…`;
- built with the old `PUBLIC_APP1_URL`, `VITE_APP1_URL` and `PLATFORM_ENVIRONMENT` set, no environment-specific value reaches the bundle (build once, deploy everywhere).

The only stub is the network: `<script>` and `<link>` tags the container appends are answered from the build output.

## Fixtures and setup

- `setup.ts`: for DOM tests, a fresh `createTestPlatform` runtime per test (signed in, `TENDER_ADMIN` grants, `tenders` messages registered) and `resetTenderEdits()`, then DOM and storage cleanup. A file marked `// @vitest-environment node` (the architecture-lint proofs) skips it.
- `fixtures/platform.ts`: `startPlatform()`, the permission sets `TENDER_ADMIN` and `VIEWER`, and `loadShellManifest()`.
- `fixtures/problem.ts`: `serviceUnavailable()`, a 503 `ProblemError` from the SDK registry.
- `fixtures/list-pages.tsx` and `fixtures/repo-overrides.ts`: `renderAt(path)` mounts `App` under `/t/demo/tenders/*`; a test file mocks `app/providers/composition` with `withOverrides` and sets `overrides.repo` to swap one repository method.
- `fixtures/fake-workflow-backend.ts`: `installFakeWorkflowBackend()` replaces `fetch` with a fake Definition, Execution and IAM (a degraded run, a paused run, a 403, failed joins) and records every request; used by `e2e/workflow-api.test.tsx` with the named `TenderRoutes` export.
- `fixtures/workspace-pages.tsx`: `renderPage(page, { repository, tender, telemetry, workflow, route })` renders one workspace page with a `fakeRepository()` and a recording telemetry under the workspace layout's outlet context.
- `fixtures/remote-build.ts`: `buildRemote()`, the temporary remote build.

## Writing tests

- Put a test in the `unit/` folder of the `src/` area it covers; a flow across pages goes in `e2e/`.
- Use the SDK's test platform (`startPlatform`, `platform.Wrapper`) rather than mocking SDK modules, and a fake `TenderRepository` through `TenderServicesProvider` rather than mocking the fixture module.
- A new UI string goes in `src/infrastructure/configuration/locales/en/<screen>.json`. `unit/i18n/catalog.test.ts` fails on a missing, unused or unprefixed key.
