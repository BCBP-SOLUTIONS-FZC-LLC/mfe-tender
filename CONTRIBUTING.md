# Contributing

This is the tenders remote for the BCBP micro-frontend platform. This guide covers development setup, how to extend the remote, test requirements, and the pull request process for `mfe-tender`.

Product behavior is described in [README.md](./README.md). Module layout, routing and the image are described in [ARCHITECTURE.md](./ARCHITECTURE.md). Image tags and releases are described in [VERSIONING.md](./VERSIONING.md).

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
npm run test:ci           # unit and e2e, then the 95% coverage gate
npm run test-unit         # test/unit
npm run test-integration  # test/integration (the built remote)
npm run test-e2e          # test/e2e
npm run build             # tsc and the production bundle
```

`npm test` runs the same Vitest suite without the coverage gate. The suite uses happy-dom and does not need Docker. Docker is required for building the image and for `npm run test-smoke` against it.

Open `http://localhost:5003`. `/` and unknown paths go to `/tenders`. The dev server serves `config/runtime.local.json` as `/config/runtime.json` (`environment: local`, `auth.signInUrl` the local web-shell), so logout without an `onLogout` prop goes to `http://localhost:5001`; a page with no `auth.signInUrl` reloads its root. The shell is a separate repository on port **5001**. This remote does not start it, and the shell does not mount `/tenders` until that route exists there.

Local ports: this remote **5003**, the shell **5001**. Playwright binds an ephemeral port on `127.0.0.1` (`test/browser/server.ts`). The production image listens on **8080**. Map it to another host port (`docker run -p 18080:8080`).

`npm run hooks:install` copies `.githooks/pre-commit` into `.git/hooks/pre-commit`. Run it again after that file changes. On each commit the hook refuses a staged `.env` or `docker.local.env`, HTML entities in `.github/workflows` or `.github/scripts`, CRLF in `.github/scripts`, workflows, `Dockerfile`, `nginx/` or `.githooks`, a `FROM` line that is not `image:tag@sha256:…`, and a missing `.dockerignore`, then runs `tsc --noEmit`. ESLint, Vitest, the 95% gate, Hadolint, Trivy and the image smoke script stay in CI. Run `npm run lint`, `npm run test:ci` and `npm run build` before you open a pull request. Git for Windows runs the hook with its Bash.

## Project layout

`src/` follows the Frontend Architecture Constitution's structure: presentation → application → domain; infrastructure implements domain contracts; `app/` is the composition root. Presentation gets its adapters from `TenderServicesProvider`, which `app/routes/index.tsx` mounts with `app/providers/composition.ts`. No presentation file imports `app/providers/composition.ts` or `infrastructure/` ([ADR 0005](docs/adr/0005-complete-tree-and-inject-adapters.md)).

