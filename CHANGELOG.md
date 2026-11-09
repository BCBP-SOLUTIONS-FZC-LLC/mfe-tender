# Changelog

All notable changes to this remote are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html) as [VERSIONING.md](VERSIONING.md) applies it to the runtime contract.

Nothing is tagged yet. `package.json` `version` is `0.0.0`. This file tracks what is true of the tree and what is still outstanding. The development diary, when one is needed, is `git log`.

**Format (as web-shell keeps its).** Under `[Unreleased]`, each change sits in a section typed and dated with its topic, newest first: `### Added|Changed|Fixed|Removed|Security (YYYY-MM-DD — topic)`. Each entry is a bold one-line summary, then what changed and why, with the files, tests and checks that prove it. A behaviour change ends with *(Previously: …)*. `### Known gaps` and `### Current architecture notes` at the end of `[Unreleased]` say what is true and outstanding now. Cutting a release turns `[Unreleased]` into `## [X.Y.Z] - YYYY-MM-DD` (`release.yml` needs that heading; `verify-changelog-entry.sh` looks for the version without the `v`).

A pull request that changes the remote, its dependencies, or the image adds an entry under `[Unreleased]`. `.github/workflows/changelog-check.yml` fails a pull request that touches `src/`, `package.json`, `package-lock.json`, `Dockerfile`, `nginx/`, `rsbuild.config.ts`, `config/**`, `public/config/**`, or `index.html` without updating this file.

## [Unreleased]

### Added (2026-11-10 — metrics-check tests)

