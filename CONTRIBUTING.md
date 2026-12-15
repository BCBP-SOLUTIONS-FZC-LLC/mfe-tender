# Contributing

This is the tenders remote for the BCBP micro-frontend platform. This guide covers development setup, how to extend the remote, test requirements, and the pull request process for `mfe-tender`.

Product behavior is described in [README.md](./README.md). Module layout, the runtime flows and the image are described in [ARCHITECTURE.md](./ARCHITECTURE.md); the contract, every rule and the open items in the [LLD](./docs/lld/mfe-tender-lld.md). Image tags and releases are described in [VERSIONING.md](./VERSIONING.md). Claude Code guidance, reviewers and skills are in [`.claude/`](./.claude/CLAUDE.md).

## Prerequisites

- Node.js 26 (`.nvmrc`, CI, and the image builder)
- npm
- A GitHub token with `read:packages`, SSO-authorised for the organisation, exported as `NODE_AUTH_TOKEN`
- Docker, when you want a production-image smoke run

`@bcbp-solutions-fzc-llc/frontend-sdk`, `webpack-preset` and `eslint-plugin` are private packages on GitHub Packages. `.npmrc` maps the scope to `https://npm.pkg.github.com` and reads the token from `NODE_AUTH_TOKEN`. Everything else comes from the public registry through the committed `package-lock.json`.

## Development setup

```bash
git clone https://github.com/BCBP-SOLUTIONS-FZC-LLC/mfe-tender
cd mfe-tender
gh auth refresh -s read:packages
export NODE_AUTH_TOKEN=$(gh auth token)
npm ci
npm run hooks:install     # copies .githooks/pre-commit into .git/hooks
npm run dev               # standalone page on http://localhost:5003
npm run lint              # ESLint with the platform rules
npm run arch-lint         # component boundaries (.dependency-cruiser.cjs)
npm run metrics-check     # the metrics against the SDK
npm run rules-check       # promtool: monitoring rules and alert unit tests (Docker)
npm run dashboards-check  # promtool: the dashboard's PromQL (Docker)
npm run typecheck         # tsc over src/ and the test configs
npm run test:ci           # unit, integration and e2e, then the 95% coverage gate
npm run test-unit         # test/unit
npm run test-integration  # test/integration (the built remote)
npm run test-e2e          # test/e2e
npm run test-contract     # test/contract: the Workflow and IAM adapters against the pinned Swagger (contracts:check, contracts:pin)
npm run build             # tsc and the production bundle
```

`npm test` runs the same Vitest suite without the coverage gate. The suite uses happy-dom and does not need Docker. Docker is required for building the image and for `npm run test-smoke` against it.