```
src/
  App.tsx                 ← Federation expose ./App; re-exports app/routes/index.tsx
  app/
    bootstrap/main.tsx    ← Standalone entry: theme, startStandalone, render
    bootstrap/standalone.ts ← initializeCore and /config/runtime.json (never rejects)
    bootstrap/remote.ts   ← Empty Rsbuild entry. The shell loads remoteEntry.js, not this file
    routes.tsx            ← Embedded relative routes, or a standalone BrowserRouter
    layouts/              ← App shell and the tender workspace
    composition.ts        ← The only wiring of the repository and telemetry adapters
  presentation/
    pages/                ← C1–C8 and C12–C17
    features/tender/      ← TenderServicesProvider (services.tsx), useTenderData, useTenderAccess
    components/           ← UI until platform-design-system exists
  application/
    commands/, queries/   ← Tender commands and queries. The repository is an argument
    use-cases/tender.ts   ← What presentation imports
  domain/
    entities/tender.ts    ← TenderDetail and the row types
    value-objects/        ← TenderPatch
    repositories/         ← TenderRepository
    events/               ← Tender actions and TenderTelemetry
    rules/                ← Pure decisions
  infrastructure/
    tender/fixture-repository.ts ← Reads api/tender-fixtures.ts, writes SDK storage
    api/tender-fixtures.ts    ← Sample rows
    storage/tender-edits.ts      ← Workspace edits
    configuration/        ← The English catalogues
    telemetry/metrics.ts  ← The Tier 3 metrics (loads, load time, actions, step-up) and the TenderTelemetry adapter
  shared/
    constants/app.ts      ← APP_ID
    utilities/            ← Dates and other pure helpers
    hooks/                ← useDraft, useActorName
    ui/theme/             ← SDK storage keys appTheme and themeMode
  tests/                  ← Vitest unit and e2e (outside the architecture graph)
rsbuild.config.ts         ← Remote and standalone environments, platform plugin
config/                   ← runtime.local.json (the dev server's runtime config), remote-manifest-entry.mjs
public/config/runtime.json ← Runtime config the image ships (client tender-web, no environment)
nginx/                    ← default.conf, document headers, security headers
Dockerfile                ← Node 26 builder, nginx-unprivileged runtime, uid 101
.githooks/pre-commit      ← Local commit gate; install with npm run hooks:install
test/smoke/               ← GET-only checks against the image or a deployment
test/browser/             ← Playwright: the standalone build in Chromium, Firefox, WebKit
docs/                     ← Pipeline, ADRs, observability, architecture diagrams
.github/workflows/        ← ci, test, quality, metrics, changelog, release
```

`src/` imports the SDK through public subpaths only. `npm run build` typechecks `src/` (`tsconfig.json`; tests live in `test/`) and then `tsconfig.test.json`. `npm run typecheck` is `tsconfig.test.json` only.

## Extending the remote

### Adding a route

1. Add the page under `src/presentation/pages/`. A workspace screen goes in `pages/tender/`.
2. Register it in `TenderRoutes` inside `src/app/routes/index.tsx`. Those routes are relative. Inside the shell they sit under `/t/:slug/tenders/*`. Standalone, the same tree is mounted at `/tenders/*`, and `/` and unknown paths redirect to `/tenders`.
3. Call `useRouteTemplate('/t/:slug/tenders/…')` in the page so telemetry groups by template.
4. Add a case in `test/e2e/app-flows.test.tsx` that visits the path, embedded and, when the path is public, standalone.
5. A new public path is a contract change. Update the routes table in `README.md` and, if a host depends on it, the runtime-contract table in `VERSIONING.md`.

Drafting C9–C11 is another remote. Link away. Do not add those screens here.

### Adding a domain contract, error or rule

1. Put it in the matching `src/domain/` folder: `repositories/` for a contract an adapter implements, `rules/` for a pure decision, `events/` for an action vocabulary or event port, `entities/` and `value-objects/` for the data. No React, no browser global, no SDK runtime (types only), no other layer: ESLint and arch-lint fail it.
2. A rule returns a result the page can show. User-facing words stay in the catalogue.
3. Unit-test it in `test/unit/domain/`.

### Adding a use case

1. Add the function in `src/application/commands/tender-commands.ts` or `src/application/queries/tender-queries.ts` and export it from `application/use-cases/tender.ts`. Take `TenderRepository` as an argument. No React and no browser global. The SDK is types plus `/problem` error classes.
2. Call it from the page or hook with the repository from `useTenderRepository()` (`presentation/features/tender/services.tsx`). Only `src/app/providers/composition.ts` constructs the repository; only `app/routes/index.tsx` passes it in.
3. Test the rule in `test/unit/domain/` and the screen in `test/e2e/` with the fixture repository.

### Adding an infrastructure adapter

