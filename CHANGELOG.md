# Changelog

All notable changes to this remote are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html) as described in [VERSIONING.md](VERSIONING.md).

Nothing is tagged yet. `package.json` `version` is `0.0.0`. Everything that is true of the tree today is listed under `[Unreleased]`. The first Git tag will move those notes into a dated `## [X.Y.Z]` section.

## [Unreleased]

### Added

- Module Federation remote `tenders` exposing `./App` (`remoteEntry.js`). React and the OpenTelemetry API are shared singletons from the platform preset.
- Tender screens C1–C8 and tracking screens C12–C17 under `/t/:slug/tenders/*`, with mock fixtures in `src/mocks/tenders.ts`. Drafting C9–C11 remains out of scope.
- Host contract: optional `userLabel` and `onLogout`. Without `onLogout`, logout navigates to `PUBLIC_APP1_URL` (default `http://localhost:5001`), or to `auth.signInUrl` when `/config/runtime.json` sets it.
- Standalone routing on port **5003**: `/` and unknown paths redirect to `/tenders`. Inside the shell's router the same pages are relative under `/t/:slug/tenders/*`.
- Image builds on `node:26-bookworm` and serves from `nginx-unprivileged:1.31-alpine`, both digest-pinned to match `mfe-dashboard`.
- Theme stored through the platform SDK (`appTheme` and `themeMode`), not raw `localStorage`.
- Unprivileged nginx config on port **8080** (`GET /healthz` returns `ok`, `remoteEntry.js` is not cached).
- Tests under `src/tests/unit` and `src/tests/e2e`. `npm run test:ci` runs Vitest plus the 95% gate (`.github/scripts/coverage-gate.mjs`).
- Pre-commit hook (`.githooks/pre-commit`, installed with `npm run hooks:install`).
- Tier 3 metrics under the Enterprise Platform Observability Standard: `tender_management_tenders_actions_total{action,outcome}` and `tender_management_tenders_step_up_required_total{action}` (`src/infrastructure/telemetry/metrics.ts`, SDK `getServiceMeter`). The CI gate `validate-metrics.yml` runs platform-gincommon's `metricslint check -strict` on the inventory. Requires `"ownerDomain": "tender_management"` for `tenders` in web-shell's remote manifest. See [docs/observability.md](docs/observability.md).
- Form drafts (bid rationale and decider, reject, restrict, grant, withdraw, decision, clarification, gap and stage override fields) survive SDK sign-in, step-up MFA and reload redirects through `useDraft`, scoped per tender in session storage.
- All screen text is in the message catalog (`src/infrastructure/configuration/locales/en/<screen>.json`), guarded by `src/tests/unit/catalog.test.ts`.
- Grant expiry is edited inline with a date input. Grantor and "corrected by" record the signed-in user. Client-side row ids use `crypto.randomUUID`.
- Layout uses logical (start/end) classes, so the shell renders correctly right to left.
- Signed-in edits (intake decisions, workspace lists, workflow, owner, outcome, withdrawal, restriction) are stored in the workspace through the SDK until a tenders API exists. A reload keeps them. Standalone has no session, so those writes are dropped and a banner says to sign in through the shell.
- Profile shows the signed-in name and email. Language lists the locales from runtime config and calls `setLocale`.
- Production builds emit hidden JavaScript source maps. nginx answers `*.map` with 404, so the maps stay in the image and are not served.
- Tender decisions (award, withdraw, restrict, intake, grants, gaps, and the other screen commands) go through domain rules and a `TenderRepository` port. The fixture adapter is the implementation until a tenders API exists. Routes and the `./App` expose are unchanged. See [docs/adr](docs/adr/README.md).
- Workspace storage, Tier 3 metrics, and the message catalog now live under `src/infrastructure` (`storage`, `telemetry`, `configuration`). `src/data/tenderEdits.ts`, `src/metrics.ts`, and `src/i18n.ts` re-export those modules, so existing imports keep working.
- Pages, layouts, and tests follow the constitution tree. Routes are `src/app/routes.tsx`, layouts `src/app/layouts`, pages `src/presentation/pages`, and Vitest `src/tests`. `src/App.tsx` re-exports the routes so the shell still loads `./App` from that file.
- GitHub Actions pipeline (`ci`, `validate-test`, `validate-quality`, `validate-metrics`, `changelog-check`, `release`), Dependabot, and issue and PR templates. See [docs/pipeline](docs/pipeline/README.md).
- Quality gate matches web-shell: ESLint with no warnings, architecture lint (`.dependency-cruiser.cjs`), `metrics-check` against the SDK meters, and `tsc`. The test gate also enforces a gzip bundle budget. A release keeps hidden source maps as a workflow artifact and does not attach them to the GitHub Release. Dependabot reads GitHub Packages with `PACKAGES_READ_TOKEN`.
- Architecture lint uses web-shell's component map: each folder's allowed dependencies are declared, and ESLint repeats the domain, application and infrastructure rules (pages may still call the SDK and the composition root). `src/tests/unit/arch-lint.test.ts` and `layer-rules.test.ts` prove each rule fires.
- The image smoke gate runs `test/smoke` (the shell's GET-only suite, for this remote's document, `remoteEntry.js`, manifest integrity and runtime config). A browser job runs the production standalone build in Chromium, Firefox and WebKit (`test/browser`) and gates push. The host's contract suite stays in web-shell.
- Operator docs: this changelog, [README.md](README.md), [VERSIONING.md](VERSIONING.md), [CONTRIBUTING.md](CONTRIBUTING.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [docs/](docs/README.md).

### Removed

- Drafting sidebar menu (no remote serves `/drafting`; the links fell back to `/tenders`), the hard-coded notification count, the static "Available" status, and Holiday management (no calendar API).

### Fixed

- Dashboard and User management links reach the dashboard remote through the shell instead of bouncing back to `/tenders`.
- Clarifications selects a row once the list has loaded (it started with nothing selected).
- Overdue deadline styling no longer depends on the English label text.
- A failed intake load shows the error and a retry. Assign workflow, reassign ownership, save outcome, and withdraw update the open tender. Restrict tender opens Restriction & Access, where the existing step-up confirmation applies the restriction.
- Dropdown labels live in the catalog. The stored value stays the English code.

### Known gaps

- Tender data is mocked in the browser. There is no tenders API. Signed-in edits survive reload in workspace storage; they are not a backend. The shell owns sign-in. Standalone stays anonymous.
- `validate-metrics` needs the `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN` secret to check out `platform-gincommon`.
- Metrics stay silent unless the shell manifest sets `ownerDomain: tender_management` for `tenders`. The local manifest entry is restored. The shell still has no `/tenders` route, so it does not mount this remote until that route exists.
- Pre-v1: platform packages are `1.0.0-alpha.5` and this repo is `0.0.0` with no tag. The contract in [VERSIONING.md](VERSIONING.md) is descriptive until the first tag.

### Current architecture notes

- Image (planned): `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`, `linux/amd64`, listen 8080, `USER 101`.
- The shell loads this remote. This remote does not load other remotes.
