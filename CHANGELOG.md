# Changelog

All notable changes to this remote are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html) as [VERSIONING.md](VERSIONING.md) applies it to the runtime contract.

`0.1.0` (2026-11-11) is this remote's first release: everything built before it is listed in its section below, and `[Unreleased]` holds what has changed since, plus the current *Known gaps* and *Current architecture notes*. The `v0.1.0` tag is pushed after the release pull request merges; nothing is deployed to an environment yet. Its host, web-shell, mounts it from `v0.4.0` (2026-11-11). This file tracks what is true of the tree and what is still outstanding, not a phase-by-phase diary; that is `git log`.

**Format (as web-shell and iam-org-membership keep theirs).** Under `[Unreleased]`, each change sits in a section typed and dated with its topic, newest first: `### Added|Changed|Fixed|Removed|Security (YYYY-MM-DD — topic)`. Each entry is a bold one-line summary, then what changed and why, with the files, tests and checks that prove it. A behaviour change ends with *(Previously: …)*. `### Known gaps` and `### Current architecture notes` at the end of `[Unreleased]` say what is true and outstanding now. Cutting a release turns `[Unreleased]` into `## [X.Y.Z] - YYYY-MM-DD` (`release.yml` needs that heading; `verify-changelog-entry.sh` looks for the version without the `v`).

A pull request that changes the remote, its dependencies, or the image adds an entry under `[Unreleased]`. `.github/workflows/changelog-check.yml` fails a pull request that touches `src/`, `package.json`, `package-lock.json`, `Dockerfile`, `nginx/`, `rsbuild.config.ts`, `config/**`, `public/config/**`, or `index.html` without updating this file.

## [Unreleased]

### Changed (2026-11-28 — Inter only)

- **One typeface, as in web-shell:** `font-sans` in `tailwind.config.js` is `Inter Variable` then the system fonts, and `@fontsource-variable/geist` is removed (`package.json`, `package-lock.json`, the import in `main.tsx`). The remote draws in the same typeface standalone and inside the shell. *(Previously: Geist first, Inter second.)*

### Known gaps