1. Put it under `src/infrastructure/` and implement a domain port. It may import `domain/`, `shared/constants`, `shared/utilities` and the SDK. No React: expose a subscribe function on the port, and let presentation read it with `useSyncExternalStore`. It never imports presentation, application or `app/`.
2. There is no tenders API. The fixture adapter (`infrastructure/api/fixture-tender-repository.ts`) reads `infrastructure/api/tender-fixtures.ts` and writes edits through SDK `storage('tenders')`. A future HTTP adapter replaces that one export in `app/providers/composition.ts`. Do not add a local stand-in server.
3. Raw `localStorage` and `sessionStorage` are rejected by the platform ESLint rules. Per-workspace values use `storage('tenders')`. Drafts use the SDK's session storage through `useDraft`.
4. Pages reach storage through `useTenderRepository()`, metrics through `useTenderTelemetry()`, and the namespace through `APP_ID` in `shared/constants/app.ts`. They do not import `infrastructure/`. A new adapter is added to `TenderServices` and to `tenderServices` in `app/providers/composition.ts`.

### Adding a component or hook

1. `src/presentation/components/` for UI that stays here until `platform-design-system` exists. `src/presentation/features/tender/` for tender hooks. `src/shared/hooks/` for hooks with no tender rules (drafts, actor name). `src/shared/ui/theme/` for the theme. `src/shared/utilities/` for pure helpers.
2. A component may import `shared/`, `domain/` as types, React, and SDK `/i18n`, `/problem` and `/react`. A tender hook may also import application and SDK `/logging`, and reads adapters from `TenderServicesProvider`. Neither imports `infrastructure/` or `app/`.
3. Tailwind classes for styling. Fonts on the standalone page come from Fontsource (Geist and Inter), so `font-src 'self'` holds. No inline script in `index.html`.

### Changing the fixture

Sample rows live in `src/infrastructure/api/tender-fixtures.ts`. A list is seeded into SDK storage only when nothing is stored (`infrastructure/storage/tender-edits.ts`). A seed must not write on top of an existing value, and must not call `Date.now()` during render. `test/setup.ts` calls `resetTenderEdits()` around each DOM test.

### Adding a development or tooling environment variable

1. Read it where it is used (`rsbuild.config.ts`, `test/smoke/env.ts`, `.github/scripts/*`), with a safe default.
2. The page reads only `BUILD_VERSION` from the build. Everything environment-specific it needs at run time is `/config/runtime.json` (build once, deploy everywhere): add it there, not as a build arg.
3. Add a row to the environment table in `README.md` when a person running the app has to set it. `SMOKE_BASE_URL`, `SMOKE_MODE`, `ENVIRONMENT` and `COVERAGE_THRESHOLD` are tooling only.

### Upgrading the platform SDK

Move `@bcbp-solutions-fzc-llc/frontend-sdk`, `webpack-preset` and `eslint-plugin` together, to one exact version, and not ahead of the shell. The shell shares React, `@opentelemetry/api` and the SDK. A remote built on a newer SDK does not load in an older shell. Dependabot ignores these three packages. Update every document that names the version, including `CHANGELOG.md`.

### Adding a runtime config key or a build constant

1. Runtime settings live in `/config/runtime.json` and are validated by the SDK, which rejects unknown keys. A new key is an SDK schema change. Add it there first, then to `public/config/runtime.json`. The image's file has no `environment` on purpose. Each deployment mounts its own.
2. A build-time constant goes in `rsbuild.config.ts` `source.define` and `src/env.d.ts`. If the image needs it, add a Dockerfile `ARG` and pass it from the workflows' build-args. Never compile in an environment-specific value (a URL, an environment name): it belongs in `/config/runtime.json`.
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
2. `index.html`, SPA routes, `/config/runtime.json` and `/remoteEntry.js` stay `Cache-Control: no-cache`. Hashed files under `/assets/` and the hashed chunks beside `remoteEntry.js` stay immutable. `*.map` stays 404. `/healthz` stays a constant `ok`.
3. Document routes (`/` and the SPA fallback) use `nginx/document-headers.conf` (CSP, `DENY`, `noindex`). Other locations use `nginx/security-headers.conf` only.
4. Add the behaviour to `test/smoke/deployment.test.ts`. A startup check (size, `/healthz`, the container global, no `.map` in the image) belongs in `.github/scripts/smoke-tests.sh`.
5. Note the path in the pull request deployment notes. Publishing a tag does not deploy a cluster.

## Testing requirements