- **`test/unit/metrics-check.test.ts` locks `.github/scripts/metrics-check.mjs`.** The SDK's verdict, literal meter names (including `METRICS.<key>`), the inventory scan, and this remote's two counters. A `###` label table is not part of the inventory. `npm test` runs the file. Smoke and browser stay on their own commands.
- **`test/unit/no-sdk-duplicates.test.ts` and `test/unit/tender-text.test.ts` lock the same guards as the shell.** A module-level name must not copy an SDK export (`formatDate` in `ui.tsx` is the ISO-date wrapper around the SDK's, and is the one exception). Pages, layouts and components must not hard-code user-facing text. The theme picker's daisyUI heading is `theme.daisy`. `npm run test-unit` and `npm run test-e2e` run the Vitest layers; sign-in integration stays in web-shell.

### Changed (2026-11-10 — browser suite)

- **`test/browser` serves `dist/` with the document policy.** `server.ts` follows `nginx/default.conf` (SPA fallback, immutable `/assets/`, `remoteEntry.js`, `runtime.json`, `404` for `*.map`) and reads the policy from `nginx/document-headers.conf`. The list case fails on a CSP console report, a third-party request, or a font that is not under `/assets/`. There is still no fake identity provider. Gzip and the image's deleted source maps stay in `test/smoke`.
  *(Previously: `rsbuild preview` on port 5014, which sends no document policy.)*

### Changed (2026-11-10 — versioning)

- **[VERSIONING.md](VERSIONING.md) follows web-shell's outline for this remote.** SemVer on the `tenders` contract, the image tag scheme, Cosign, the release assets, and the maintainer steps in `release.yml`. Nothing is tagged. `react-router-dom` is not a shared singleton. The release tarball is `mfe-tender_<git tag>_dist.tar.gz`, and the shell manifest must set `ownerDomain` to `tender_management`.

### Changed (2026-11-10 — README)

- **[README.md](README.md) follows web-shell's outline for this remote.** What the browser sees, the federation contract, nginx, validation, the layer rules, local flows, configuration, security, observability, deployment and the image. The theme is SDK storage, logout uses `auth.signInUrl` then `PUBLIC_APP1_URL`, and the image sends its own document CSP. Sign-in stays with web-shell.

### Changed (2026-11-10 — contributing guide)

- **[CONTRIBUTING.md](CONTRIBUTING.md) follows web-shell's outline for this remote.** Setup, the constitution folders, how to add a route, a rule, a use case, catalogue text, a metric and an nginx location, the tests that pin the contract, the architecture-lint table, and the pull request and release steps. Sign-in, Keycloak and the host's contract suite stay with web-shell.

### Changed (2026-11-10 — architecture document)

- **[ARCHITECTURE.md](ARCHITECTURE.md) follows web-shell's outline for this remote.** Constitution layers, the standalone bootstrap (the shell never runs it), routing, SDK storage, the fixture repository, nginx caching, the two Tier 3 counters, the image, and the threat notes. Sign-in, MFA and Trusted Types stay with web-shell. Pages still call the SDK and the composition root, and that edge is stated. The eight diagrams match `docs/architecture/mermaid`, indexed from [docs/architecture/README.md](docs/architecture/README.md). `scripts/check-architecture-diagrams.mjs` fails when a fence and its `.mmd` differ.

### Changed (2026-11-10 — pipeline documentation)

- **[docs/pipeline](docs/pipeline/README.md) and the README CI section describe the pipeline the way web-shell's do.** Job gates, the changelog check, local equivalents, and where a new check belongs. The embedded diagrams match `docs/pipeline/mermaid`. [docs/runbook-image-scan.md](docs/runbook-image-scan.md) covers the image smoke gate, including `test/smoke`.

### Added (2026-11-10 — image smoke and browser gates)

- **The image smoke gate runs `test/smoke`.** The suite is the shell's GET-only checks, for this remote's document, `remoteEntry.js`, manifest integrity and runtime config (`auth.clientId` `tender-web`). `.github/scripts/smoke-tests.sh` starts the container, checks size, `/healthz`, the container global `var __platform_mfe_tenders;` and that no `*.map` is in the image, then runs `npm run test-smoke` with `SMOKE_MODE=image`. The same file checks a deployment with `SMOKE_MODE=live`.
- **A browser job gates push.** `test/browser` (`@playwright/test` `1.64.1`) runs the production standalone build in Chromium, Firefox and WebKit: the list, the signed-out banner, a nested reload whose scripts stay root-absolute, and an unknown path returning to `/tenders`. The host's contract suite stays in web-shell.

### Added (2026-11-09 — architecture lint)

- **Architecture lint uses web-shell's component map.** `.dependency-cruiser.cjs` declares each folder's allowed dependencies (`dependency-cruiser` `18.7.0`, pinned exactly). `npm run arch-lint` fails an undeclared dependency, a file in no component, a cycle or an unresolvable import. ESLint repeats the domain, application and infrastructure rules. Pages may still call the SDK and the composition root; those edges are declared, and presentation still may not import `infrastructure/` or touch the network, storage or navigation itself. `src/tests/unit/arch-lint.test.ts` and `layer-rules.test.ts` prove each rule fires. The step runs in `validate-quality`.

### Changed (2026-11-09 — CI, the quality gate, and release source maps)

- **GitHub Actions matches the shell's gates that this remote can pass.** Workflows: `ci`, `validate-test`, `validate-quality`, `validate-metrics`, `changelog-check`, `release`. Dependabot, issue templates and the pull request template are included. See [docs/pipeline](docs/pipeline/README.md).
- **`validate-quality` is ESLint with no warnings, architecture lint, `metrics-check` against the SDK meters, and `tsc`.** `validate-test` also enforces the gzip bundle budget (`npm run budget`). Dependabot reads GitHub Packages with `PACKAGES_READ_TOKEN` and ignores the three `@bcbp-solutions-fzc-llc/*` packages so they move together.
- **Production builds emit hidden JavaScript source maps, then the image deletes them.** nginx answers `*.map` with 404. A release keeps the maps as the workflow artifact `sourcemaps-<tag>` (90 days) and does not attach them to the GitHub Release. The release asset is `mfe-tender_<tag>_dist.tar.gz` plus checksums, `remote-manifest-entry.json`, the SBOM and the provenance file.
- **The image builds on `node:26-bookworm` and serves from `nginxinc/nginx-unprivileged:1.31-alpine`, both digest-pinned.** Listen **8080**, `USER 101`, `GET /healthz` returns `ok`, `remoteEntry.js` is `no-cache`. Hashed chunks are immutable. The document, the SPA routes and `/config/runtime.json` revalidate. `npm_token` is a BuildKit secret.
  *(Previously: workflows were still to be copied, and an earlier note in this file said the maps stayed in the image.)*

### Changed (2026-11-09 — the platform SDK and the constitution layers)

- **The remote is `tenders`, built with Rsbuild and the platform preset.** Expose `./App` from `src/App.tsx`, container `__platform_mfe_tenders`. React and `@opentelemetry/api` are strict singletons shared from the shell. `@bcbp-solutions-fzc-llc/frontend-sdk`, `webpack-preset` and `eslint-plugin` are `1.0.0-alpha.5`, pinned exactly. Vite and `VITE_*` are gone. Fonts on the standalone page are self-hosted Geist and Inter.
  *(Previously: a Vite remote named `app3`, sharing `react`, `react-dom` and `react-router-dom` itself.)*
- **Screens follow the constitution tree.** Routes are `src/app/routes.tsx`, layouts `src/app/layouts`, pages `src/presentation/pages`, and Vitest `src/tests`. `src/App.tsx` re-exports the routes so the shell still loads `./App` from that file. Domain rules and a `TenderRepository` port own tender decisions. The fixture adapter is the implementation until a tenders API exists, wired only in `src/app/composition.ts`. See [docs/adr](docs/adr/README.md).
- **Workspace storage, Tier 3 metrics and the message catalog live under `src/infrastructure`** (`storage`, `telemetry`, `configuration`). `src/data/tenderEdits.ts`, `src/metrics.ts` and `src/i18n.ts` re-export them. TanStack Query, Zustand and i18next are not added.
- **Standalone routing on port 5003 sends `/` and unknown paths to `/tenders`.** Inside the shell's router the same pages are relative under `/t/:slug/tenders/*`.
  *(Previously: `/` redirected to `/t/demo/tenders`.)*
- **Host contract: optional `userLabel` and `onLogout`.** Without `onLogout`, logout navigates to `auth.signInUrl` when `/config/runtime.json` sets it, else `PUBLIC_APP1_URL` (default `http://localhost:5001`).
  *(Previously: logout used `VITE_APP1_URL` only.)*
- **Theme is SDK `storage('tenders')`, keys `appTheme` and `themeMode`.** Writes are ignored until someone is signed in, so standalone resets on reload.
  *(Previously: raw `localStorage` keys `bcbp.appTheme` and `bcbp.themeMode`.)*
- **Signed-in edits persist in that same store** until a tenders API exists: intake decisions, workspace lists, workflow, owner, outcome, withdrawal, restriction. A reload keeps them. Standalone has no session, so those writes are dropped and a banner says to sign in through the shell. A fixture seeds a list only when nothing is stored.
- **Form drafts survive SDK sign-in, step-up and reload redirects** through `useDraft`, scoped per tender in session storage (bid rationale and decider, reject, restrict, grant, withdraw, decision, clarification, gap and stage override fields).
- **All screen text is in the message catalog** (`src/infrastructure/configuration/locales/en/<screen>.json`), guarded by `src/tests/unit/catalog.test.ts`. Dropdown labels live in the catalog. The stored value stays the English code. Layout uses logical (start/end) classes.
- **Tier 3 metrics:** `tender_management_tenders_actions_total{action,outcome}` and `tender_management_tenders_step_up_required_total{action}` (`src/infrastructure/telemetry/metrics.ts`, SDK `getServiceMeter`). `validate-metrics.yml` runs platform-gincommon's `metricslint check -strict`. The counters register only when web-shell's manifest sets `"ownerDomain": "tender_management"` for `tenders`. The file this build writes records `portal`. See [docs/observability.md](docs/observability.md).
- **Profile shows the signed-in name and email.** Language lists the locales from runtime config and calls `setLocale`. Grant expiry is edited inline. Grantor and "corrected by" record the signed-in user. Client-side row ids use `crypto.randomUUID`.
- **Tests are `src/tests/unit` and `src/tests/e2e`.** `npm run test:ci` runs Vitest plus the 95% gate (`.github/scripts/coverage-gate.mjs`). The pre-commit hook is `.githooks/pre-commit` (`npm run hooks:install`).
  *(Previously: tests lived under `test/unit` and `test/e2e`, and `test:ci` could fail the coverage gate.)*

### Fixed (2026-11-09 — screen behaviour)

- **Dashboard and User management leave this remote.** The links reach the dashboard remote through the shell.
  *(Previously: they bounced back to `/tenders`.)*
- **A failed intake load shows the error and a retry.** Assign workflow, reassign ownership, save outcome and withdraw update the open tender. Restrict tender opens Restriction & Access, where the existing step-up confirmation applies the restriction.
- **Clarifications selects a row once the list has loaded.**
  *(Previously: the list opened with nothing selected.)*
- **Overdue deadline styling no longer depends on the English label text.**

### Removed (2026-11-09 — screens with nowhere to go)

- **Drafting sidebar menu.** No remote serves `/drafting` from here; the links fell back to `/tenders`. Drafting C9–C11 stays another remote. Opening Sections from Deliverables links away.
- **The hard-coded notification count, the static "Available" status, and Holiday management.** There is no calendar API.

### Added (2026-11-04 — the first tenders remote)

- **Tender screens C1–C8 and tracking screens C12–C17**, with fixtures in `src/mocks/tenders.ts`. Drafting C9–C11 was out of scope then and still is. Operator docs started here: this changelog, [README.md](README.md), [VERSIONING.md](VERSIONING.md), [CONTRIBUTING.md](CONTRIBUTING.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [docs/](docs/README.md). The 2026-11-09 sections replace the Vite remote those docs first described.

### Known gaps

- **Tender data is mocked in the browser.** There is no tenders API. Signed-in edits survive reload in workspace storage; they are not a backend. The shell owns sign-in. Standalone stays anonymous.
- **`validate-metrics` needs `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN`** to check out `platform-gincommon`.
- **Metrics stay silent unless the shell manifest sets `ownerDomain: tender_management` for `tenders`.** The entry this build writes (`remote-manifest-entry.json`) records `portal`. The shell still has no `/tenders` route, so it does not mount this remote until that route exists.
- **`platform-design-system` does not exist yet.** `src/components/`, `src/hooks/`, `src/theme/` and `src/lib/` stay until it does ([ADR 0004](docs/adr/0004-incremental-structure-migration.md)).
- **Pre-v1.** Platform packages are `1.0.0-alpha.5` and this repo is `0.0.0` with no tag. The contract in [VERSIONING.md](VERSIONING.md) is descriptive until the first tag. A `v0.x` tag would not promise compatibility across minor bumps.

### Current architecture notes

- Image: `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`, `linux/amd64`, listen 8080, `USER 101`. CI on `main` pushes it. A tag publishes image tags and a GitHub Release. Nothing in this repo deploys.
- The shell loads this remote. This remote does not load other remotes.
- Only `PUBLIC_APP1_URL`, `PLATFORM_ENVIRONMENT` and `BUILD_VERSION` are compiled in. Everything else the standalone page needs is `/config/runtime.json`. Inside the shell, the shell has already loaded that file.
- The image's `public/config/runtime.json` ships client `tender-web` and no `environment`. Each deployment mounts its own file.
- Coverage is enforced in CI at 95% on statements, branches, functions and lines. `COVERAGE_THRESHOLD` can override `.github/scripts/coverage-gate.mjs` locally. The workflow does not set it.