Open `http://localhost:5003`. `/` and unknown paths go to `/tenders`. The dev server serves `config/runtime.local.json` as `/config/runtime.json` (`environment: local`, `auth.signInUrl` the local web-shell), so logout without an `onLogout` prop goes to `http://localhost:5001`; a page with no `auth.signInUrl` reloads its root. The shell is a separate repository on port **5001**; web-shell `v0.4.0` and later mount this remote at `/t/<slug>/tenders/*`. To run the two together, signed in, follow [README.md § Running inside web-shell locally](./README.md#running-inside-web-shell-locally).

Local ports: this remote **5003**, the shell **5001**. Playwright binds an ephemeral port on `127.0.0.1` (`test/browser/server.ts`). The production image listens on **8080**. Map it to another host port (`docker run -p 18080:8080`).

`npm run hooks:install` copies `.githooks/pre-commit` into `.git/hooks/pre-commit`. Run it again after that file changes. On each commit the hook refuses a staged `.env` or `docker.local.env`, HTML entities in `.github/workflows` or `.github/scripts`, CRLF in `.github/scripts`, workflows, `Dockerfile`, `nginx/` or `.githooks`, a `FROM` line that is not `image:tag@sha256:…`, and a missing `.dockerignore`, then runs `tsc --noEmit`. ESLint, Vitest, the 95% gate, Hadolint, Trivy and the image smoke script stay in CI. Run `npm run lint`, `npm run test:ci` and `npm run build` before you open a pull request. Git for Windows runs the hook with its Bash.

## Project layout

`src/` follows the Frontend Architecture Constitution's structure: presentation → application → domain; infrastructure implements domain contracts; `app/` is the composition root. Presentation gets its adapters from `TenderServicesProvider`, which `app/routes/index.tsx` mounts with `app/providers/composition.ts`. No presentation file imports `app/providers/composition.ts` or `infrastructure/` ([ADR 0005](docs/adr/0005-complete-tree-and-inject-adapters.md)).

```
src/
  App.tsx                     ← Federation expose ./App; re-exports app/routes/index.tsx
  app/                        ← Composition root
    bootstrap/main.tsx        ← Standalone entry: theme, startStandalone, render
    bootstrap/standalone.ts   ← /config/runtime.json, then initializeCore, then setRuntimeConfig (never rejects)
    bootstrap/remote.ts       ← Empty Rsbuild entry. The shell loads remoteEntry.js, not this file
    routes/index.tsx          ← Routes, workspaceBasename, the remote's own BrowserRouter, TenderServicesProvider
    providers/composition.ts  ← The only wiring of the repository and telemetry adapters
    layouts/                  ← TenderLayout (page outlet, MFEErrorBoundary per page), TenderWorkspaceLayout
  presentation/
    pages/                    ← C1, C2; tender/<Screen>Page.tsx for C3–C8, C12–C17
    features/tender/          ← services.tsx (TenderServicesProvider), useTenderData, useTenderAccess (UpdateOnly, DeleteOnly, StartWorkflowOnly, ManageRunsOnly, ManageAccessOnly)
    components/               ← ui.tsx and the chrome until platform-design-system exists
  application/
    commands/tender-commands.ts ← Rule, then savePatch (recordBidDecision, restrictTender …); re-exports plan*
    queries/tender-queries.ts ← list*/get*; return copies. The repository is an argument
    use-cases/tender.ts       ← The barrel presentation imports
  domain/
    entities/tender.ts        ← TenderDetail, the row types, BidChoice
    value-objects/            ← TenderPatch
    repositories/             ← TenderRepository (the port)
    events/tender-events.ts   ← TENDER_ACTIONS, STEP_UP_ACTIONS, LOAD_*, TenderTelemetry (the port)
    rules/tender-rules.ts     ← Pure plan* decisions
  infrastructure/
    api/fixture-tender-repository.ts ← The TenderRepository adapter over the fixtures and SDK storage
    api/tender-fixtures.ts    ← Sample rows
    storage/tender-edits.ts   ← tender.patches / tender.lists; re-read when the tab is shown
    telemetry/metrics.ts      ← The four Tier 3 instruments and the TenderTelemetry adapter
    configuration/            ← messages.ts, locales/en.json, locales/en/<screen>.json
  shared/
    constants/app.ts          ← APP_ID = 'tenders'
    utilities/                ← dates.ts (calendarDate, todayCalendarDate, addCalendarDays), files.ts (sha256Hex)
    hooks/                    ← useActor (useActorName, newId), useDraft, useDismiss
    ui/theme/                 ← Theme helpers and CSS (SDK storage keys appTheme, themeMode)
  assets/images/              ← Logos, imported
test/                         ← setup.ts, fixtures/, unit/<area>/, integration/, e2e/, smoke/, browser/ (test/README.md)
monitoring/                   ← Prometheus rules + alert tests, Sloth SLOs, Grafana dashboard
rsbuild.config.ts             ← Remote and standalone environments, platform plugin
config/                       ← runtime.local.json (the dev server's runtime config), remote-manifest-entry.mjs
public/config/runtime.json    ← Runtime config the image ships (client tender-web, no environment)
nginx/                        ← default.conf (the SPA rule), document headers, security headers
Dockerfile                    ← Node 26 builder; nginx-unprivileged runtime with apk upgrade, uid 101, root-owned files
.githooks/pre-commit          ← Local commit gate; install with npm run hooks:install
docs/                         ← lld/, adr/, architecture/ (mermaid), pipeline/, observability.md, runbooks
.claude/                      ← Claude Code guidance, reviewers, skills (/new-workspace-page, /release, /ci-triage …)
.github/                      ← Workflows (ci, test, quality, metrics, changelog, release), scripts, PR template
```

`src/` imports the SDK through public subpaths only. `npm run build` typechecks `src/` (`tsconfig.json`; tests live in `test/`) and then `tsconfig.test.json`. `npm run typecheck` is `tsconfig.test.json` only.

## Extending the remote

### Adding a route

For a new workspace tab, run the `/new-workspace-page <key> <path> "<Title>"` Claude Code skill: it adds the route, nav tab, catalogue file, page, query use case, repository method, tests and CHANGELOG entry in one go. By hand:

1. Add the page under `src/presentation/pages/`. A workspace screen goes in `pages/tender/`.
2. Register it in `TenderRoutes` inside `src/app/routes/index.tsx`. The remote runs its own `BrowserRouter` (`react-router-dom` is not shared): inside web-shell its basename is the workspace (`/t/acme`), standalone it has none, and the tree is mounted at `/tenders/*` either way; `/` and unknown paths redirect to `/tenders`. A workspace tab also needs its link in `TenderWorkspaceLayout`.
3. Call `useRouteTemplate('/t/:slug/tenders/…')` in the page so telemetry groups by template.
4. Add a case in `test/e2e/app-flows.test.tsx` that visits the path, embedded and, when the path is public, standalone.
5. A new public path is a contract change. Update the routes table in `README.md` and, if a host depends on it, the runtime-contract table in `VERSIONING.md`.

Drafting C9–C11 is another remote. Link away. Do not add those screens here.

### Adding a business rule

Every decision a user can trigger is a pure `plan*` function in `src/domain/rules/tender-rules.ts`. A page never decides an outcome itself.

1. **Signature.** Inputs in, a result out: `Ok<{ …, patch? }> | Err<'<failure>'>`. Trim text input. Take "today" (`todayCalendarDate()`) and "now" (`new Date().toISOString()`) as parameters: a rule never reads the clock, so it is testable and the same in every time zone. Audit fields (decider, grantor, actor) are parameters too, filled by the page from `useActorName()`, never from a text field.
2. **Failure codes.** A new code joins the `RuleFailure` union. Each code maps to one catalogue message on the page; codes are internal, not part of the runtime contract.
3. **Saving.** If the outcome changes the tender, return a `TenderPatch` (add the field to `TenderDetail` and to the `Pick` in `value-objects/tender-patch.ts`) and add a command in `application/commands/tender-commands.ts` that runs the rule and calls `repo.savePatch` only on `ok`. A list edit returns the new row or patch and the page saves it with `useEditableList`'s `setRows`.
4. **Export** the rule (and command) from `application/use-cases/tender.ts`; `test/unit/application/use-cases.test.ts` lists what the barrel re-exports.
5. **Count it.** The page records `recordAction('<action>', 'failure')` on a refusal and `'success'` after saving (see the next section for a new action).
6. **Test both ways** in `test/unit/domain/rule-paths.test.ts`: every failure and the exact accepted result. Every `src/domain/` file stays above 95% coverage. Add a page test that shows the message and the saved change.

### Adding a domain contract, entity or value object

1. Put it in the matching `src/domain/` folder: `repositories/` for a contract an adapter implements, `events/` for an action vocabulary or event port, `entities/` and `value-objects/` for the data. No React, no browser global, no SDK runtime (types only), no other layer: ESLint and arch-lint fail it.
2. A new repository method is implemented by the fixture adapter and added to `test/fixtures/workspace-pages.tsx`'s `fakeRepository`.
3. Unit-test it in `test/unit/domain/` or `test/unit/infrastructure/`.

### Adding a counted action (a metric label value)

The 18 values of `TENDER_ACTIONS` are a closed label set on `tender_management_tenders_actions_total` that dashboards and alerts key on.

1. Add the value to `TENDER_ACTIONS` in `src/domain/events/tender-events.ts`. TypeScript then refuses any other string at a call site.
2. Record it from the page (`useTenderTelemetry().recordAction`) for both outcomes.
3. Update the label table in `docs/observability.md` (`npm run metrics-check` and `test/unit/metrics` compare it), `.claude/wire-contracts.md` and `.claude/api-reference.md` (the count), and README § Screens and actions overview.
4. A new value is MINOR; renaming or removing one is MAJOR ([VERSIONING.md](./VERSIONING.md)). Note it in the CHANGELOG.

### Adding an approver action (step-up)

1. In the page, check `useStepUp().needed` before running the command. If it is, record `recordStepUpRequired('<action>')`, tell the user (a banner, or `access.stepUpRequired`), and call `stepUp.reauthenticate()`; do not apply the action.
2. The action joins `STEP_UP_ACTIONS` in `tender-events.ts` (a label on `step_up_required_total`): the same documents as above.
3. Free text the user typed must survive the redirect: use `useDraft` for the fields.
4. Test it with a stale login: `startPlatform({ user: { …, authTime: <an hour ago> }, context: { mfaFreshnessSeconds: 300 } })` and a stubbed `location` (see `test/unit/tender/access-page.test.tsx`).

### Adding a use case

1. Add the function in `src/application/commands/tender-commands.ts` or `src/application/queries/tender-queries.ts` and export it from `application/use-cases/tender.ts`. Take `TenderRepository` as an argument. No React and no browser global. The SDK is types plus `/problem` error classes.
2. Call it from the page or hook with the repository from `useTenderRepository()` (`presentation/features/tender/services.tsx`). Only `src/app/providers/composition.ts` constructs the repository; only `app/routes/index.tsx` passes it in.
3. Test the rule in `test/unit/domain/` and the screen in `test/e2e/` with the fixture repository.

### Adding an infrastructure adapter

1. Put it under `src/infrastructure/` and implement a domain port. It may import `domain/`, `shared/constants`, `shared/utilities` and the SDK. No React: expose a subscribe function on the port, and let presentation read it with `useSyncExternalStore`. It never imports presentation, application or `app/`.
2. There is no tenders API (the access grants are the exception: IAM's Tender ACL adapter, `infrastructure/api/iam-tender-acl.ts`, behind `TENDER_ACCESS_ADAPTER`, default `fixture`; its Swagger is pinned in `test/contract`, read from `TENDER_ACL_SWAGGER_DIR` by `contracts:*`). The fixture adapter (`infrastructure/api/fixture-tender-repository.ts`) reads `infrastructure/api/tender-fixtures.ts` and writes edits through SDK `storage('tenders')`. A future HTTP adapter replaces that one export in `app/providers/composition.ts`. Do not add a local stand-in server.
3. Raw `localStorage` and `sessionStorage` are rejected by the platform ESLint rules. Per-workspace values use `storage('tenders')`. Drafts use the SDK's session storage through `useDraft`.
4. Pages reach storage through `useTenderRepository()`, metrics through `useTenderTelemetry()`, and the namespace through `APP_ID` in `shared/constants/app.ts`. They do not import `infrastructure/`. A new adapter is added to `TenderServices` and to `tenderServices` in `app/providers/composition.ts`.

### Adding a component or hook

1. `src/presentation/components/` for UI that stays here until `platform-design-system` exists. `src/presentation/features/tender/` for tender hooks. `src/shared/hooks/` for hooks with no tender rules (drafts, actor name). `src/shared/ui/theme/` for the theme. `src/shared/utilities/` for pure helpers.
2. A component may import `shared/`, `domain/` as types, React, and SDK `/i18n`, `/problem` and `/react`. A tender hook may also import application and SDK `/logging`, and reads adapters from `TenderServicesProvider`. Neither imports `infrastructure/` or `app/`.
3. Tailwind classes for styling. Fonts on the standalone page come from Fontsource (Inter), so `font-src 'self'` holds. No inline script in `index.html`.

### Changing the fixture

Sample rows live in `src/infrastructure/api/tender-fixtures.ts`. A list is seeded into SDK storage only when nothing is stored (`infrastructure/storage/tender-edits.ts`). A seed must not write on top of an existing value, and must not call `Date.now()` during render. `test/setup.ts` calls `resetTenderEdits()` around each DOM test.

### Adding a development or tooling environment variable

1. Read it where it is used (`rsbuild.config.ts`, `test/smoke/env.ts`, `.github/scripts/*`), with a safe default.
2. The page reads only `BUILD_VERSION` from the build. Everything environment-specific it needs at run time is `/config/runtime.json` (build once, deploy everywhere): add it there, not as a build arg.
3. Add a row to the environment table in `README.md` when a person running the app has to set it. `SMOKE_BASE_URL`, `SMOKE_MODE`, `ENVIRONMENT` and `COVERAGE_THRESHOLD` are tooling only.

### Upgrading the platform SDK

Move `@bcbp-solutions-fzc-llc/frontend-sdk`, `webpack-preset` and `eslint-plugin` together, to one exact version, and not ahead of the shell (web-shell deploys first). The shell's share scope provides React and the SDK subpaths; a remote built on a newer SDK does not load in an older shell, and `SdkVersionPlugin` fails the build when the three disagree. Dependabot ignores these three packages. Update every document that names the version, including `CHANGELOG.md`.

### Updating other dependencies

Dependabot opens one pull request per update (npm, GitHub Actions, Docker digests). Combine them into one `chore/` pull request when several are open, and close the Dependabot ones pointing to it.

1. In-range npm updates: `npm update <names>`. Exact pins (`@playwright/test`, `dependency-cruiser`): `npm install --save-exact <name>@<version>`. Keep the platform packages out of it.
2. **`@playwright/test`** moves with the browser job's container in `.github/workflows/ci.yml` (`mcr.microsoft.com/playwright:v<version>-noble@sha256:…`): get the digest with `docker buildx imagetools inspect`. The job fails when they drift.
3. **`typescript`** stays within what `typescript-eslint` supports (`npm view typescript-eslint peerDependencies`); today that is `<6.1.0`, so `~6.0.2`.
4. **Base images** stay digest-pinned. After a digest bump, build and scan for CI's platform: `docker build --platform linux/amd64 …`, then Trivy with `--platform linux/amd64` (an arm64 build on a Mac can show an Alpine fix its mirror has not published). The runtime stage's `apk upgrade` picks up Alpine fixes the pinned base lags.
5. Run the whole gate: lint, arch-lint, metrics-check, typecheck, `test:ci`, build, budget, the browser suite (in the Playwright container for WebKit), and the image (Hadolint, Trivy, smoke). Update every document that quotes a changed version (`grep` for the old one) and add a CHANGELOG entry.

### Showing a stored value

A stored value (a dropdown value, a status, a role, a workflow name, a bid choice) is the English code; what the page shows is catalogue text.

1. Map each code with a small function in the page that calls `t('<screen>.<key>')` literally per code; `catalog.test.ts` finds keys only as literal `t('…')` calls, so a key built at runtime counts as unused.
2. Return the stored value for a code the catalogue does not know (a new workflow, a free-text role).
3. Format calendar dates (`YYYY-MM-DD`) with `formatDate` from `components/ui.tsx`, never `new Date('YYYY-MM-DD')` or `toISOString()` for "today".
4. Cover every code in `test/unit/tender/code-labels.test.tsx`.

### Adding a runtime config key or a build constant

1. Runtime settings live in `/config/runtime.json` and are validated by the SDK, which rejects unknown keys. A new key is an SDK schema change. Add it there first, then to `public/config/runtime.json`. The image's file has no `environment` on purpose. Each deployment mounts its own.
2. A build-time constant goes in `rsbuild.config.ts` `source.define` and `src/env.d.ts`. `BUILD_VERSION` is the only one today. If the image needs a new one, add a Dockerfile `ARG` and pass it from the workflows' build-args. Never compile in an environment-specific value (a URL, an environment name): it belongs in `/config/runtime.json`, and `test/integration/remote-entry.test.tsx` fails a bundle that carries one.
3. Add a row to the configuration tables in `README.md`.
4. Runtime config is served to every browser. Do not put secrets in it.

`./App` keeps optional `userLabel` and `onLogout`. A new required prop is a breaking change ([VERSIONING.md](VERSIONING.md)).

### Adding or changing user-facing text

1. Add the key to `src/infrastructure/configuration/locales/en.json` (chrome) or `locales/en/<screen>.json`. A screen file's keys start with that screen's name (`list.`, `intake.`, `overview.`).
2. Spread the file into `EN_MESSAGES` in `src/infrastructure/configuration/messages.ts` if it is a new file. Render with `useT(APP_ID)` (`APP_ID` is `tenders`). A dropdown stores the English code and shows the catalogue label.
3. `test/unit/i18n/catalog.test.ts` fails a key the source calls that is missing, a key nothing calls, and a screen key that lacks its prefix. Dynamic keys (today `language.en`) are listed in that test.
4. A new locale is a new catalogue next to `en`, returned from `registerMessages` for that language. The SDK falls back to English, then to the key.

### Adding a metric

Follow [docs/observability.md § Adding a metric](docs/observability.md#adding-a-metric). A Tier 3 counter is `tender_management_tenders_<name>_total` in `METRICS`, created with `getServiceMeter({ mfe: APP_ID })`. It registers only when the shell's manifest lists `tenders` with `ownerDomain: tender_management`. The file this build writes (`remote-manifest-entry.json`) records `tender_management`. Run `npm run metrics-check`. Do not create `platform_*` metrics or call the OpenTelemetry metrics API yourself.

### Adding an nginx location

1. Edit `nginx/default.conf`. The server listens on 8080 as uid 101.
2. `index.html`, SPA routes, `/config/runtime.json` and `/remoteEntry.js` stay `Cache-Control: no-cache`. Hashed files under `/assets/` and the hashed chunks beside `remoteEntry.js` stay immutable, with CORS `*` and `Cross-Origin-Resource-Policy: cross-origin`. `*.map` stays 404 (also inside the `^~ /assets/` location). `/healthz` stays a constant `ok`.
   The platform's SPA rule (as mfe-dashboard): only a path whose last segment has no static-asset extension gets `index.html`; dotfiles, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` and a missing static file are 404. `test/browser/server.ts` mirrors the rule, so change it in the same pull request.
3. Document routes (`/` and the SPA fallback) use `nginx/document-headers.conf` (CSP, `DENY`, `noindex`). Other locations use `nginx/security-headers.conf` only.
4. Add the behaviour to `test/smoke/deployment.test.ts` (a 404 path, a header). A startup check (size, `/healthz`, the container global, no `.map` in the image) belongs in `.github/scripts/smoke-tests.sh`. Run it against the image: `IMAGE=mfe-tender-ci-test bash .github/scripts/smoke-tests.sh`.
5. Note the path in the pull request deployment notes. Publishing a tag does not deploy a cluster.

### Adding or changing a diagram

1. Edit `docs/architecture/mermaid/<name>.mmd` and paste the identical text into its fence in `ARCHITECTURE.md` (under `> Source: [...]`). A new diagram gets a row in `docs/architecture/README.md`. Pipeline diagrams: `docs/pipeline/mermaid/` and `docs/pipeline/README.md`.
2. `test/unit/docs/diagrams.test.ts` fails a fence that differs from its source, or a source that is not embedded.
3. Make sure it renders: in a sequence diagram a `;` in message or note text ends the statement and breaks the diagram (use `—`); paste it into a Mermaid preview or mermaid.live before committing.

## Testing requirements

| Layer | Location | Docker | Notes |
|---|---|---|---|
| Unit | `test/unit/<area>/` | No | One area of `src/` per folder: `app`, `architecture`, `authz`, `domain`, `application`, `infrastructure`, `tender`, `components`, `hooks`, `theme`, `i18n`, `metrics`, `monitoring`, `sdk`, `docs`, `claude` ([test/README.md](test/README.md)) |
| Integration | `test/integration/` | No (builds the remote into a temp directory) | `remoteEntry.js` as web-shell loads it: share scope, `./App`, integrity, assets |
| Metrics-check | `test/unit/metrics/metrics-check.test.ts` | No | `.github/scripts/metrics-check.mjs` against the SDK. Runs with `npm test`. [test/README.md](./test/README.md) |
| SDK names and catalogue text | `test/unit/sdk/no-sdk-duplicates.test.ts`, `test/unit/i18n/tender-text.test.ts` | No | No copied SDK export name. No hard-coded user-facing text in pages, layouts or components |
| Monitoring | `test/unit/monitoring/` | No (promtool is `npm run rules-check`, Docker) | Rules, SLOs and the dashboard use only this remote's metrics, labels and values; alerts have runbooks; SLO objectives equal the alert thresholds |
| End to end | `test/e2e/` | No | List, intake, workspace navigation, file upload, the saved bid decision, the standalone redirect. `<App />` in `MemoryRouter` or alone |
| Smoke | `test/smoke/`, CI `smoke` job | Image or deployment | `.github/scripts/smoke-tests.sh`: image ≤ 200 MB and the startup gate, then `npm run test-smoke`. [test/smoke/README.md](./test/smoke/README.md) |
| Browser | `test/browser/`, CI `browser` job | `dist/` (CI runs in the Playwright container) | Playwright in Chromium, Firefox and WebKit, with axe WCAG 2.1 AA in light and dark. `global-setup` serves `dist/` with the document policy from `nginx/document-headers.conf` and nginx's SPA rule. [test/browser/README.md](./test/browser/README.md) |

The host's contract, this remote mounted inside web-shell, stays in web-shell, whose e2e stubs the tenders entry; no test runs the two together yet (LLD §15 item 8). Run them together by hand: [README.md § Running inside web-shell locally](./README.md#running-inside-web-shell-locally).

Run one file:

```bash
npx vitest run test/e2e/app-flows.test.tsx
npx vitest run test/unit/domain/tender-rules.test.ts
```

### Tests that protect the contract

These tests pin behavior the shell and the standalone page depend on. Change them only when the contract change is intentional, and update `README.md` and `VERSIONING.md` in the same pull request.

- **`test/e2e/app-flows.test.tsx`** — the list, intake, workspace navigation, and `/` redirecting to `/tenders`.
- **`test/e2e/workspace-actions.test.tsx`** — commands that change the open tender through the fixture repository.
- **`test/unit/domain/rule-paths.test.ts`** — every `plan*` rule, both what it accepts (the exact patch) and each failure it returns.
- **`test/unit/tender/access-page.test.tsx`** — a grant, an expiry change and a revoke are held on a stale login; past expiries are refused.
- **`test/unit/tender/code-labels.test.tsx`** — every stored code is shown through the catalogue; an unknown one as stored.
- **`test/unit/infrastructure/fixture-repository.test.ts`** — copies, patch snapshots, and storage re-read when the tab is shown.
- **`test/unit/components/keyboard.test.tsx`** — menus, dialogs and the filters drawer: focus, arrows, Escape back to the trigger.
- **`test/unit/monitoring/monitoring.test.ts`** — the rules, SLOs and dashboard stay on the metric contract.
- **`test/unit/docs/diagrams.test.ts`** — each diagram fence equals its `.mmd` source.
- **`test/unit/app/remote.test.tsx`** — the standalone basename comes from the SDK's workspace slug.
- **`test/unit/i18n/catalog.test.ts`** — every catalogue key is used, prefixed, and present.
- **`test/unit/sdk/dependency-rules.test.ts`** — no reimplemented SDK (no raw storage, no `fetch` client, no SWR, axios, ky, Zustand or i18next, and TanStack Query only in `presentation` and `app`, ADR 0007).
- **`test/unit/architecture/layer-rules.test.ts`** and **`test/unit/architecture/arch-lint.test.ts`** — each layer rule and each architecture rule fires.
- **`test/unit/metrics/metrics.test.tsx`** — the counters match the inventory.
- **`test/unit/metrics/metrics-check.test.ts`** — the metrics-check script finds literal meters, reports the SDK's verdict, and ignores label names in the vocabulary table.
- **`test/unit/sdk/no-sdk-duplicates.test.ts`** — no module-level name copies an SDK export, and tests do not hand-build a problem body.
- **`test/unit/i18n/tender-text.test.ts`** — pages, layouts and components have no hard-coded user-facing text.
- **`test/integration/remote-entry.test.tsx`** — nothing environment-specific is compiled in (`PUBLIC_APP1_URL`, `VITE_APP1_URL`, `PLATFORM_ENVIRONMENT` set at build time are ignored).
- **`test/smoke/deployment.test.ts`** — what nginx must serve: the SPA rule (routes, the 404 paths, dotted routes), root-absolute scripts, CORS and CORP on `remoteEntry.js`, manifest integrity, the SDK-validated runtime file, and the document security headers.
- **`test/browser/tenders.spec.ts`** — the production standalone build in a real browser: journeys, nested reload, no CSP violation, axe WCAG 2.1 AA.

Run one test by name:

```bash
npx vitest run test/e2e/app-flows.test.tsx -t "intake"
npx vitest run test/unit/architecture/layer-rules.test.ts
```

### happy-dom note

Vitest runs in happy-dom at `http://localhost:5003/`. It computes no layout. `test/setup.ts` starts a fresh SDK (`startPlatform`) and clears tender edits for every DOM test. A file marked `// @vitest-environment node` gets none of that, which is what the architecture-lint proofs need.

### SDK-in-tests note

DOM tests sign in through `test/fixtures/platform.ts` and load this remote's catalogue before the page renders. Anonymous behaviour (the signed-out banner, dropped writes) is a test that signs no one in. `resetTenderEdits()` runs before and after each DOM test so one case cannot leak stored rows into the next.

### Browser-suite note

`npm run test-browser` serves `dist/` (`test/browser/server.ts`). CI builds first. Install the browsers locally with `npx playwright install chromium firefox webkit`. That server sends the document policy and follows nginx's SPA rule. Gzip, deleted source maps and `/healthz` inside the image are `test/smoke`.

CI runs the suite in `mcr.microsoft.com/playwright:<version>-noble`. macOS WebKit is not the CI engine and can fail a click that passes there (seen with Playwright 1.65: `<html> intercepts pointer events`, about 1 run in 30). Before chasing a WebKit failure, reproduce it in that container:

```bash
docker run --rm --platform linux/amd64 --ipc=host -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/work -w /work \
  mcr.microsoft.com/playwright:v<version>-noble npx --no-install playwright test --project=webkit --repeat-each=3
```

### Coverage gate

`npm run test:ci` runs Vitest with the v8 reporter and then `.github/scripts/coverage-gate.mjs`. The gate fails when statements, branches, functions, or lines are below **95%**. `COVERAGE_THRESHOLD` overrides the number. CI does not set it. It also fails when any file under `src/domain/` is at or below **95%** on any metric (`DOMAIN_COVERAGE_THRESHOLD`). Coverage includes `src/**/*.{ts,tsx}` and excludes declaration files and CSS. Tests live in `test/`, outside that include.

```bash
npm run test:coverage
```

The text report prints uncovered lines. Cover the branch you changed. The gate is the floor, not a request to assert on unreachable lines.

## Lint and typecheck

`npm run lint` runs ESLint with typescript-eslint, the React hooks rules, and `@bcbp-solutions-fzc-llc/eslint-plugin`'s recommended rules on `src/` except tests: SDK imports through public subpaths only, no identity headers, no raw `window.localStorage` / `sessionStorage`, no unsafe HTML, API route templates. It also enforces the layer rules (`eslint.config.js`, proven by `test/unit/architecture/layer-rules.test.ts`):

- `domain/` imports no React, SDK runtime, other layer or browser global.
- `application/` imports no React, no presentation, infrastructure or `app/`, and no SDK runtime except `/problem`.
- `infrastructure/` imports no presentation, application, `app/`, `shared/hooks` or `shared/ui`.
- `presentation/` imports no `infrastructure/`, and nothing from `app/` but types (`app/layouts`). It may import the SDK. It does not call `fetch`, `XMLHttpRequest`, storage, IndexedDB, `location`, `history`, `navigator` or `open`, bare or through `window`, `globalThis`, `self` or `document.location`.

`validate-quality` runs lint with `--max-warnings 0`, then `npm run arch-lint`, `npm run metrics-check` and `npm run typecheck`. On PowerShell, `npm run lint -- --max-warnings 0` drops the flag. Use `npx eslint . --max-warnings 0`.

### Architecture lint

`npm run arch-lint` is this remote's counterpart of web-shell's architecture lint. `.dependency-cruiser.cjs` declares the **components** (where each lives) and the **deps** (`mayDependOn`, `typeOnlyDependOn`, `vendors`, `typeOnlyVendors`, `anyVendorDeps`), and dependency-cruiser checks every import in `src/` in allowed mode. An undeclared dependency fails, and so does a file in no component, a cycle or an unresolvable import. Five named rules, as mfe-dashboard's, say why a dependency is refused and hold even where the allow-list is wide (bootstrap's `anyVendorDeps`, infrastructure's whole SDK): `presentation-no-sdk-data-access` (no SDK storage, metrics or config in `src/presentation/`), `no-telemetry-libraries` (no OpenTelemetry, prom-client or web-vitals), `no-server-state-libraries` (no SWR, axios or ky, installed or not) and `tanstack-query-only-in-presentation-and-app` (TanStack Query only under `src/presentation` and `src/app`, ADR 0007) and `src-not-to-test`. Tests are excluded. `test/unit/architecture/arch-lint.test.ts` proves every rule fires on probe files.

| Component | In | May depend on |
|---|---|---|
| `domain` | `src/domain/` | SDK types only |
| `application` | `src/application/` | `domain`; SDK types and `/problem` |
| `infrastructure` | `src/infrastructure/` | `domain`, `shared-kernel`; the SDK. No React |
| `shared-kernel` | `src/shared/constants/`, `src/shared/utilities/` | nothing else |
| `shared` | `src/shared/hooks/`, `src/shared/ui/` | `shared-kernel`; React, react-router; SDK `/react`, `/storage`; daisyUI |
| `components` | `src/presentation/components/` | `shared`, `shared-kernel`; `domain` as types; React; bpmn-js; SDK `/i18n`, `/problem`, `/react` |
| `features` | `src/presentation/features/` | `application`, `shared-kernel`; `domain` as types; React, react-router, TanStack Query; SDK `/logging`, `/problem`, `/react` |
| `pages` | `src/presentation/pages/` | `application`, `components`, `features`, `shared`, `shared-kernel`; `domain` and `layouts` as types; React, react-router; SDK `/react`, `/i18n`, `/nav` |
| `layouts` | `src/app/layouts/` | `components`, `features`, `shared`, `shared-kernel`; `domain` as types; React, react-router; SDK `/config`, `/i18n`, `/nav`, `/react` |
| `routes` | `src/app/routes/` | `layouts`, `pages`, `features`, `composition`, `infrastructure` (the catalog), `application` (read-failure); React, react-router, TanStack Query; SDK `/auth`, `/config`, `/react` |
| `composition` | `src/app/providers/` | `infrastructure`, `shared-kernel`; `domain` as types; SDK `/http` |
| `bootstrap` | `src/app/bootstrap/` | `entry`, `shared`, `shared-kernel`; any package (the standalone page loads the fonts) |
| `entry` | `src/App.tsx` | `routes` |

Any file under `src/` may import CSS and images, and `src/env.d.ts`. A new folder or module is added to a component, with its deps, in the same pull request. Keep this table and [ARCHITECTURE.md](./ARCHITECTURE.md) together. `test/unit/architecture/arch-lint.test.ts` proves each rule fires on probe files. ESLint keeps the per-layer rules for editor feedback and owns the browser globals a dependency graph cannot see.

`npm run build` runs `tsc` before `rsbuild build`. `noUnusedLocals` and `noUnusedParameters` are on. TypeScript is `~6.0.2`.

## Guardrails

- Do not re-implement what the platform SDK exports. `test/unit/sdk/dependency-rules.test.ts` fails a hand-rolled HTTP client, raw storage, `Intl` formatting the SDK already does, and SWR, axios, ky, Zustand or i18next (TanStack Query is allowed only in `presentation` and `app`, ADR 0007).
- Leave `.env` and `docker.local.env` untracked. Never commit `NODE_AUTH_TOKEN`. The image takes it as the BuildKit secret `npm_token` only.
- Never write a token to storage. Theme and tender edits go through `storage('tenders')`. Those writes are ignored until someone is signed in.
- The sign-in URL is `auth.signInUrl` in `/config/runtime.json`. Do not compile it in or read it from the query string.
- Keep Dockerfile `FROM` lines digest-pinned (`image:tag@sha256:...`). `validate-quality.yml` rejects a floating tag.
- Save `.github/scripts/`, `Dockerfile` and `nginx/` as LF. `.gitattributes` enforces that, and the quality job rejects CR.
- Leave the coverage gate at 95%.
- Keep user-facing words in the catalogue. `catalog.test.ts` fails a missing or unused key.
- Do not import `infrastructure/` from a page. Do not let a page call `fetch`, storage or navigation. A new dependency is declared in `.dependency-cruiser.cjs`. Widening a rule to hide one is not the fix.
- The fixture adapter is replaced in `app/providers/composition.ts` when a tenders API exists. Do not add a local API.
- No inline script or style in `index.html`. Fonts on the standalone page are self-hosted.
- Do not edit `web-shell` or `platform-reactcommon` from this repository. Change them in their own pull requests.
- Buttons follow the SDK's permission gates (`UpdateOnly`, `DeleteOnly`, `StartWorkflowOnly`, `ManageRunsOnly`, `ManageAccessOnly`: `Can` and `useReadOnly`) and step-up. Never compare a role name. The gateway still decides. Standalone is anonymous, so stored writes are dropped.
- Never decide an outcome in a page: write a `plan*` rule. Never read the clock inside a rule. Never take an audit field (decider, grantor) from a text box: use `useActorName()`.
- Never use `toISOString()` for a calendar day or `new Date('YYYY-MM-DD')` to format one: `todayCalendarDate()`, `calendarDate()` for arithmetic, `formatDate` for display.
- Never show a stored code as text: map it through the catalogue.
- Never count a success for something that did not happen: record `success` only after the change is saved.
- Popups and dialogs use `useDismiss`; do not add document listeners.
- Layout classes stay logical (`ps/pe`, `ms/me`, `start/end`, `text-start/end`) so RTL works. Brand-coloured text uses the ink tokens.

## Documentation update checklist

| What changed | Documents to update |
|---|---|
| Route, prop, or storage key | `README.md` (screens overview, routes), [ARCHITECTURE.md](./ARCHITECTURE.md) when the flow changed, `VERSIONING.md` (runtime contract), the [LLD](./docs/lld/mfe-tender-lld.md) §4, `.claude/wire-contracts.md` |
| A business rule or failure code | The LLD §6.3 rules table, `.claude/api-reference.md`, README § Screens and actions overview |
| A counted action or a step-up action | `docs/observability.md` (label table), `.claude/wire-contracts.md`, `.claude/api-reference.md`, README § Screens and actions overview, LLD §7 / §8, `CHANGELOG.md` |
| A flow (read, write, step-up, load, telemetry) | The diagram and section in `ARCHITECTURE.md`, `.claude/request-flows.md`, LLD §7 |
| An open item, or the release status | LLD §15 (with a revision-history row), README and ARCHITECTURE status lines, `.claude/CLAUDE.md` status, `CHANGELOG.md` Known gaps |
| SDK version | `package.json` (all three, exact), README, ARCHITECTURE, VERSIONING (compatibility matrix), the LLD §12.2, CHANGELOG. The shell's version stays ahead |
| Another dependency or a base image | `package.json` / lockfile / `Dockerfile` / workflow pins, every document quoting the old version (README and LLD dependency tables, `docs/pipeline/README.md`), `CHANGELOG.md` |
| Runtime config key or build constant | `public/config/runtime.json`, `src/env.d.ts`, `README.md`, `ARCHITECTURE.md`, `CHANGELOG.md`, Dockerfile `ARG` and the workflow build-args when the image bakes it |
| nginx path or listen port | `nginx/default.conf`, `test/smoke/deployment.test.ts`, `README.md`, PR deployment notes |
| A diagram | `docs/architecture/mermaid/*.mmd`, the identical block in `ARCHITECTURE.md`, and `docs/architecture/README.md` (`test/unit/docs/diagrams.test.ts`; check it renders) |
| A metric | `src/infrastructure/telemetry/metrics.ts` and the inventory in `docs/observability.md` |
| A pipeline job | `docs/pipeline/README.md` and the matching runbook |
| Release, tag, or image-signing behavior | `VERSIONING.md` and `.github/workflows/release.yml` |
| User-visible remote, dependency, image, or nginx change | `CHANGELOG.md` under `[Unreleased]`, in a section typed and dated with its topic (`### Fixed (YYYY-MM-DD — topic)`), with *(Previously: …)* for a behaviour change. Update `### Known gaps` and `### Current architecture notes` when they change |

## Branch naming

Feature branches follow one of these forms:

- `feat/<short-topic>` — new capability
- `fix/<short-topic>` — bug fix
- `docs/<short-topic>` — documentation-only change
- `chore/<short-topic>` — dependencies, tooling, CI, refactors with no behavioral change
- `test/<short-topic>` — tests only

Base new branches on the latest `main`.

## Pull request checklist

`.github/pull_request_template.md` is the checklist GitHub shows. The items are:

- [ ] `npm run lint`, `npm run arch-lint` and `npm run typecheck` pass
- [ ] `npm run test:ci` passes (unit, integration, e2e; coverage ≥ 95%, every `src/domain/` file > 95%)
- [ ] `npm run build` passes (both environments) and `npm run budget` stays within the bundle budget
- [ ] `npm run test-browser` passes when the UI, theme, layout, routing or nginx changed (Chromium, Firefox, WebKit; no axe violations)
- [ ] `npm run metrics-check` (and `rules-check` / `dashboards-check`) pass when a metric or `monitoring/` changed
- [ ] Manual check (tender list, intake, a tender workspace, theme, logout; inside web-shell when the contract changed)
- [ ] Business rules are `plan*` functions in `src/domain/rules`, tested both ways in `test/unit/domain`; pages get adapters from `TenderServicesProvider`, not mocked modules
- [ ] Every new UI string is a catalogue key with its screen prefix; stored codes shown through a key; unused keys removed
- [ ] No debug logs, `console` calls or commented-out code
- [ ] `CHANGELOG.md` `[Unreleased]` has a dated entry when this PR changes `src/`, `package.json`, `package-lock.json`, `Dockerfile`, `nginx/`, `rsbuild.config.ts`, `config/`, `public/config/` or `index.html`
- [ ] Docs updated per the documentation checklist above (README, ARCHITECTURE, the LLD, `.claude/`, diagrams)
- [ ] Container `tenders` and `./App` (optional props) unchanged, or the break is in VERSIONING.md and the CHANGELOG
- [ ] Platform packages equal to web-shell's; the SDK is not bundled into the remote
- [ ] Access by permission, never by role name; approver actions behind `useStepUp()`
- [ ] New metric label values in `src/domain/events/tender-events.ts` and `docs/observability.md`
- [ ] No secrets, tokens or `.env` values committed
- [ ] Browser storage only through the SDK's `storage('tenders')`
- [ ] No environment-specific value compiled in: it comes from `/config/runtime.json` (`environment`, `auth.signInUrl`), never a build arg or the page URL

`CODEOWNERS` requests review from `@BCBP-SOLUTIONS-FZC-LLC/mfe-tender`. Workflow files, `Dockerfile` and `nginx/` are called out there as well.

## Commit style

Use a short imperative subject and say why:

```
Keep tender edits in workspace storage

A reload was dropping intake decisions because the page held them
in component state only.
```

Reference the ADR or the architecture section when it explains the change:

```
Swap the tender adapter only in composition.ts

A second implementation has to replace the fixture in one place when
a tenders API exists (ADR 0004).
```

A one-line subject is enough when the reason is obvious:

```
Add the image smoke gate for the tenders remote
```

Name the area or the screen when it helps a reader of `git log`, and say what was wrong before for a fix:

```
Save the bid decision as a tender patch

planBidDecision returned no patch and nothing called savePatch, yet the
page counted bid_decision success. The rule now returns the patch and
recordBidDecision saves it; the decider is the signed-in approver.
```

```
Clear the Trivy gate with apk upgrade in the runtime stage
Hold access grants and revokes behind step-up
Follow the platform SPA rule in nginx, as mfe-dashboard
Update all pending dependencies (replaces Dependabot #3–#7)
```

Pull requests are squash-merged, so the pull request title becomes the commit on `main`: write it the same way.

## Deployment

Releases go through GitHub Actions. Details and the Cosign verify commands are in [VERSIONING.md](./VERSIONING.md). Job order is in [docs/pipeline/README.md](docs/pipeline/README.md).

**On push to `main` or `master`:**

1. `validate-test` (coverage, the 95% gate, `npm run build`, the bundle budget), `validate-quality` (ESLint, arch-lint, metrics-check, typecheck, workflow hygiene, digest pin, production npm audit) `validate-metrics` and `validate-dependencies` (OWASP Dependency-Check, CVSS 7) run in parallel with the image build. `browser` starts too.
2. Hadolint runs before the image build.
3. Trivy (fails on a CRITICAL, HIGH or UNKNOWN CVE that has a fix; `.trivyignore` entries are skipped) and the smoke job (startup gate, then `npm run test-smoke` against the container) run after the image exists. A Trivy failure on Alpine packages is usually the pinned base lagging: the runtime stage's `apk upgrade` covers it; reproduce on `--platform linux/amd64` ([docs/runbook-image-scan.md](docs/runbook-image-scan.md), `/ci-triage`).
4. After `validate-test`, `validate-quality`, `validate-metrics`, `validate-dependencies`, Trivy, smoke and `browser` pass, the image `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender` is pushed with the branch tag and `sha-<short>`, then Cosign-signed.

**On a `vX.Y.Z` or `vX.Y.Z-*` tag:** validate, require a matching `## [X.Y.Z]` changelog section, pack the dist tarball with source maps removed (the maps stay the workflow artifact `sourcemaps-<tag>`), push the image, scan at CRITICAL and HIGH, attach the SBOM and SLSA provenance, sign, and open the GitHub Release. The Git tag keeps the `v`. The image tags are `X.Y.Z`, `X.Y`, `X`, and `latest` for a stable release. A pre-release tag publishes `X.Y.Z-rc.N` only.

Tagging does not deploy a cluster. Call out a new runtime config key, an SDK version bump, or an nginx path change in the pull request deployment notes so whoever rolls the image updates that environment's `/config/runtime.json` and the shell's remote manifest (`ownerDomain: tender_management` for `tenders`). The operator procedure is [VERSIONING.md § Deploy alongside web-shell](./VERSIONING.md#deploy-alongside-web-shell). To cut a release, a maintainer runs `/release X.Y.Z`.