| Layer | Location | Docker | Notes |
|---|---|---|---|
| Unit | `test/unit/<area>/` | No | One area of `src/` per folder (see [test/README.md](test/README.md)) |
| Integration | `test/integration/` | No (builds the remote into a temp directory) | `remoteEntry.js` as web-shell loads it: share scope, `./App`, integrity, assets |
| Metrics-check | `test/unit/metrics/metrics-check.test.ts` | No | `.github/scripts/metrics-check.mjs` against the SDK. Runs with `npm test`. [test/README.md](./test/README.md) |
| SDK names and catalogue text | `test/unit/sdk/no-sdk-duplicates.test.ts`, `test/unit/i18n/tender-text.test.ts` | No | No copied SDK export name. No hard-coded user-facing text in pages, layouts or components |
| End to end | `test/e2e/` | No | List, intake, workspace navigation and the standalone redirect. `<App />` in `MemoryRouter` or alone |
| Smoke | `test/smoke/`, CI `smoke` job | Image or deployment | `.github/scripts/smoke-tests.sh`: image ≤ 200 MB and the startup gate, then `npm run test-smoke`. [test/smoke/README.md](./test/smoke/README.md) |
| Browser | `test/browser/`, CI `browser` job | `dist/` | Playwright in Chromium, Firefox and WebKit. `global-setup` serves `dist/` with the document policy from `nginx/document-headers.conf`. [test/browser/README.md](./test/browser/README.md) |

The host's contract, this remote mounted inside web-shell, stays in web-shell. This repository does not boot the shell.

Run one file:

```bash
npx vitest run test/e2e/app-flows.test.tsx
npx vitest run test/unit/domain/tender-rules.test.ts
```

### Tests that protect the contract

These tests pin behavior the shell and the standalone page depend on. Change them only when the contract change is intentional, and update `README.md` and `VERSIONING.md` in the same pull request.

- **`test/e2e/app-flows.test.tsx`** — the list, intake, workspace navigation, and `/` redirecting to `/tenders`.
- **`test/e2e/workspace-actions.test.tsx`** — commands that change the open tender through the fixture repository.
- **`test/unit/app/remote.test.tsx`** — the standalone basename comes from the SDK's workspace slug.
- **`test/unit/i18n/catalog.test.ts`** — every catalogue key is used, prefixed, and present.
- **`test/unit/sdk/dependency-rules.test.ts`** — no reimplemented SDK (no raw storage, no `fetch` client, no TanStack Query, Zustand or i18next).
- **`test/unit/architecture/layer-rules.test.ts`** and **`test/unit/architecture/arch-lint.test.ts`** — each layer rule and each architecture rule fires.
- **`test/unit/metrics/metrics.test.tsx`** — the counters match the inventory.
- **`test/unit/metrics/metrics-check.test.ts`** — the metrics-check script finds literal meters, reports the SDK's verdict, and ignores label names in the vocabulary table.
- **`test/unit/sdk/no-sdk-duplicates.test.ts`** — no module-level name copies an SDK export, and tests do not hand-build a problem body.
- **`test/unit/i18n/tender-text.test.ts`** — pages, layouts and components have no hard-coded user-facing text.
- **`test/integration/remote-entry.test.tsx`** — nothing environment-specific is compiled in (`PUBLIC_APP1_URL`, `VITE_APP1_URL`, `PLATFORM_ENVIRONMENT` set at build time are ignored).
- **`test/smoke/deployment.test.ts`** — what nginx must serve: the SPA rule, root-absolute scripts, manifest integrity, the SDK-validated runtime file, and the document security headers.
- **`test/browser/tenders.spec.ts`** — the production standalone build in a real browser.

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

`npm run test-browser` serves `dist/` (`test/browser/server.ts`). CI builds first. Install Chromium locally with `npx playwright install chromium`. Firefox and WebKit run in the CI Playwright image (`test/browser/README.md`). That server sends the document policy. Gzip, deleted source maps and `/healthz` inside the image are `test/smoke`.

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