Each gap names what is missing, what it costs today, and who owns closing it. The same list, numbered, is [LLD §15](docs/lld/mfe-tender-lld.md#15-open-items).

- **No tenders API, no upload API.** Rows, registers and intake are fixtures (`src/infrastructure/api/tender-fixtures.ts`). Signed-in edits survive reload in workspace storage (`storage('tenders')`), but that is not a backend: another user never sees them, and a sign-out or workspace switch clears them. Upload and Replace hash the chosen file in the browser and keep only its name and SHA-256; the bytes go nowhere, and parse status never advances. When an API exists, an HTTP `TenderRepository` replaces the fixture adapter in `app/providers/composition.ts` alone. Owner: mfe-tender with the Tender Service.
- **Deployment is not wired.** web-shell `v0.4.0` has the route; each environment still needs the `tenders` manifest entry (absolute `entry`, `integrity`, `ownerDomain: tender_management`, else the metrics stay silent), a same-origin `/remotes/tenders/` ingress until CloudFront (the shell's CSP is `script-src 'self'`), and each standalone deployment's `runtime.json` naming its `environment` and `auth.signInUrl`. Deploy from the `v0.1.0` release's image and manifest entry once the tag is pushed. Owner: platform deployment, mfe-tender.
- **Two routers, one URL.** `react-router-dom` is not shared, so inside web-shell the remote runs its own `BrowserRouter`. When the shell's router changes the URL into `/tenders/…` while tenders is mounted (for example the SDK's `navigate('tenders', …)`), the remote does not re-render, and a remote link to a non-`/tenders` path hits its `*` → `/tenders` redirect instead of leaving. Options: `react-router-dom` as a shared singleton in the preset, or navigating only through the SDK's `navigate` plus `popstate`. Owner: mfe-tender, platform-reactcommon, web-shell.
- **Never run together in a real browser.** web-shell's e2e for the tenders route stubs the entry and its contract suite serves only the dashboard; `test/integration/remote-entry.test.tsx` here builds the share scope itself. Until a joint Playwright run exists, check by hand ([README § Running inside web-shell locally](README.md#running-inside-web-shell-locally)). Owner: web-shell, mfe-tender (web-shell LLD §15 #18).
- **Theme and CSS ownership when embedded.** The remote ships its own Tailwind and daisyUI CSS and sets `data-theme` on the shell's `<html>`; `platform-design-system` does not exist yet, so `src/presentation/components/` and `src/shared/ui/theme/` stay ([ADR 0003](docs/adr/0003-localization-and-components.md)). Owner: web-shell, mfe-tender, platform.
- **Controls that only show a message:** Upload Enquiry and bulk assignment (C1), Translate and Compare (C4), Preview Steps (C7), Request generation and Open Sections, a mock deep link to Drafting (C8), Download (C15). They need the intake, document, workflow and drafting services. Owner: mfe-tender, product.
- **One chunk for every screen.** No route-level lazy loading; within the bundle budget (total 231.6 / 270 KB gzip), but each workspace tab could load on demand. Owner: mfe-tender.
- **English only.** Layout classes are logical (RTL-ready), but the shell must set `<html dir>`, there is no second catalogue, and directional icons are unchecked. Owner: mfe-tender, web-shell.
- **SLOs set on fixtures.** The objectives in `monitoring/slo/tenders.slo.yml` (99.5% of loads succeed, 95% under 2 s) were chosen while a load almost never fails; revisit them when an API is behind the loader, and give them an owner in the platform's Prometheus and Grafana. Tier 1 `platform_web_*` browser metrics are the SDK's and await governance. Owner: mfe-tender, platform observability.
- **Repository settings.** `validate-metrics` needs `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN` to check out platform-gincommon; Dependabot needs the `PACKAGES_READ_TOKEN` secret; `Browser tests` should be a required check. Markdown-only pull requests get no required checks (`ci.yml` ignores `**.md`) and need an override. `release.yml` does not compare `package.json` `version` with the tag. Owner: repository admins.
- **macOS WebKit under Playwright 1.65** occasionally fails a click with `<html> intercepts pointer events` (about 1 run in 30 locally). It does not reproduce in the Linux Playwright container CI uses; reproduce there before chasing it (CONTRIBUTING § Browser-suite note).
- **TanStack Query, Zustand and i18next are not used** ([ADR 0002](docs/adr/0002-server-and-client-state.md), [ADR 0003](docs/adr/0003-localization-and-components.md)). The SDK's `useApi`, storage and catalog stand in until a tenders API and an architecture review say otherwise.
- **Pre-v1.** Platform packages are `1.0.0-alpha.6` and this repo is `0.1.0` (the `v0.1.0` tag is pushed after the release pull request merges). A `v0.x` release does not promise compatibility across minor bumps; [VERSIONING.md](VERSIONING.md) says what would be more disruptive than what.

### Current architecture notes

- **Host and pairing.** web-shell `v0.4.0` or later mounts the remote at `/t/<slug>/tenders/*` with `RemoteBoundary remote="tenders"` and no props; both sides are on platform packages `1.0.0-alpha.6`, and on an upgrade the shell deploys first. The remote consumes `react`, `react/jsx-runtime` and eight SDK subpaths from the shell's share scope (never bundled), and runs its own router under the workspace basename. This remote does not load other remotes.
- **Layers.** `app` (composition root) → `presentation` → `application` → `domain`; `infrastructure` implements the `TenderRepository` and `TenderTelemetry` ports; 13 arch-lint components. Every decision is a pure `plan*` rule that takes "today" and "now" as inputs; commands save the rule's patch; pages get adapters from `TenderServicesProvider` only.
- **State.** Edits live in `storage('tenders')` (`tender.patches`, `tender.lists`) behind an in-memory snapshot for `useSyncExternalStore`, re-read whenever the tab becomes visible. Drafts survive SDK redirects through `useDraft`. No tokens, no raw browser storage.
- **Access.** `UpdateOnly` / `DeleteOnly` (SDK `Can` and `useReadOnly`) by permission, never role name; step-up (`useStepUp`) holds the bid decision and every access change. Audit fields come from `useActorName()`.
- **Telemetry.** Four Tier 3 metrics: `loads_total` and `load_duration_seconds` (the SLIs), `actions_total` (18 actions), `step_up_required_total` (4 actions); closed label sets in `domain/events/tender-events.ts`; rules, SLOs and the dashboard in `monitoring/`. The shell exports; standalone records nothing.
- **Configuration.** Only `BUILD_VERSION` is compiled in. Everything else the standalone page needs is `/config/runtime.json` (`environment`, `auth.signInUrl`); the image's copy ships client `tender-web` and no `environment`. Inside the shell, the shell's file applies.
- **Image.** `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`, `linux/amd64`, nginx 1.31 on 8080 as uid 101 over root-owned files; the runtime stage runs `apk upgrade`. nginx follows the platform's SPA rule (only app routes get `index.html`; dotfiles, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` and missing static files are 404) and sends CORS and CORP on the remote's assets. CI on `main` pushes and Cosign-signs it; a tag publishes version tags and a GitHub Release. Nothing in this repo deploys.
- **Gates.** Coverage 95% on statements, branches, functions and lines, and every `src/domain/` file above 95% (448 tests: 99.12 / 98.02 / 99.81 / 99.18). `COVERAGE_THRESHOLD` overrides `.github/scripts/coverage-gate.mjs` locally; the workflow does not set it. The browser suite runs Chromium, Firefox and WebKit with axe; the image passes Hadolint, Trivy and the smoke suite.
- **Docs.** The [LLD](docs/lld/mfe-tender-lld.md) holds the contract, rules, flows and open items; [ARCHITECTURE.md](ARCHITECTURE.md) the structure and 14 diagrams; `.claude/` the guidance, reviewers and skills (`/release`, `/ci-triage`, `/new-workspace-page` …).

## [0.1.0] - 2026-11-11

### Fixed (2026-11-11 — release tooling, found by the first release)

- **The release-changelog test no longer breaks once a version is cut.** `test/unit/claude/hooks.test.ts` ("accepts the real CHANGELOG.md") always cut `0.1.0` from the real file, so `npm run test:ci` failed as soon as this section existed. It now cuts the next patch after the newest released section. The release skill records it under *Notes from past runs*. *(Previously: the first `/release` run failed step 3.)*
- **The release-tag guard no longer refuses a CHANGELOG that has the section.** `.claude/hooks/guard-release-tag.sh` runs under `set -o pipefail`; `git show …:CHANGELOG.md | grep -qF` stopped reading at the first match, `git show` died of SIGPIPE (141) on a file longer than a pipe buffer, and the hook reported the `0.1.0` section missing. It now reads all of grep's input. New test in `test/unit/claude/hooks.test.ts` (fails without the fix). *(Previously: tagging `v0.1.0` would have been refused.)*

### Changed (2026-11-11 — documentation to iam-org-membership's depth)

- **ARCHITECTURE.md follows iam-org-membership's structure** (643 → ~990 lines). New sections, each with a sequence diagram kept in `docs/architecture/mermaid/`:
  - *Remote load flow (inside web-shell)*: manifest → `remoteEntry.js` → share scope → `./App` → the remote's own router → page, with an owner / failure table (`remote-load-flow.mmd`).
  - *Workspace basename resolution* (`basename-resolution.mmd`), *Read flow* (`read-flow.mmd`), *Write flow* (`write-flow.mmd`), *Step-up flow* (`step-up-flow.mmd`), *Telemetry event flow* (`telemetry-flow.mmd`).
  - *Authorization and gating* (every gate, with web-shell's real role grants), a rewritten *Concurrency* (10 races and their guards, edit idempotency), a checkbox *Host conformance checklist*, and *Review-driven decisions (2026-11-11)*: the nine gaps the review found and how each was closed.
  - The intro gained "Does not own" and a status line. Fixed: Bootstrap's shared-module list, the storage row, the old checklist's router assumption. 14 diagrams, indexed in `docs/architecture/README.md`.
- **README.md follows iam-org-membership's README** (591 → ~770 lines): *Screens and actions overview* (all 14 screens: path, purpose, writes as action → rule with failure codes, gate), *Integrating with the shell and other services* (8 numbered parts: prerequisites, web-shell, IAM permissions, the SDK, Drafting, the future Tender Service, telemetry, errors), *Running inside web-shell locally* (steps 1–5 and troubleshooting), *Observability* → *Alerts and dashboards*, *Tracing and logs*, and *Deployment* → image, pairing with web-shell, per environment, rollback. Fixed: the header's shared-module list and the "shell does not mount `/tenders`" status. *(Previously: a five-line "Loaded by the shell" and no screen catalogue.)*
- **VERSIONING.md**:
  - *What counts as the runtime contract* now lists the real share keys (`react`, `react/jsx-runtime`, eight SDK subpaths), every route, the permissions and step-up, the storage keys, the metric names and closed label values, and the nginx SPA rule and headers.
  - The SemVer examples cover metrics, permissions and stored shapes.
  - New *Before the first tag* and *Deploy alongside web-shell* (iam-org-membership's Helm section).
  - A fuller compatibility matrix.
  - The deploy check targets the image's own origin: the smoke suite keeps only the origin of `SMOKE_BASE_URL`.
  - *(Previously: it listed `react-dom` and `@opentelemetry/api` as consumed, routes relative to the shell's router, and `PUBLIC_*` values.)*
- **CONTRIBUTING.md**:
  - New *Extending* sections: a business rule, a domain contract, a counted action, an approver (step-up) action, other dependency updates, a stored value shown as text, a diagram.
  - The project layout uses the real paths.
  - *Adding a route* uses the remote's own router and the `/new-workspace-page` skill.
  - More contract-protecting tests, the Playwright-container reproduction for WebKit, seven more guardrails and six more documentation-checklist rows.
  - The pull request checklist matches `.github/pull_request_template.md`.
  - Commit style follows the squash-merge practice.
- **This file:** the intro states the release status; *Known gaps* and *Current architecture notes* are rewritten in full.
- **The LLD (revision 1.4) and `.claude/` follow:**
  - LLD Version and Narrative rows, §7 links to each flow's diagram, §12.5 the dependency-update procedure, §15 #9 (unchecked `package.json` version) and new #14 (macOS WebKit flake under Playwright 1.65).
  - `.claude/CLAUDE.md` status, the diagram rule (check it renders), a dependency-update convention.
  - `.claude/operations.md`: how to combine Dependabot PRs, the Playwright container and Trivy rows, release preconditions, and the literal-heading hazard for `release-changelog.mjs`.
  - `.claude/request-flows.md` links each flow's diagram; `.claude/architecture.md` describes the reorganised top-level docs.
  - ARCHITECTURE's *Testing strategy* gains the integration and monitoring rows and the current browser and smoke coverage.
- Checked: every file path and internal anchor in the four documents resolves; `test/unit/docs` (18) and `test/unit/claude` pass.

### Fixed (2026-11-11 — four diagrams did not render)

- **`bootstrap-flow.mmd`, `read-flow.mmd`, `remote-load-flow.mmd` and `write-flow.mmd` failed Mermaid's parser**: a `;` inside a sequence-diagram message ends the statement. The semicolons are now `—`, in each `.mmd` and its fence in `ARCHITECTURE.md`. All 14 architecture and 2 pipeline diagrams were parsed with `mermaid` 11 in Chromium. `bootstrap-flow.mmd` had been broken since it was written; `diagrams.test.ts` only compares text. CONTRIBUTING § Adding or changing a diagram now says to check that a diagram renders. *(Previously: GitHub showed a parse error in place of the bootstrap diagram.)*

### Changed (2026-11-11 — dependency updates)

- **One pull request for every pending update** (Dependabot #3–#7, plus the npm packages):
  - Builder image `node:26-bookworm` digest `fa52d16…` → `a546d3f…`.
  - Actions: `docker/login-action` 4.7.0 → 4.8.0, `sigstore/cosign-installer` 4.1.2 → 4.1.3, `github/codeql-action/upload-sarif` 4.39.1 → 4.39.3, `actions/setup-go` 6.5.0 → 7.0.0 (`validate-metrics.yml`).
  - npm: `@playwright/test` 1.64.1 → 1.65.0 (with the browser job's container `mcr.microsoft.com/playwright:v1.65.0-noble@sha256:6e3fb709…`), `dependency-cruiser` 18.7.0 → 18.7.2, `@rsbuild/core` 2.3.2, `tailwindcss` and `@tailwindcss/postcss` 4.3.5 (one shared copy in the lockfile now), `@vitejs/plugin-react` 6.3.0, `@testing-library/user-event` 14.6.9, `typescript-eslint` 8.72.2.
- **Kept:** the three `@bcbp-solutions-fzc-llc/*` packages stay on web-shell's `1.0.0-alpha.6` (they move by hand, together); `typescript` stays `~6.0.2` because `typescript-eslint` 8.72.2 supports TypeScript `<6.1.0`.
- Checked locally: lint, arch-lint, metrics-check, typecheck, `test:ci` (442 tests; coverage unchanged), build, budget; the browser suite in CI's Playwright 1.65 Linux container (Chromium, Firefox, WebKit: 60 passed over two repeats); the linux/amd64 image with Hadolint, Trivy (0 CRITICAL/HIGH/UNKNOWN) and smoke (24 passed, 1 skipped).

### Fixed (2026-11-11 — review follow-up: decisions, access, rules and labels)

- **A bid decision is saved.** `planBidDecision` now returns a tender patch (`bidDecision`, `bidRationale`, `bidDecidedBy`, `bidDecidedAt`, new optional `TenderDetail` fields) and the new command `recordBidDecision` saves it; the Risk & Bid page shows the recorded decision. The decider is the signed-in approver (`useActorName`), not a typed name. With no advisory on the tender the page shows `—`. *(Previously: success was counted and a confirmation shown, but nothing was saved; anyone could be typed as the decider; a missing advisory showed an invented "BID" at "83%".)*
- **Every access change needs a fresh MFA login.** Granting, changing a grant's expiry and revoking now go through `useStepUp()` like the restriction; `STEP_UP_ACTIONS` adds `access_grant` and `access_revoke` (`docs/observability.md`). A grant's expiry defaults to 90 days from today, and `planAccessGrant` / the new `planGrantExpiry` refuse an expiry before today (`expiry-invalid`). *(Previously: only the restriction was behind step-up, and every new grant defaulted to `2026-12-31` with no check.)*
- **Intake.** After a revisit, Accept used blank classification and regime; the page now starts from the selected package's own values. `planIntakeAcceptance` and `planIntakeRejection` refuse a package that is not pending (`already-decided`), and acceptance needs both values (`fields-required`). *(Previously: a rejected package could be accepted.)*
- **Business rules out of the pages.** New rules `planClarificationResponse`, `planClarificationAcceptance` (only an answered clarification), `planClarificationFollowUp`, `planWorkflowStart` (refuses a complete or abandoned stage: `stage-closed`), `planDocumentUpload` and `planDocumentReplacement` (only a quarantined document: `not-quarantined`). New action label values `clarification_respond`, `clarification_accept`, `clarification_follow_up`, `stage_workflow_start` and `document_replace` (18 actions).
- **Uploads use a real file.** Upload and Replace open a file picker and record the file's name and its SHA-256 (Web Crypto, `shared/utilities/files.ts`); a file still being read when the page goes away is dropped. *(Previously: a timer added a made-up `New-upload.pdf` and Replace renamed the file without one, while counting success.)*
- **Dates are local and formatted.** A clarification's issue date is the local day (`todayCalendarDate`, not `toISOString()`, which was the UTC day); issue dates, grant expiries and task due dates go through `formatDate`.
- **Stored codes are translated for display.** Severity, bid choices, advisory outcome, risk category, grant level, clarification status, document role and parse status, intake status, source, classification and regime, workflow names and states, outcomes, and the default stage steps all show through catalogue keys; an unknown code shows as stored.
- **Smaller fixes.** The filters drawer uses `useDismiss`, so Escape returns focus to the Filters button. The client-response field is hidden from read-only users along with its buttons. The "Record outcome" label is tied to its select. A decision records who entered it (`recordedBy`) when the decider is someone else. The edit cache reads storage again whenever the tab is shown, so edits saved and clears made in another tab are picked up.
- Tests: `test/unit/domain/rule-paths.test.ts` (every new rule both ways), `test/unit/tender/code-labels.test.tsx`, and new cases in the access, intake, register, workspace, list, infrastructure and e2e suites. Access tests use dates relative to today.

### Fixed (2026-11-11 — docs: routing inside web-shell)

- **Inside web-shell the remote runs its own router.** `react-router-dom` is not shared, so under web-shell's router (web-shell PR #67 mounts `/t/:slug/tenders/*`) the remote's `useInRouterContext()` is false and it mounts a `BrowserRouter` with the workspace basename. The LLD (§4.4, §7.1, v1.1), README, ARCHITECTURE (routing text and `routing.mmd`) and `.claude/request-flows.md` said it used the shell's router. New LLD open item 13: the two routers share the URL but not navigation. The web-shell role map path is `src/domain/rules/permissions.ts` (`.claude/CLAUDE.md`, `useTenderAccess.tsx` comment).

### Security (2026-11-11 — runtime image packages)

- **The runtime stage runs `apk upgrade --no-cache`**, as mfe-dashboard's Dockerfile does: the digest-pinned `nginxinc/nginx-unprivileged:1.31-alpine` lags Alpine's security fixes, and its packages failed the Trivy gate with 13 fixed CVEs (CRITICAL `brotli-libs` CVE-2026-111497; HIGH in `curl`/`libcurl`, `libexpat`, `libxslt`, `musl`/`musl-utils`, `zlib`; CI run 42997217462). After the upgrade the linux/amd64 image scans clean (Trivy CRITICAL/HIGH/UNKNOWN: 0), Hadolint passes, smoke 24 passed / 1 skipped, 27 MB. Remove the step once the base image is rebuilt often enough. *(Previously: the image shipped the base's packages as they were.)*

### Added (2026-11-11 — low-level design)

- **[docs/lld/mfe-tender-lld.md](docs/lld/mfe-tender-lld.md)**, in mfe-dashboard's LLD structure: responsibilities, source layout, the runtime contract (container, shared modules, props, routes), SDK usage, the domain model and every `plan*` rule, key flows (mount, standalone, intake, bid decision, access, documents, sign-out, keyboard), authorization, i18n, storage, failure handling, build/image/config/release, security, testing and open items (§15). README, ARCHITECTURE (two diagrams: `routes/index.tsx`, `loadStarted`), `docs/README.md` and `.claude/` (CLAUDE, architecture, wire contracts, request flows, API reference) now describe the current tree, link the LLD, and drop stale references (`src/tests`, `app/routes.tsx`, `useHasPermission`, `app1-url.test.ts`, the pre-SPA-rule nginx table).

### Changed (2026-11-11 — pipeline and nginx aligned with mfe-dashboard)

- **The platform's SPA rule in nginx**, as mfe-dashboard's `nginx/default.conf` (platform-reactcommon `examples/cloudfront/spa-rewrite.js`): only a path whose last segment has no static-asset extension gets `index.html`. Dotfiles (`/.env`, `/.git/…`), the pass-through prefixes `/api`, `/otel`, `/csp-report`, `/config` and `/remotes`, and a missing script, stylesheet, image, font or JSON file are 404. `/assets/` is a `^~` prefix with its own `.map` → 404. `remoteEntry.js`, the hashed chunks and `/assets/` send `Cross-Origin-Resource-Policy: cross-origin`. *(Previously: any unknown path, `/api/…` and `/.env` included, got `index.html` with 200, so a misrouted API call received HTML.)*
- `test/smoke` checks each 404 path, a dotted route (`/tenders/ref.2026` stays the page) and the CORP header in image mode (mfe-dashboard's smoke-script checks); `test/browser/server.ts` follows the same rule. Image smoke: 24 passed, 1 skipped; browser suite: 30 passed.
- `.github/pull_request_template.md` follows mfe-dashboard's: lint, arch-lint, typecheck, budget, browser and metrics checks; the `plan*` rule and catalogue rules; step-up; no compiled-in environment value. *(Previously: it still asked for `PUBLIC_*` build args with Dockerfile defaults, which the build-once change removed.)*
- Every other file in mfe-dashboard's `.github` was already here. This repo keeps its deliberate additions: `validate-metrics.yml`, the bundle budget, metrics and monitoring checks, release source maps, and the browser job in Chromium, Firefox and WebKit.

### Security (2026-11-11 — image)

- **The served files are root-owned.** The Dockerfile no longer copies `dist/` with `--chown=101:101`, so the nginx user can read but not rewrite what it serves. The unused `public/image/logo*.png` (the page imports its logos from `src/assets`) are removed, so the image no longer serves them at `/image/…`.

### Changed (2026-11-11 — tooling)

- `eslint.config.js` ignores `.claude/skills/**/templates` (placeholder component names). The `new-workspace-page` and `sync-from-dashboard` skills moved up to `.claude/skills/<name>/` so Claude Code finds them. Doc fixes: the architecture note on compiled-in values, ADR 0003's file paths, ADR 0004's superseded `PUBLIC_APP1_URL` fallback, and the telemetry port in `.claude/api-reference.md`.

### Fixed (2026-11-11 — production-readiness review)

- **Keyboard use of the shell chrome.** The user menu and the theme picker focus their (checked) item on open, move with the arrows and Home/End, and close on Escape with focus back on their trigger; the profile and language dialogs close on Escape too. One hook, `src/shared/hooks/useDismiss.ts` (mfe-dashboard's; the SDK has no popup primitive), replaces the per-component document listeners. The theme picker is now a `menu` of `menuitemradio` items in two labelled groups (it was a `listbox` with no listbox keyboard model). Tests: `test/unit/components/keyboard.test.tsx`. *(Previously: Escape left them open and focus never moved into or back out of them.)*
- **WCAG 2.1 AA colour contrast.** Brand-coloured text used the brand fill (`#d92672`: 3.98:1 on its soft tint, 2.95:1 on the dark sidebar). It now uses mfe-dashboard's ink tokens, `--aura-primary-ink` and `--aura-primary-on-soft` (`src/shared/ui/theme/aura.css` is now the same file as mfe-dashboard's), and an overdue date is `red-400` in the dark theme. *(Previously: axe found contrast failures on every screen.)*
- **The simulated upload stops when the Documents page goes away** (the interval was never cleared, so it kept saving the list and recording `document_upload` after unmount), and a second upload replaces the first. **A locale the SDK refuses** (`setLocale` rejects with a `RangeError`) closes the language dialog and keeps the current one instead of an unhandled rejection. Tests fail without each fix.
- **`remote-manifest-entry.json` records `ownerDomain: tender_management`**, the owner the SDK prefixes this remote's metrics with, so the entry is copied into the shell's manifest as is; `test/smoke` pins it. *(Previously: `portal`, which an operator had to change or the metrics stayed silent.)*

### Added (2026-11-11 — browser suite)

- **axe-core WCAG 2.1 A/AA** (`test/browser/axe.ts`, `axe-core` dev dependency) on the list, intake, a tender overview, the Documents tab, the open theme picker and user menu, and the dark theme, in Chromium, Firefox and WebKit. axe runs through `page.evaluate`, so the page keeps its real CSP, and waits for colour transitions to finish.
- **A workspace journey:** list → tender → Documents tab → reload of the nested route, under the document policy.

### Fixed (2026-11-11 — browser suite in WebKit)

- **The CSP check in `test/browser/tenders.spec.ts` reads `securitypolicyviolation` events** (directive, element, sample) instead of console text, and excuses exactly one WebKit report: an empty-sample `style-src-attr` violation targeting a native `<select>`, which WebKit raises for its own internal styling of the control (Chromium and Firefox report nothing; no style attribute of ours is involved). Any other violation, in any engine, still fails. *(Previously: the list journey failed in WebKit on every run.)*

### Removed (2026-11-11 — build once, deploy everywhere)

- **No environment-specific value is compiled in.** The build args `PUBLIC_APP1_URL` and `PLATFORM_ENVIRONMENT` are gone (`rsbuild.config.ts`, `src/env.d.ts`, `config/app1Url.ts` and its test, the Dockerfile `ARG`s, the build args in `ci.yml` and `release.yml`). They duplicated what the platform SDK reads from each environment's `/config/runtime.json`: `auth.signInUrl` (alpha.5) and `environment` (alpha.6), as platform-reactcommon's upgrade notes and mfe-dashboard do. `BUILD_VERSION` is the only build-time value. *(Previously: logout fell back to the compiled-in `PUBLIC_APP1_URL`, else `http://localhost:5001`; the standalone identity fell back to the compiled-in `PLATFORM_ENVIRONMENT`.)*
  - Standalone logout without `onLogout` goes to `auth.signInUrl`, else reloads the page root (`defaultLogout`). The environment is the file's, else `local` on the dev server and `prod` in a build (`FALLBACK_ENVIRONMENT`, from `import.meta.env.DEV`).
  - `release.yml` no longer requires the `PUBLIC_APP1_URL` repository variable; each standalone deployment mounts its own `runtime.json` naming its `environment` and `auth.signInUrl` (VERSIONING step 4, `docs/runbook-release.md`).
  - The dev and preview servers serve `config/runtime.local.json` as `/config/runtime.json` (`environment: local`, `auth.signInUrl` the local web-shell), so `npm run dev` still logs out to `http://localhost:5001`. `.env.example` (only the Vite-era `VITE_APP1_URL`) is removed.
  - Tests: `test/integration/remote-entry.test.tsx` builds with the old `PUBLIC_APP1_URL`, `VITE_APP1_URL` and `PLATFORM_ENVIRONMENT` set and finds none of them, nor `localhost:5001`, in the bundle; `runtime-config-files.test.ts` checks `config/runtime.local.json`; the standalone and logout tests follow the new fallbacks.

### Changed (2026-11-11 — platform packages 1.0.0-alpha.6, and nothing the SDK now does)

- **`@bcbp-solutions-fzc-llc/frontend-sdk`, `webpack-preset` and `eslint-plugin` are `1.0.0-alpha.6`**, pinned exactly, peer `^1.0.0-alpha.6`: web-shell's version, so the remote stays level with the shell that loads it (the SDK release is not breaking; the shell is already on it). *(Previously: `1.0.0-alpha.5`.)*
- **The standalone page follows the SDK's alpha.6 start-up order:** load `/config/runtime.json`, set the identity with the file's `environment` (else the build's `PLATFORM_ENVIRONMENT`), then set the config (`src/app/bootstrap/standalone.ts`). alpha.6 refuses a config whose environment differs from an identity already set, so the old order would have rejected a deployed `runtime.json` that names its environment. Test: `test/unit/app/standalone-config-environment.test.ts`. *(Previously: identity first, from the build arg only.)*
- **Removed what alpha.6 does itself** (an audit of `src/` and `test/` against every SDK export):
  - the standalone page's own `console.warn` for a missing `runtime.json`: the SDK logger now writes `warn` and `error` to the console while logging is off, in every environment. `src/` has no `console` call; `test/unit/sdk/dependency-rules.test.ts` now fails one. *(Previously: a second, tender-only console line outside local, dev and test.)*
  - date formatting through `calendarDate()`: the SDK's `formatDate` takes a `YYYY-MM-DD` string (that day in every time zone) and RFC 3339 date-times itself. `calendarDate()` stays for day arithmetic only (days remaining, overdue, the deadline filters), which the SDK does not offer; `dependency-rules.test.ts` fails a `formatDate(calendarDate(…))` or `formatDate(new Date(…))`.
  - `ErrorState` in `presentation/components/ui.tsx` (and its catalogue keys `ui.errorTitle`, `ui.retry`): a second error view next to `LoadFailed` (`isProblemError` + `problemMessage`) and the SDK `MFEErrorBoundary` fallback (trace and request id, Retry), rendered by no page. `LoadingState` (and `ui.loading`) went with it: also rendered by no page.
  - the hand-built 503 `ProblemError` in `test/fixtures/problem.ts`: it is now the SDK's `parseProblemResponse(mockProblem(PlatformProblemTypes.ServiceUnavailable))`. `test/unit/sdk/no-sdk-duplicates.test.ts` now also fails `new ProblemError({ … })`, which is how this one slipped through.
- **Kept, with the reason:** `relativeTime` and the deadline helpers (the SDK has no relative-time or day-difference API), `defaultLogout`'s `location.assign` (the sign-in page is another origin; the SDK's `navigate` is same-origin only), the popups' outside-press listeners and the theme helpers (no SDK equivalent), `newId` (row ids, not the SDK's request ids). The promtool scripts in `.github/scripts`, `fetch-failures.sh` and the `.claude` hooks follow platform-reactcommon's repository tooling; none of the three packages publishes them, so there is nothing to depend on instead.
- `public/config/runtime.json` is checked again to name no `environment` (`runtime-config-files.test.ts`): under alpha.6 an image default with one would decide every deployment's identity.

### Added (2026-11-11 — screen load SLIs, SLOs, rules and dashboard)

- **Screen loads are measured.** Two Tier 3 metrics, `tender_management_tenders_loads_total{resource,outcome}` and `tender_management_tenders_load_duration_seconds{resource,outcome}` (histogram, the SDK's `request_duration` buckets), are recorded for every read through the shared loader (`useFixture` in `presentation/features/tender/useTenderData.ts`). `resource` ∈ `tender_list`, `tender_detail`, `intake`, `workspace_register`; `outcome` ∈ `success`, `error` (the registry's values). Presentation calls the `TenderTelemetry` port's new `loadStarted(resource)`; the adapter in `infrastructure/telemetry/metrics.ts` times it. Both metrics went through the standard's decision tree (not shared across domains or Tender Management services, so Tier 3, no registry PR). *(Previously: a failed load was only a `warn` log; nothing measured availability or latency.)*
- **SLOs, recording rules, alerts and a dashboard** in `monitoring/`: `slo/tenders.slo.yml` (Sloth `prometheus/v1`: 99.5% of loads succeed, 95% of successful loads under 2 s, over 28 days), `prometheus/tenders.rules.yml` (SLI recording rules over 5m–6h windows, usage rules, and the `TenderLoadErrorBudgetBurnFast` / `Slow` multi-window burn alerts and `TenderLoadsSlow`, each with a traffic guard and a runbook in `docs/observability.md`), and `grafana/tenders.json` (uid `mfe-tender`). HPA does not apply (static nginx).
- **CI for them.** `npm run rules-check` (promtool `check rules` and the alert unit tests in `tenders.rules.test.yml`) and `npm run dashboards-check` (promtool over every panel query; `$__range` and `$__interval` now substituted too) run in Validate / Quality in the digest-pinned `prom/prometheus` image, as platform-reactcommon's do. `test/unit/monitoring` keeps rules, SLOs and the dashboard on the metric contract: only this remote's metrics, labels and values; every metric on the dashboard; identity labels kept through aggregations; alerts with severity and an existing runbook anchor; SLO objectives equal to the alert thresholds. `yaml` is a new dev dependency for that test. The metrics-check test now compares the documented inventory with `METRICS` instead of a count.

### Changed (2026-11-11 — tests laid out as mfe-dashboard's)

- **Every Vitest suite lives in `test/`, as in mfe-dashboard.** `src/tests` moved to `test/setup.ts`, `test/fixtures/` and `test/unit/<area>/` (`app`, `architecture`, `authz`, `domain`, `application`, `infrastructure`, `tender`, `components`, `hooks`, `theme`, `i18n`, `metrics`, `sdk`, `docs`), plus `test/e2e/` and the new `test/integration/`. `src/` now holds only the six constitution layers and `assets/`. `vitest.config.ts` runs `test/{unit,integration,e2e}`; `tsconfig.json`, `eslint.config.js` and `.dependency-cruiser.cjs` no longer special-case `src/tests`. New script: `npm run test-integration`. See [test/README.md](test/README.md). *(Previously: Vitest in `src/tests`, per ADR 0004 step 4; a few suites in `test/unit`.)*
- **New suites, as mfe-dashboard's:** `integration/remote-entry.test.tsx` (the built `remoteEntry.js` loaded through a shell share scope: container global, shared keys, no bundled SDK, CSS integrity, asset public path, the `PUBLIC_APP1_URL` fallback), `unit/architecture/layers.test.ts`, `unit/application/use-cases.test.ts` (an in-memory repository), `unit/app/runtime-config-files.test.ts`, `unit/docs/diagrams.test.ts` (every `.mmd` embedded exactly) and `unit/components/keyboard.test.tsx`. 344 tests (from 285); coverage 99.7% statements, 98.6% branches, 100% functions, 99.8% lines.
- **Arch-lint adds mfe-dashboard's named rules.** `.dependency-cruiser.cjs` keeps its component map and adds `presentation-no-sdk-data-access`, `no-telemetry-libraries`, `no-server-state-libraries` (matched by bare name too, so an uninstalled package is still refused) and `src-not-to-test`. Each is proven by a probe in `test/unit/architecture/arch-lint.test.ts`.
- **The coverage gate also holds `src/domain/` above 95% per file** on every metric (the constitution asks for 90%) (`DOMAIN_COVERAGE_THRESHOLD`), as mfe-dashboard's `coverage-gate.mjs` does.

### Fixed (2026-11-11 — relative times)

- **"Yesterday" shows for activity a day old.** `relativeTime` in `presentation/components/ui.tsx` counted hours up to 47, so the `time.yesterday` message was never used. Under 24 hours is now "Nh ago", 24–35 hours "Yesterday", and from 36 hours "Nd ago". *(Previously: "30h ago" for 30 hours.)*

### Added (2026-11-11 — coverage back over the gate)

- **`npm run test:ci` passes the 95% gate again**: 99.7% statements, 98.6% branches, 100% functions, 99.8% lines (from about 82 / 72 / 82 / 85). The domain and application layers are fully covered by their own unit tests (`src/tests/unit/domain/rule-paths.test.ts`), so the constitution's "Domain > 90%" no longer depends on page tests.
- **New suites:** `src/tests/unit/infrastructure` (the fixture adapter through the query use cases, copies, patch subscription, and storage or meters that refuse), `shell-and-components` (layouts, UI kit, theme picker, `useActorName`), `list-and-access-pages` (list, intake, access, activity) and `workspace-pages` (the other workspace screens, the data hooks and the services provider). Fakes go through `TenderServicesProvider`; no production code was changed for them.
- **[ADR 0006](docs/adr/0006-observability-telemetry-provider.md)** maps the constitution's `TelemetryProvider` and observability requirements to the shell's bootstrap and this remote's boundaries, logging, route templates and counters.


### Changed (2026-11-11 — constitution tree and injected adapters)

- **Every module is in the constitution's tree.** `components/` → `presentation/components/`; `hooks/useTenderData`, `useTenderAccess` → `presentation/features/tender/`; `hooks/useDraft`, `useActor` → `shared/hooks/`; `lib/` → `shared/utilities/`; `theme/` → `shared/ui/theme/`; `mocks/tenders.ts` → `infrastructure/api/tender-fixtures.ts`; `APP_ID` → `shared/constants/app.ts`. The re-exports `types/tender.ts`, `data/tenderEdits.ts`, `i18n.ts` and `metrics.ts` are removed. Only `App.tsx` (the `./App` expose), `index.css` and `env.d.ts` stay at the root of `src/`. See [ADR 0005](docs/adr/0005-complete-tree-and-inject-adapters.md). *(Previously: seven folders and four re-export modules sat outside the tree.)*
- **Presentation no longer imports the composition root or infrastructure.** `TenderServicesProvider` (`presentation/features/tender/services.tsx`) carries the `TenderRepository` and a new `TenderTelemetry` port; `app/routes/index.tsx` mounts it with `tenderServices` from `app/providers/composition.ts`. Pages call `useTenderRepository()` and `useTenderTelemetry()`. *(Previously: every page imported `tenderRepository` from `app/providers/composition.ts`, and `recordAction` through `src/metrics.ts`.)*
- **Tender actions are domain events; infrastructure has no React.** The action, outcome and step-up vocabulary and `TenderTelemetry` are `domain/events/tender-events.ts`; `infrastructure/telemetry/metrics.ts` re-exports them and adds the `tenderTelemetry` adapter. `TenderRepository` gains `readPatches()` and `subscribePatches()`, and presentation's `useTenderPatches()` reads them with `useSyncExternalStore`. Metric names, labels and values are unchanged.
- **Layers use the constitution's sub-folder names.** `domain/{entities,value-objects,repositories,events,rules}`, `application/{commands,queries,use-cases}`, `app/routes/`, `app/providers/composition.ts`, and `infrastructure/api/` for the fixture adapter and its samples. Federation still loads `./src/App.tsx`. *(Previously: `domain/tender/`, `application/tender/`, `app/routes.tsx`, `app/composition.ts`, `infrastructure/tender/`.)*
- **Rules follow.** `.dependency-cruiser.cjs` and `eslint.config.js` refuse `app/providers/composition.ts` in presentation and React in infrastructure; `arch-lint.test.ts` and `layer-rules.test.ts` prove it. `metrics-check` reads `APP_ID` from `shared/constants/app.ts`. `tender-text.test.ts` now scans `shared/` too. README, CONTRIBUTING, ARCHITECTURE and three diagrams describe the new tree.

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
- **Screens follow the constitution tree.** Routes are `src/app/routes/index.tsx`, layouts `src/app/layouts`, pages `src/presentation/pages`, and Vitest `src/tests`. `src/App.tsx` re-exports the routes so the shell still loads `./App` from that file. Domain rules and a `TenderRepository` port own tender decisions. The fixture adapter is the implementation until a tenders API exists, wired only in `src/app/providers/composition.ts`. See [docs/adr](docs/adr/README.md).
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
- **Tier 3 metrics:** `tender_management_tenders_actions_total{action,outcome}` and `tender_management_tenders_step_up_required_total{action}` (`src/infrastructure/telemetry/metrics.ts`, SDK `getServiceMeter`). `validate-metrics.yml` runs platform-gincommon's `metricslint check -strict`. The counters register only when web-shell's manifest sets `"ownerDomain": "tender_management"` for `tenders`. The file this build writes already records `tender_management`. See [docs/observability.md](docs/observability.md).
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

Each gap names what is missing, what it costs today, and who owns closing it. The same list, numbered, is [LLD §15](docs/lld/mfe-tender-lld.md#15-open-items).

- **No tenders API, no upload API.** Rows, registers and intake are fixtures (`src/infrastructure/api/tender-fixtures.ts`). Signed-in edits survive reload in workspace storage (`storage('tenders')`), but that is not a backend: another user never sees them, and a sign-out or workspace switch clears them. Upload and Replace hash the chosen file in the browser and keep only its name and SHA-256; the bytes go nowhere, and parse status never advances. When an API exists, an HTTP `TenderRepository` replaces the fixture adapter in `app/providers/composition.ts` alone. Owner: mfe-tender with the Tender Service.
- **Deployment is not wired.** web-shell `v0.4.0` has the route; each environment still needs the `tenders` manifest entry (absolute `entry`, `integrity`, `ownerDomain: tender_management`, else the metrics stay silent), a same-origin `/remotes/tenders/` ingress until CloudFront (the shell's CSP is `script-src 'self'`), and each standalone deployment's `runtime.json` naming its `environment` and `auth.signInUrl`. Needs mfe-tender's first tag. Owner: platform deployment, mfe-tender.
- **Two routers, one URL.** `react-router-dom` is not shared, so inside web-shell the remote runs its own `BrowserRouter`. When the shell's router changes the URL into `/tenders/…` while tenders is mounted (for example the SDK's `navigate('tenders', …)`), the remote does not re-render, and a remote link to a non-`/tenders` path hits its `*` → `/tenders` redirect instead of leaving. Options: `react-router-dom` as a shared singleton in the preset, or navigating only through the SDK's `navigate` plus `popstate`. Owner: mfe-tender, platform-reactcommon, web-shell.
- **Never run together in a real browser.** web-shell's e2e for the tenders route stubs the entry and its contract suite serves only the dashboard; `test/integration/remote-entry.test.tsx` here builds the share scope itself. Until a joint Playwright run exists, check by hand ([README § Running inside web-shell locally](README.md#running-inside-web-shell-locally)). Owner: web-shell, mfe-tender (web-shell LLD §15 #18).
- **Theme and CSS ownership when embedded.** The remote ships its own Tailwind and daisyUI CSS and sets `data-theme` on the shell's `<html>`; `platform-design-system` does not exist yet, so `src/presentation/components/` and `src/shared/ui/theme/` stay ([ADR 0003](docs/adr/0003-localization-and-components.md)). Owner: web-shell, mfe-tender, platform.
- **Controls that only show a message:** Upload Enquiry and bulk assignment (C1), Translate and Compare (C4), Preview Steps (C7), Request generation and Open Sections, a mock deep link to Drafting (C8), Download (C15). They need the intake, document, workflow and drafting services. Owner: mfe-tender, product.
- **One chunk for every screen.** No route-level lazy loading; within the bundle budget (total 231.6 / 270 KB gzip), but each workspace tab could load on demand. Owner: mfe-tender.
- **English only.** Layout classes are logical (RTL-ready), but the shell must set `<html dir>`, there is no second catalogue, and directional icons are unchecked. Owner: mfe-tender, web-shell.
- **SLOs set on fixtures.** The objectives in `monitoring/slo/tenders.slo.yml` (99.5% of loads succeed, 95% under 2 s) were chosen while a load almost never fails; revisit them when an API is behind the loader, and give them an owner in the platform's Prometheus and Grafana. Tier 1 `platform_web_*` browser metrics are the SDK's and await governance. Owner: mfe-tender, platform observability.
- **Repository settings.** `validate-metrics` needs `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN` to check out platform-gincommon; Dependabot needs the `PACKAGES_READ_TOKEN` secret; `Browser tests` should be a required check. Markdown-only pull requests get no required checks (`ci.yml` ignores `**.md`) and need an override. `release.yml` does not compare `package.json` `version` with the tag. Owner: repository admins.
- **macOS WebKit under Playwright 1.65** occasionally fails a click with `<html> intercepts pointer events` (about 1 run in 30 locally). It does not reproduce in the Linux Playwright container CI uses; reproduce there before chasing it (CONTRIBUTING § Browser-suite note).
- **TanStack Query, Zustand and i18next are not used** ([ADR 0002](docs/adr/0002-server-and-client-state.md), [ADR 0003](docs/adr/0003-localization-and-components.md)). The SDK's `useApi`, storage and catalog stand in until a tenders API and an architecture review say otherwise.
- **Pre-v1.** Platform packages are `1.0.0-alpha.6` and this repo is `0.0.0` with no tag. The contract in [VERSIONING.md](VERSIONING.md) is descriptive until the first tag, and a `v0.x` tag does not promise compatibility across minor bumps.

### Current architecture notes

- **Host and pairing.** web-shell `v0.4.0` or later mounts the remote at `/t/<slug>/tenders/*` with `RemoteBoundary remote="tenders"` and no props; both sides are on platform packages `1.0.0-alpha.6`, and on an upgrade the shell deploys first. The remote consumes `react`, `react/jsx-runtime` and eight SDK subpaths from the shell's share scope (never bundled), and runs its own router under the workspace basename. This remote does not load other remotes.
- **Layers.** `app` (composition root) → `presentation` → `application` → `domain`; `infrastructure` implements the `TenderRepository` and `TenderTelemetry` ports; 13 arch-lint components. Every decision is a pure `plan*` rule that takes "today" and "now" as inputs; commands save the rule's patch; pages get adapters from `TenderServicesProvider` only.
- **State.** Edits live in `storage('tenders')` (`tender.patches`, `tender.lists`) behind an in-memory snapshot for `useSyncExternalStore`, re-read whenever the tab becomes visible. Drafts survive SDK redirects through `useDraft`. No tokens, no raw browser storage.
- **Access.** `UpdateOnly` / `DeleteOnly` (SDK `Can` and `useReadOnly`) by permission, never role name; step-up (`useStepUp`) holds the bid decision and every access change. Audit fields come from `useActorName()`.
- **Telemetry.** Four Tier 3 metrics: `loads_total` and `load_duration_seconds` (the SLIs), `actions_total` (18 actions), `step_up_required_total` (4 actions); closed label sets in `domain/events/tender-events.ts`; rules, SLOs and the dashboard in `monitoring/`. The shell exports; standalone records nothing.
- **Configuration.** Only `BUILD_VERSION` is compiled in. Everything else the standalone page needs is `/config/runtime.json` (`environment`, `auth.signInUrl`); the image's copy ships client `tender-web` and no `environment`. Inside the shell, the shell's file applies.
- **Image.** `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`, `linux/amd64`, nginx 1.31 on 8080 as uid 101 over root-owned files; the runtime stage runs `apk upgrade`. nginx follows the platform's SPA rule (only app routes get `index.html`; dotfiles, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` and missing static files are 404) and sends CORS and CORP on the remote's assets. CI on `main` pushes and Cosign-signs it; a tag publishes version tags and a GitHub Release. Nothing in this repo deploys.
- **Gates.** Coverage 95% on statements, branches, functions and lines, and every `src/domain/` file above 95% (442 tests: 99.12 / 98.02 / 99.81 / 99.18). `COVERAGE_THRESHOLD` overrides `.github/scripts/coverage-gate.mjs` locally; the workflow does not set it. The browser suite runs Chromium, Firefox and WebKit with axe; the image passes Hadolint, Trivy and the smoke suite.
- **Docs.** The [LLD](docs/lld/mfe-tender-lld.md) holds the contract, rules, flows and open items; [ARCHITECTURE.md](ARCHITECTURE.md) the structure and 14 diagrams; `.claude/` the guidance, reviewers and skills (`/release`, `/ci-triage`, `/new-workspace-page` …).