`npm run arch-lint` is this remote's counterpart of web-shell's architecture lint. `.dependency-cruiser.cjs` declares the **components** (where each lives) and the **deps** (`mayDependOn`, `typeOnlyDependOn`, `vendors`, `typeOnlyVendors`, `anyVendorDeps`), and dependency-cruiser checks every import in `src/` in allowed mode. An undeclared dependency fails, and so does a file in no component, a cycle or an unresolvable import. Four named rules, as mfe-dashboard's, say why a dependency is refused and hold even where the allow-list is wide (bootstrap's `anyVendorDeps`, infrastructure's whole SDK): `presentation-no-sdk-data-access` (no SDK storage, metrics or config in `src/presentation/`), `no-telemetry-libraries` (no OpenTelemetry, prom-client or web-vitals), `no-server-state-libraries` (no TanStack, SWR, axios or ky, installed or not) and `src-not-to-test`. Tests are excluded. `test/unit/architecture/arch-lint.test.ts` proves every rule fires on probe files.

| Component | In | May depend on |
|---|---|---|
| `domain` | `src/domain/` | SDK types only |
| `application` | `src/application/` | `domain`; SDK types and `/problem` |
| `infrastructure` | `src/infrastructure/` | `domain`, `shared-kernel`; the SDK. No React |
| `shared-kernel` | `src/shared/constants/`, `src/shared/utilities/` | nothing else |
| `shared` | `src/shared/hooks/`, `src/shared/ui/` | `shared-kernel`; React, react-router; SDK `/react`, `/storage`; daisyUI |
| `components` | `src/presentation/components/` | `shared`, `shared-kernel`; `domain` as types; React; SDK `/i18n`, `/problem`, `/react` |
| `features` | `src/presentation/features/` | `application`, `shared-kernel`; `domain` as types; React, react-router; SDK `/logging`, `/problem`, `/react` |
| `pages` | `src/presentation/pages/` | `application`, `components`, `features`, `shared`, `shared-kernel`; `domain` and `layouts` as types; React, react-router; SDK `/react`, `/i18n` |
| `layouts` | `src/app/layouts/` | `components`, `features`, `shared`, `shared-kernel`; `domain` as types; React, react-router; SDK `/config`, `/i18n`, `/react` |
| `routes` | `src/app/routes/` | `layouts`, `pages`, `features`, `composition`, `infrastructure` (the catalog); React, react-router; SDK `/auth`, `/config`, `/react` |
| `composition` | `src/app/providers/` | `infrastructure`; `domain` as types |
| `bootstrap` | `src/app/bootstrap/` | `entry`, `shared`, `shared-kernel`; any package (the standalone page loads the fonts) |
| `entry` | `src/App.tsx` | `routes` |

Any file under `src/` may import CSS and images, and `src/env.d.ts`. A new folder or module is added to a component, with its deps, in the same pull request. Keep this table and [ARCHITECTURE.md](./ARCHITECTURE.md) together. `test/unit/architecture/arch-lint.test.ts` proves each rule fires on probe files. ESLint keeps the per-layer rules for editor feedback and owns the browser globals a dependency graph cannot see.

`npm run build` runs `tsc` before `rsbuild build`. `noUnusedLocals` and `noUnusedParameters` are on. TypeScript is `~6.0.2`.

## Guardrails

- Do not re-implement what the platform SDK exports. `test/unit/sdk/dependency-rules.test.ts` fails a hand-rolled HTTP client, raw storage, `Intl` formatting the SDK already does, and TanStack Query, Zustand or i18next.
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
- Buttons follow the SDK's permission and step-up hooks. The gateway still decides. Standalone is anonymous, so stored writes are dropped.

## Documentation update checklist

| What changed | Documents to update |
|---|---|
| Route, prop, or storage key | `README.md`, [ARCHITECTURE.md](./ARCHITECTURE.md) when the flow changed, `VERSIONING.md` when a host depends on it |
| SDK version | `package.json` (all three, exact), README, ARCHITECTURE, VERSIONING, CHANGELOG. The shell's version stays ahead |
| Runtime config key or build constant | `public/config/runtime.json`, `src/env.d.ts`, `README.md`, `ARCHITECTURE.md`, `CHANGELOG.md`, Dockerfile `ARG` and the workflow build-args when the image bakes it |
| nginx path or listen port | `nginx/default.conf`, `test/smoke/deployment.test.ts`, `README.md`, PR deployment notes |
| A diagram | `docs/architecture/mermaid/*.mmd` and the identical block in `ARCHITECTURE.md` (`node scripts/check-architecture-diagrams.mjs`) |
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

- [ ] `npm run lint`, `npm run arch-lint`, `npm run metrics-check` and `npm run typecheck` pass
- [ ] `npm run test:ci` passes (unit, e2e, coverage at least 95%)
- [ ] `npm run build` passes (typecheck and production bundle)
- [ ] Manual check when the change is visible: tender list, intake, a workspace screen, theme, logout, standalone and inside the shell when the shell mounts this remote
- [ ] For `src/`, `nginx/`, `Dockerfile`, `rsbuild.config.ts` or `index.html`: `npm run test-browser` after a build when a real engine is what can fail, and `npm run test-smoke` against the image when nginx or the document changed
- [ ] No debug logs, commented-out code, secrets, or `.env` values
- [ ] No fix that widens a lint or arch-lint rule to hide an import
- [ ] `CHANGELOG.md` `[Unreleased]` updated when the pull request touches `src/`, `package.json`, `package-lock.json`, `Dockerfile`, `nginx/`, `rsbuild.config.ts`, `config/**`, `public/config/**`, or `index.html` (`.github/workflows/changelog-check.yml` fails the pull request otherwise)
- [ ] Documentation checklist above reviewed. Diagrams equal their sources (`node scripts/check-architecture-diagrams.mjs`)
- [ ] The three `@bcbp-solutions-fzc-llc/*` packages stay on one exact version, not newer than the shell
- [ ] Container `tenders`, expose `./App`, optional `userLabel` and `onLogout`
- [ ] New `PUBLIC_*` build args documented, with a Dockerfile default when the image needs one
- [ ] Browser storage goes through `storage('tenders')`
- [ ] New metrics are Tier 3 and listed in `docs/observability.md`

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

## Deployment

Releases go through GitHub Actions. Details and the Cosign verify commands are in [VERSIONING.md](./VERSIONING.md). Job order is in [docs/pipeline/README.md](docs/pipeline/README.md).

**On push to `main` or `master`:**

1. `validate-test` (coverage, the 95% gate, `npm run build`, the bundle budget), `validate-quality` (ESLint, arch-lint, metrics-check, typecheck, workflow hygiene, digest pin, production npm audit) and `validate-metrics` run in parallel with the image build. `browser` starts too.
2. Hadolint runs before the image build.
3. Trivy (fails on a CRITICAL, HIGH or UNKNOWN CVE that has a fix; `.trivyignore` entries are skipped) and the smoke job (startup gate, then `npm run test-smoke` against the container) run after the image exists.
4. After `validate-test`, `validate-quality`, `validate-metrics`, Trivy, smoke and `browser` pass, the image `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender` is pushed with the branch tag and `sha-<short>`, then Cosign-signed.

**On a `vX.Y.Z` or `vX.Y.Z-*` tag:** validate, require a matching `## [X.Y.Z]` changelog section, pack the dist tarball with source maps removed (the maps stay the workflow artifact `sourcemaps-<tag>`), push the image, scan at CRITICAL and HIGH, attach the SBOM and SLSA provenance, sign, and open the GitHub Release. The Git tag keeps the `v`. The image tags are `X.Y.Z`, `X.Y`, `X`, and `latest` for a stable release. A pre-release tag publishes `X.Y.Z-rc.N` only.

Tagging does not deploy a cluster. Call out a new runtime config key, an SDK version bump, or an nginx path change in the pull request deployment notes so whoever rolls the image updates that environment's `/config/runtime.json` and the shell's remote manifest (`ownerDomain: tender_management` for `tenders`).
