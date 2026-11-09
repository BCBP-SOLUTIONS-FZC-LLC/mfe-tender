# mfe-tender

The tenders remote for the BCBP micro-frontend platform. It renders tender discovery, intake, information, lifecycle and tracking (screens C1–C8 and C12–C17). web-shell loads `remoteEntry.js` and mounts `./App` inside the shell origin. This repository does not sign users in, does not hold tokens, and does not call a tenders API. Drafting screens C9–C11 belong to a separate remote.

**Repository:** `github.com/BCBP-SOLUTIONS-FZC-LLC/mfe-tender`
**Runtime:** Node.js 26 · Rsbuild 2 (Rspack) · React 19.3 · `@bcbp-solutions-fzc-llc/frontend-sdk` `1.0.0-alpha.5` · private npm package `mfe-tender` (`"private": true`) · production image is nginx on port **8080**
**Contract:** Module Federation remote `tenders`, container `__platform_mfe_tenders`, expose `./App` from `src/App.tsx`, built with `@bcbp-solutions-fzc-llc/webpack-preset` (`role: 'remote'`). Optional props are `userLabel` and `onLogout`. React, React DOM, the OTel API and the SDK come from the shell as strict singletons. Versioning of the image and that contract is in [VERSIONING.md](./VERSIONING.md).
**Design:** [ARCHITECTURE.md](./ARCHITECTURE.md) is the structure (layers, bootstrap, routing, storage, cache, the image). The decisions are in [docs/adr](./docs/adr/README.md). The platform SDK stays the source of auth, i18n, storage, logging, metrics and `useApi`.
**Status:** Nothing is tagged. `package.json` `version` is `0.0.0`. Not deployed. The shell does not mount `/tenders` until that route exists there. On an SDK upgrade the shell deploys first: this remote is built on `1.0.0-alpha.5` and must not move ahead of the shell that loads it.

---

## Mental model

| This remote owns | Lives elsewhere |
|---|---|
| Tender screens C1–C8 and C12–C17, and the workspace chrome around them | Sign-in, MFA, tokens, the workspace slug (web-shell and the SDK's `/auth`) |
| Domain rules and the `TenderRepository` port. The fixture adapter is the implementation until a tenders API exists | A tenders API. Edits in SDK storage are not a backend |
| Tier 3 metrics `tender_management_tenders_*` | Tier 1 browser metrics and the `/otel` export (the SDK, started by the shell) |
| `GET /healthz`, `remoteEntry.js`, and the standalone document | Cluster rollout, and the shell's `/remotes/manifest.json`. A tag publishes an image. It does not deploy |
| Optional `userLabel` and `onLogout` on `./App` | The shell value (`useCurrentUser`, `useSignOut`). Logout without `onLogout` goes to `auth.signInUrl`, else `PUBLIC_APP1_URL` |

Inside the shell, this remote does not call `initializeCore`. Opened alone, `src/app/bootstrap/main.tsx` starts a standalone page so the same screens can be opened without the shell. That page is anonymous.

---

## Why this remote exists

The tender screens are a separate build. The browser still needs one bundle the shell can load that:

- Renders the tender list, intake and workspace under the shell's `/t/:slug/tenders/*`.
- Takes React, the OTel API and the SDK from the shell, so the page has one copy of each.
- Keeps a thrown screen inside `MFEErrorBoundary` (`mfe="tenders"`). Inside the shell, the shell's `RemoteBoundary` wraps the expose as well.

This is enforced structurally, not by convention:

- **Layers.** `src/` follows the constitution's folders: presentation → application → domain, with infrastructure implementing domain contracts and `app/` as the composition root. `eslint.config.js` and `npm run arch-lint` (`.dependency-cruiser.cjs`) fail any import across a layer the rules do not allow, in CI. Pages still import the SDK and `app/composition.ts`. Those edges are declared.
- **No copies of the SDK.** `src/tests/unit/sdk/dependency-rules.test.ts` fails a hand-rolled HTTP client, raw storage, and TanStack Query, Zustand or i18next.
- **One wiring point.** `src/app/composition.ts` exports the fixture repository. An HTTP adapter replaces that export when a tenders API exists.

Local development runs the standalone page at `http://localhost:5003`.

---

## What the browser sees

There is no API server in this repository. The production process is nginx serving the Rsbuild `dist/` tree. Tender rows come from `src/mocks/tenders.ts`. Signed-in edits are kept in SDK storage for the workspace. Standalone writes are dropped, and a banner says so.

### Routes

| Screen | Path |
|---|---|
| C1 Tender list | `/t/:slug/tenders` |
| C2 Intake inbox | `/t/:slug/tenders/intake` |
| C3 Overview | `/t/:slug/tenders/:tenderId` |
| C4 Documents | `…/documents` |
| C5 Key Tender Information | `…/key-information` |
| C6 Risk / bid-no-bid | `…/risk` |
| C7 Stages | `…/stages` |
| C8 Deliverables | `…/deliverables` |
| C12 Gaps | `…/gaps` |
| C13 Clarifications | `…/clarifications` |
| C14 Decisions | `…/decisions` |
| C15 Submission | `…/submission` |
| C16 Restriction & access | `…/access` |
| C17 Activity | `…/activity` |

| How it is opened | Paths |
|---|---|
| Inside the shell | `useInRouterContext()` is true. Routes are relative under the shell's `/t/:slug/tenders/*` |
| Alone (`npm run dev`, or the image) | `BrowserRouter`. The basename is the SDK workspace slug when the URL is under `/t/<slug>/`. `/` and unknown paths redirect to `/tenders` |

Each page calls `useRouteTemplate('/t/:slug/tenders/…')` so telemetry groups by template. Dashboard and User management are plain anchors. The shell handles them with a full page load. This router only knows `/tenders`. Opening Sections from Deliverables leaves this remote for Drafting.

### How it starts

**Inside web-shell.** The shell's manifest names `tenders`. The SDK's `loadRemote` reads `remoteEntry.js`, which defines `var __platform_mfe_tenders`, and renders `./App`. This file does not run `src/app/bootstrap/main.tsx`. `src/app/bootstrap/remote.ts` is an empty module so Rsbuild has an entry.

**Standalone.** `main.tsx` shows the stored theme (or light), then `startStandalone()`. That calls `initializeCore` (`serviceName` `mfe-tender`, `domain` `portal`) and `loadRuntimeConfig` with a 5 second timeout. A missing or invalid config does not stop the page. Logout then uses `PUBLIC_APP1_URL`. The metric owner is not this identity. Counters register only when the shell manifest sets `ownerDomain` to `tender_management`.

Dev server: `http://localhost:5003` (`strictPort`). HMR is off, so `remoteEntry.js` stays a synchronous container. The image listens on **8080**.

### Federation contract

| Item | Value |
|---|---|
| Remote | `tenders` (`rsbuild.config.ts`, `pluginPlatform({ role: 'remote', name: 'tenders' })`) |
| Container | `__platform_mfe_tenders` |
| Expose | `./App` from `src/App.tsx`, which re-exports `src/app/routes.tsx` |
| Entry | `remoteEntry.js`, plus `remote-manifest-entry.json` (`entry`, `version`, `integrity`). The file this build writes records `ownerDomain: portal`. The shell's manifest must set `tender_management` and an absolute `entry` |
| Props | Optional `userLabel` and `onLogout`. The label falls back to the signed-in email or name, else the catalogue's "User". Logout without `onLogout` calls `useSignOut()`, and if that rejects, `auth.signInUrl` or `PUBLIC_APP1_URL` |
| Shared | `react`, `react-dom`, `@opentelemetry/api`, the SDK. Strict singletons from the shell (`import: false`). `react-router-dom` is not shared, so this remote keeps its own router under the workspace prefix |

A Vite remote does not load through the SDK's `loadRemote`. Do not build this remote against a newer SDK than the shell.

### nginx paths

| Path | Behavior |
|---|---|
| `GET /healthz` | `200` and the text `ok`. No access log. It does not check the shell, the fixtures or the SDK |
| `GET /` and extension-less routes | Standalone document (`id="app"`), `Cache-Control: no-cache`, the document CSP (`default-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Robots-Tag: noindex` |
| `GET /remoteEntry.js` | `no-cache`, `Access-Control-Allow-Origin: *`, gzip. The shell loads it with `crossorigin="anonymous"` |
| Hashed chunks beside the entry, and `GET /assets/*` | `Cache-Control: public, max-age=31536000, immutable`, CORS `*` |
| `GET /config/runtime.json` | `no-cache`. `404` when the file is absent (never `index.html`) |
| `*.map` | `404`. The image also deletes maps before they are copied |
| Every response | gzip for text, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, no nginx version |

The container listens on **8080** as uid **101**. The image sends the document CSP itself. There is no Trusted Types policy and no CloudFront split.

---

## Input validation and error handling

There is no tenders API, so this remote does not parse problem responses from one. A business rule that refuses an action returns a result. The page shows the catalogue message, and `tender_management_tenders_actions_total` records `failure`. Step-up holds the action and records `step_up_required_total`. The gateway still decides. Buttons follow `useHasPermission` and `useStepUp`. Standalone is anonymous, so stored writes are dropped.

Words come from `src/infrastructure/configuration/locales`. `src/tests/unit/catalog.test.ts` fails a key the source calls that is missing, a key nothing calls, and a screen key without its prefix. The ESLint plugin forbids unsafe HTML.

### Notable validation rules

| Rule | Enforcement |
|---|---|
| An action the rules refuse is not applied | `src/domain/tender/rules.ts`. The page shows catalogue text, not an invented error |
| Unknown `:tenderId` | The workspace shows "Tender not found." The list stays reachable |
| A fixture seeds a list only when storage is empty | `infrastructure/storage/tender-edits.ts`. A seed must not write, and must not call `Date.now()` during render |
| Dropdowns store a code | The `value` is the English code. The label is catalogue text |
| Standalone `/config/runtime.json` is validated by the SDK | `startStandalone` never rejects. Logout falls back to `PUBLIC_APP1_URL` (`http://localhost:5001` when the build arg is empty) |
| `PUBLIC_APP1_URL` is not taken from the query string | It is a build arg (`config/app1Url.ts`) |
| No tokens in this repository | SDK `/auth` when the shell is present. Lint rejects raw storage |
| Text is catalogue text | `catalog.test.ts`. Brand and fixture sample rows stay as data |

A render error is caught by `MFEErrorBoundary` with `mfe="tenders"`. Inside the shell, the shell's `RemoteBoundary` wraps the expose. The sidebar stays.

---

## Architecture

```
mfe-tender/
├── src/
│   ├── App.tsx                  # Federation expose. Re-exports app/routes.tsx
│   ├── app/
│   │   ├── bootstrap/           # main.tsx and standalone.ts (standalone only); remote.ts is empty
│   │   ├── routes.tsx           # Relative routes, or a standalone BrowserRouter
│   │   ├── layouts/             # Sidebar, theme, logout, workspace sub-nav
│   │   └── composition.ts       # The fixture repository. The only wiring point
│   ├── presentation/pages/      # C1–C8 and C12–C17
│   ├── application/tender/      # Commands and queries. The repository is an argument
│   ├── domain/tender/           # Model, TenderRepository, rules
│   ├── infrastructure/          # Fixture adapter, SDK storage, catalogue, metrics
│   ├── components/, hooks/, theme/, lib/   # UI until platform-design-system exists
│   ├── i18n.ts, metrics.ts, data/   # Re-exports so pages do not import infrastructure/
│   ├── mocks/tenders.ts         # Sample rows
│   └── tests/                   # Vitest unit and e2e
├── .dependency-cruiser.cjs      # Architecture lint
├── rsbuild.config.ts            # Remote and standalone builds
├── config/                      # app1Url.ts, remote-manifest-entry.mjs
├── public/config/runtime.json   # Runtime config the image ships (no environment)
├── eslint.config.js             # TypeScript, React hooks, platform rules, layer rules
├── nginx/                       # default.conf, document headers, security headers
├── Dockerfile                   # Node 26 builder, nginx-unprivileged runtime
├── test/smoke/                  # GET-only checks against the image or a deployment
├── test/browser/                # Playwright: the standalone build in three engines
├── docs/                        # ADRs, pipeline, observability, architecture diagrams
├── .github/workflows/           # ci, test, quality, metrics, changelog, release
└── VERSIONING.md                # Image tags and how to cut a release
```

`src/` imports the SDK through public subpaths only. The ESLint plugin fails a root or deep import.

### Dependency rules (enforced by ESLint and `npm run arch-lint` in CI)

| Layer | May import | Must not |
|---|---|---|
| `domain/` | SDK types | React, the browser, any other layer, the SDK runtime |
| `application/` | `domain/`; SDK types and `/problem` | React, the browser, `infrastructure/`, `presentation/`, `app/` |
| `infrastructure/` | `domain/`, `mocks/`, the SDK, React where a store hook needs it | `presentation/`, `application/`, `app/` |
| `presentation/` | Composition, application, components, hooks, facades, `lib/`; `layouts/` as types; SDK `/react` and `/i18n` | `infrastructure/`; `fetch`, storage, `location`, `history`, `navigator`, `open` |
| `app/composition.ts` | The fixture adapter; `TenderRepository` as a type | The screens |
| `app/routes.tsx`, layouts | What they render; SDK `/auth`, `/config`, `/i18n`, `/react` | `infrastructure/` |

The full component map is in [CONTRIBUTING.md](./CONTRIBUTING.md) (§ Architecture lint). `src/tests/unit/layer-rules.test.ts` and `src/tests/unit/arch-lint.test.ts` prove each rule fires.

### Storage

| Key | Store | Purpose |
|---|---|---|
| `appTheme`, `themeMode` | SDK `storage('tenders')` | Theme id, and `light` or `dark`. Writes are ignored until someone is signed in, so standalone resets on reload |
| `tender.lists`, `tender.patches` | SDK `storage('tenders')` | Intake decisions, workspace lists, workflow, owner, outcome, withdrawal, restriction |
| Draft fields | SDK session storage, via `useDraft` | Free text kept across an SDK sign-in, step-up or reload redirect, then restored once |
| Search text | React state | Not stored |
| Tokens | None | The shell's SDK holds them in memory |

Details: [ARCHITECTURE.md](./ARCHITECTURE.md) § Browser storage and § Cache strategy.

### Shared library dependencies

| Package | Version | What it provides |
|---|---|---|
| `@bcbp-solutions-fzc-llc/frontend-sdk` | `1.0.0-alpha.5` (exact) | Auth hooks, runtime config, storage, i18n, logging, metrics, `useApi`, `MFEErrorBoundary` |
| `@bcbp-solutions-fzc-llc/webpack-preset` | `1.0.0-alpha.5` (exact) | `pluginPlatform({ role: 'remote' })`: the container, the share scope, chunk loading |
| `@bcbp-solutions-fzc-llc/eslint-plugin` | `1.0.0-alpha.5` (exact) | Public-subpath imports, no identity headers, no raw storage, no unsafe HTML |
| `react`, `react-dom` | 19.3 | Taken from the shell when loaded as a remote. Bundled in the standalone page |
| `react-router-dom` | 7 | This remote's own router. Not shared with the shell |
| `@opentelemetry/api` | `1.10.0` (exact) | Shared singleton. The SDK's telemetry runs on it |
| Tailwind 4, daisyUI, `@fontsource-variable/*` | — | Local UI and self-hosted Geist and Inter |
| `dependency-cruiser` | `18.7.0` (dev, exact) | `npm run arch-lint` |
| `@playwright/test` | `1.64.1` (dev, exact) | `npm run test-browser` |

The three platform packages move together, and not ahead of the shell ([CONTRIBUTING.md](./CONTRIBUTING.md)).

---

## Loaded by the shell

The host checklist, including the manifest, is [ARCHITECTURE.md](./ARCHITECTURE.md) § Host checklist.

1. Build this remote with the preset (`role: 'remote'`, name `tenders`, expose `./App`). Copy `remote-manifest-entry.json` into the environment's `/remotes/manifest.json` with an absolute `entry`, the `integrity` from that file, and `ownerDomain: tender_management`.
2. Mount it at `/t/:slug/tenders/*`. Pass `userLabel` and `onLogout` when the shell owns them.
3. Share React, `@opentelemetry/api` and the SDK from the same preset version this remote was built with.
4. The remote reads the user with `useCurrentUser()`, permissions with `useHasPermission`, step-up with `useStepUp`, text with `useT('tenders')`, and storage with `storage('tenders')`. It does not run its own Keycloak client.
5. A failed load stays in the shell's `RemoteBoundary`. The rest of the shell keeps running.

The shell's contract suite stays in web-shell. This repository does not boot the shell.

---

## Local development

### Prerequisites

- Node.js 26 and npm (`.nvmrc`)
- A GitHub token with `read:packages`, SSO-authorised for the organisation, in `NODE_AUTH_TOKEN`. `.npmrc` sends the `@bcbp-solutions-fzc-llc` scope to GitHub Packages
- Docker, when you want the production image

### Setup

```bash
git clone https://github.com/BCBP-SOLUTIONS-FZC-LLC/mfe-tender
cd mfe-tender
gh auth refresh -s read:packages
export NODE_AUTH_TOKEN=$(gh auth token)
npm ci
npm run hooks:install
npm run dev
```

The standalone page is at **http://localhost:5003**. You land on `/tenders`. There is no session, so the banner says changes last until reload, and theme and tender writes are dropped. Logout goes to `http://localhost:5001` unless `PUBLIC_APP1_URL` or `auth.signInUrl` says otherwise.

To load `remoteEntry.js` from a shell on port 5001, run this dev server and point that shell's manifest at `http://localhost:5003/remoteEntry.js`. The shell still needs a `/t/:slug/tenders` route before the screens appear there. CORS on the dev server is `*`. Reload the shell by hand: HMR is off so the container stays synchronous.

### Trying the flows locally

With `npm run dev`:

| Flow | How |
|---|---|
| Tender list | Open http://localhost:5003. The heading is "All tenders". A fixture row is `T-482` (`tnd-1001`) |
| Intake | Open `/tenders/intake`. A failed load shows the error and a retry |
| Workspace | Open `/tenders/tnd-1001`. The sub-nav reaches documents through activity |
| Unknown path | Open `/not-a-page`. The page returns to `/tenders` |
| Nested reload | Reload `/tenders/intake`. Scripts stay `/assets/…`, not `/tenders/assets/…` |
| Signed-out edits | Change a tender, reload. The change is gone. The banner says to sign in through the shell |
| Theme | Pick a theme. Reload. Standalone returns to light, because storage ignores anonymous writes |

### Developer tools

| Tool | What it does |
|---|---|
| `npm run hooks:install` | Pre-commit gate: staged env files, workflow hygiene, Dockerfile digest pin, `tsc --noEmit` |
| `npm run arch-lint` | Component boundaries (`.dependency-cruiser.cjs`) |
| `node scripts/check-architecture-diagrams.mjs` | Every diagram in ARCHITECTURE.md equals its `.mmd` source |

### Common commands

| Command | Description |
|---|---|
| `npm run dev` | Rsbuild dev server on port 5003. HMR off |
| `npm run build` | `tsc` (sources and tests) and the production bundle, then `remote-manifest-entry.json` |
| `npm run preview` | Serve `dist/` on port 5003 |
| `npm run lint` | ESLint, including the platform rules. On PowerShell, `npx eslint . --max-warnings 0` |
| `npm run arch-lint` | Every dependency in `src/` declared in `.dependency-cruiser.cjs` |
| `npm run typecheck` | `tsc` over `src/` and the test configs (`tsconfig.test.json`) |
| `npm test` | Vitest once (unit and e2e) |
| `npm run test-unit` | `src/tests/unit` and `test/unit` |
| `npm run test-e2e` | `src/tests/e2e` |
| `npm run budget` | Gzip budget over `dist/` after a build: entry 230 KB, total JS+CSS 270 KB, largest file 85 KB, images 160 KB |
| `npm run metrics-check` | The counters match [docs/observability.md](./docs/observability.md) |
| `npm run metrics:inventory` | The metrics unit tests |
| `npm run test-browser` | Playwright against the production standalone build ([test/browser/README.md](./test/browser/README.md)). Build first |
| `npm run test-smoke` | The smoke suite against `SMOKE_BASE_URL` ([test/smoke/README.md](./test/smoke/README.md)) |
| `npm run test:coverage` | Vitest with the v8 report |
| `npm run test:ci` | Coverage plus the 95% gate (`.github/scripts/coverage-gate.mjs`) |
| `npm run hooks:install` | Copy `.githooks/pre-commit` into `.git/hooks` |

### Run one test file

```bash
npx vitest run src/tests/e2e/app-flows.test.tsx
npx vitest run src/tests/unit/domain/tender-rules.test.ts
```

---

## Testing

| Layer | Path | What it exercises |
|---|---|---|
| Unit | `src/tests/unit/` | Domain rules, the catalogue, theme, standalone config, metrics, architecture lint, the SDK dependency rules, `main.tsx` |
| Metrics-check | `test/unit/metrics-check.test.ts` | `.github/scripts/metrics-check.mjs` against the SDK. `npm test` runs it |
| End to end | `src/tests/e2e/` | The list, intake, workspace navigation and the standalone redirect, with `<App />` in `MemoryRouter` or alone |
| Smoke | `test/smoke/` | `npm run test-smoke` against the image (CI) or a deployment: the SPA rule, root-absolute scripts, manifest integrity, the SDK-validated runtime file, document security headers. See [test/smoke/README.md](./test/smoke/README.md) |
| Browser | `test/browser/` | `npm run test-browser` after a build: the production standalone build in Chromium, Firefox and WebKit, served with the document policy. See [test/browser/README.md](./test/browser/README.md) |

Vitest uses happy-dom at `http://localhost:5003/` and Testing Library. `vitest.config.ts` does not load Rsbuild. DOM tests start a fresh SDK and clear tender edits (`src/tests/setup.ts`). A file marked `// @vitest-environment node` skips that. No suite calls a tenders API.

### Canonical tests

- **`src/tests/e2e/app-flows.test.tsx`** — the list, intake, workspace navigation, and `/` redirecting to `/tenders`.
- **`src/tests/e2e/workspace-actions.test.tsx`** — commands that change the open tender through the fixture.
- **`src/tests/unit/catalog.test.ts`** — every catalogue key is used, prefixed, and present.
- **`src/tests/unit/sdk/dependency-rules.test.ts`** — no reimplemented SDK.
- **`src/tests/unit/layer-rules.test.ts`**, **`arch-lint.test.ts`** — every layer rule and architecture rule fires.
- **`src/tests/unit/app1-url.test.ts`** — `PUBLIC_APP1_URL` is the build arg.
- **`test/unit/metrics-check.test.ts`** — the metrics-check script finds literal meters and reports the SDK's verdict.
- **`test/unit/no-sdk-duplicates.test.ts`** and **`test/unit/tender-text.test.ts`** — no copied SDK export name, and no hard-coded user-facing text.
- **`test/smoke/deployment.test.ts`** — what nginx must serve.
- **`test/browser/tenders.spec.ts`** — the production standalone build in a real browser.

### Coverage

`npm run test:ci` fails when statements, branches, functions, or lines fall below **95%**. Coverage includes `src/**/*.{ts,tsx}` and excludes `src/tests`, declaration files and CSS. `test/unit`, `test/smoke` and `test/browser` are outside that include. `COVERAGE_THRESHOLD` overrides the gate locally. CI does not set it.

---

## Configuration

### Runtime (`/config/runtime.json`)

Inside the shell, the shell has already loaded this file and this remote does not. The standalone page loads the image's copy and the SDK validates it. The image ships no `environment`. Each deployment mounts its own file. Smoke `live` fails a deployment whose file names a different `environment` than `ENVIRONMENT`.

| Key | Image default (`public/config/runtime.json`) |
|---|---|
| `environment` | Absent. A deployment that wants one writes it |
| `api.baseUrl` | `/api` (unused: there is no tenders client) |
| `auth.idpOrigin` | `https://auth.bcbpsolutions.com` |
| `auth.clientId` | `tender-web` |
| `auth.signInUrl` | Absent. When a deployment sets it, standalone logout uses it |
| `auth.redirectPath` | `/auth/callback` |
| `i18n` | `en` |
| `telemetry.otlpBaseUrl` | `/otel` (the shell exports; standalone does not start telemetry) |

Do not put secrets in this file. It is served to every browser.

### Build time

| Variable | Default | Purpose |
|---|---|---|
| `PUBLIC_APP1_URL` | `http://localhost:5001` | Standalone logout when `auth.signInUrl` is absent |
| `PLATFORM_ENVIRONMENT` | `prod` for a production build, `local` for `npm run dev` | Standalone `initializeCore` only. Not the metric owner |
| `BUILD_VERSION` | `package.json` `version` | Recorded on the build. `package.json` is `0.0.0` until the first tag |
| `NODE_AUTH_TOKEN` | — | `npm ci` only, and the image build secret `npm_token` |

The image takes `PUBLIC_APP1_URL`, `PLATFORM_ENVIRONMENT`, `BUILD_VERSION` and `SOURCE_DATE_EPOCH` as build args.

### Development and tooling variables

| Variable | Read by | Purpose |
|---|---|---|
| `SMOKE_BASE_URL` | `test/smoke` | The image or deployment the smoke suite checks (required) |
| `SMOKE_MODE` | `test/smoke` | `image` (this image's headers) or `live` (a deployment, including the `environment` check) |
| `ENVIRONMENT` | `test/smoke` | The environment the runtime file is validated with. In `live`, the deployed file must name it |
| `COVERAGE_THRESHOLD` | `.github/scripts/coverage-gate.mjs` | Overrides the 95% gate locally. CI never sets it |

---

## Security

| Topic | Guidance |
|---|---|
| **Tokens** | This remote writes none. The shell's SDK keeps them in memory |
| **Storage** | Theme and edits go through `storage('tenders')`, which the SDK namespaces and clears on logout. Anonymous writes are ignored |
| **Logout target** | `PUBLIC_APP1_URL` is a build arg. An open navigation, so the pipeline sets it |
| **Remote code** | The shell executes `./App` in the shell origin. `remoteEntry.js` is pinned by `integrity` outside local, dev and test |
| **CSP** | The standalone image sends `script-src 'self'` and `font-src 'self'` on the document (self-hosted Geist and Inter, no inline script or style). No Trusted Types policy. Inside the shell, the shell's CSP applies |
| **Source maps** | Hidden at build, deleted from the image, `404` if requested. A release keeps `sourcemaps-<tag>` as a workflow artifact |
| **Fixture data** | Names and emails in `src/mocks/tenders.ts` are sample rows |
| **Permissions** | UI hints. Standalone is anonymous. The gateway still decides |
| **Image** | nginx runs as uid 101. The registry token is a BuildKit secret and never lands in a layer |
| **Reporting** | [SECURITY.md](./.github/SECURITY.md). Email vijay@bcbpsolutions.com with subject `[mfe-tender]` |

---

## Observability

The shell starts telemetry for the page. This remote adds two Tier 3 counters and nothing else. Names, labels and the inventory are in [docs/observability.md](./docs/observability.md).

**Identity when the shell has loaded it.** `domain` `tender_management` (the shell manifest's `ownerDomain`), `service` `tenders`. `getServiceMeter` refuses any other owner. The standalone page's `initializeCore` identity is `mfe-tender` / `portal`, and it records no metrics.

### Metrics

- **Tier 1 — `platform_web_*`:** the SDK, labelled `mfe="tenders"`, once governance ratifies them. This remote does not create them.
- **Tier 2 — `tender_management_*`:** none. A shared name needs a registry change first.
- **Tier 3 — `tender_management_tenders_*`:** `actions_total{action,outcome}` and `step_up_required_total{action}`.

`npm run metrics-check` creates them against the SDK and checks the inventory. `validate-metrics.yml` runs gincommon's `metricslint check -strict`.

Render errors go through `MFEErrorBoundary` (`mfe="tenders"`). Export to `/otel` is the shell's. This remote does not call `initializeTracing`.

---

## Deployment

A tag publishes a signed image. Nothing in this repository deploys it.

| Concern | Where |
|---|---|
| Image | `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`, nginx on 8080 as uid 101. Tags, Cosign and how to cut a release: [VERSIONING.md](./VERSIONING.md) |
| Per environment | A mounted `/config/runtime.json` for the standalone page, and the shell's `/remotes/manifest.json` with `tenders` (`ownerDomain: tender_management`, absolute entry, integrity) |
| Pairs | This remote's SDK pin must not be newer than the shell that loads it. The shell deploys first on an SDK upgrade |
| Deploy check | `SMOKE_BASE_URL=https://<host> SMOKE_MODE=live ENVIRONMENT=<target> npm run test-smoke` |
| Rollback | Redeploy the previous image. `index.html`, `runtime.json` and `remoteEntry.js` are `no-cache`, so it takes effect on the next load |

---

## CI

Six workflow files, nine `ci.yml` jobs. Markdown-only pushes do not run `ci.yml`. Job order and the failure runbooks are in [docs/pipeline](docs/pipeline/README.md).

Every `npm ci` reads `@bcbp-solutions-fzc-llc/*` from GitHub Packages with `GITHUB_TOKEN` (`packages: read`). This repository needs read access on each package's page: Package settings → Manage Actions access → Add repository.

- **`ci.yml`** — orchestrator. `validate-test.yml`, `validate-quality.yml` and `validate-metrics.yml` run in parallel with `build-image` (Hadolint, then a Buildx cache build). Trivy and the smoke job follow the image build; the smoke job sets up Node, runs `npm ci`, then `smoke-tests.sh` (size, startup gate, then `test/smoke`). `browser` runs the standalone production build in Chromium, Firefox and WebKit and gates the image push. Pull requests get a status comment, failures included. A push to `main` or `master` also pushes `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`, tagged with the branch name and `sha-<short>`, and Cosign-signs that digest.
- **`validate-test.yml`** — `npm ci`, `npm run test:coverage`, the 95% coverage gate, `npm run build`, then the bundle budget (`npm run budget`).
- **`validate-quality.yml`** — ESLint (`--max-warnings 0`), `npm run arch-lint`, `npm run metrics-check` and `npm run typecheck`. Workflow files must use literal operators and LF line endings, `Dockerfile` `FROM` lines must be digest-pinned, `.dockerignore` must exist, and `npm audit --omit=dev --audit-level=high` must pass.
- **`validate-metrics.yml`** — platform-gincommon's `metricslint check -strict` on the metric inventory. It needs `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN` to check out that repository.
- **`changelog-check.yml`** — a pull request that touches `src/`, `package.json`, `package-lock.json`, `Dockerfile`, `nginx/`, `rsbuild.config.ts`, `config/**`, `public/config/**`, or `index.html` must also update `CHANGELOG.md`.
- **`release.yml`** — tag `vX.Y.Z` or `vX.Y.Z-*`, or a manual run with a tag input. Re-validates, requires a matching changelog section, packs `mfe-tender_<tag>_dist.tar.gz` (source maps removed; kept as the workflow artifact `sourcemaps-<tag>`), pushes the image by digest only, scans it (CRITICAL and HIGH), attaches the SBOM and SLSA provenance, signs with Cosign, and only then adds the semver tags and `latest`, so a failed step leaves an untagged digest and moves no tag; then it opens the GitHub Release. Tagging does not deploy a cluster.

web-shell's dashboard-contract job is the host's suite. It stays in the host.

Image tag rules, the Cosign identity, and the maintainer steps are in [VERSIONING.md](./VERSIONING.md).

Dependabot is enabled for npm, Docker, and GitHub Actions. Its npm job reads GitHub Packages through the Dependabot secret `PACKAGES_READ_TOKEN` (`read:packages`) and leaves the three `@bcbp-solutions-fzc-llc/*` packages alone: they move by hand, together. A `@playwright/test` update also bumps the browser job's container tag and digest.

---

## Docker

### Production image

```bash
export NODE_AUTH_TOKEN=$(gh auth token)
docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -t mfe-tender:local .
docker run --rm -p 18080:8080 mfe-tender:local
curl -s http://localhost:18080/healthz
```

To point the standalone page at another environment, mount that environment's runtime file over the default:

```bash
docker run --rm -p 18080:8080 \
  -v "$PWD/runtime.json:/usr/share/nginx/html/config/runtime.json:ro" \
  mfe-tender:local
```

Two stages, both digest-pinned: `node:26-bookworm` runs `npm ci` and `npm run build`, then deletes the source maps; `nginxinc/nginx-unprivileged:1.31-alpine` serves `/usr/share/nginx/html` as uid 101. The CI smoke job fails the image above 200 MB, requires `/healthz` and a document that contains `id="app"`, checks the container global, fails when the image contains a `.map` file, and then runs `npm run test-smoke`. Locally, after the `docker run` above: `SMOKE_BASE_URL=http://127.0.0.1:18080 npm run test-smoke`.

### Minimum per-environment configuration

The image ships `public/config/runtime.json` with client `tender-web` and no `environment`. A mounted file replaces it whole. For a standalone deployment, start from the image's file and set at least:

```jsonc
{
  "environment": "staging",
  "auth": {
    "idpOrigin": "https://auth.bcbpsolutions.com",
    "clientId": "tender-web",
    "signInUrl": "https://<shell-host>/"
  }
}
```

The shell's own `/config/runtime.json` is what applies when this remote is mounted inside the shell. The shell's `/remotes/manifest.json` names this image's entry:

```json
{ "tenders": { "entry": "https://<tenders-host>/remoteEntry.js", "version": "0.0.0", "ownerDomain": "tender_management", "integrity": "sha384-…" } }
```

`integrity` is the value in this build's `remote-manifest-entry.json`. `ownerDomain` must be `tender_management` or the counters do not register. The file the image writes records `portal`.

### Health

| Endpoint | Returns | Meaning |
|---|---|---|
| `GET /healthz` | `200` and `ok` | nginx is serving. It does not check the shell, the fixtures or the SDK |

---

## Cross-service dependencies

### 1. What this remote calls

| Call | When |
|---|---|
| None to a tenders API | Screens read fixtures. Signed-in edits stay in SDK storage |
| Navigation to `auth.signInUrl` or `PUBLIC_APP1_URL` | Logout when `onLogout` was not passed. A full page load |
| Anchors to Dashboard and User management | The shell loads those as its own routes |

This repository does not run a Keycloak client and does not call the Keycloak Admin API. Inside the shell, token traffic is the SDK's, in the shell.

### 2. What depends on this remote

| Caller | Contract |
|---|---|
| Browsers | The standalone document, `/config/runtime.json`, `/assets/*`, `remoteEntry.js`, `GET /healthz` |
| web-shell | `remoteEntry.js` and `./App`, the share scope at this remote's SDK version, optional `userLabel` and `onLogout` |

### 3. What crosses a tab or a process

| Mechanism | What flows |
|---|---|
| SDK `storage('tenders')` | Theme and tender edits, per workspace, cleared on logout |
| SDK session storage via `useDraft` | In-progress text across a sign-in, step-up or reload redirect |
| The shell's `/otel` export | This remote's counters and render errors, when the shell has started telemetry |

### 4. Infrastructure

| System | Role |
|---|---|
| GHCR | The signed image |
| GitHub Packages | `@bcbp-solutions-fzc-llc/*` at build time (`NODE_AUTH_TOKEN`; the Dependabot secret `PACKAGES_READ_TOKEN`) |
| The shell's origin | Hosts this remote's module and exports telemetry. This image does not |

---

## Out of scope

| Concern | Where it lives |
|---|---|
| Sign-in, MFA, tokens, the workspace slug | web-shell and the SDK |
| Drafting screens C9–C11 | The drafting remote. This one links away |
| A tenders API and durable tender writes | Not in this repository. The fixture adapter is the stand-in |
| Loading other remotes | This remote does not |
| Cluster deploy, Helm | An operator rolls the image and the shell manifest |
| `platform-design-system` | `src/components/` stays until that package exists |

---

## Contributing

Setup, how to extend the remote, the test gate, and the pull request checklist are in [CONTRIBUTING.md](./CONTRIBUTING.md).

## Related documents

| Document | Description |
|---|---|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Layers, bootstrap, routing, storage, cache, metrics, the image, and the threat notes |
| [docs/README.md](./docs/README.md) | Diagrams, the pipeline, and the runbooks |
| [docs/adr/README.md](./docs/adr/README.md) | Constitution decisions: the SDK, state, catalogues, and waiting for an API |
| [docs/observability.md](./docs/observability.md) | The two counters, their labels, and the metrics CI gate |
| [docs/pipeline/README.md](./docs/pipeline/README.md) | Job order for CI and release |
| [docs/runbook-release.md](./docs/runbook-release.md), [runbook-image-scan.md](./docs/runbook-image-scan.md), [runbook-coverage-gate.md](./docs/runbook-coverage-gate.md) | A tag that does not publish, a red image job, a red coverage job |
| [test/browser/README.md](./test/browser/README.md), [test/smoke/README.md](./test/smoke/README.md) | The browser suite and the smoke suite |
| [VERSIONING.md](./VERSIONING.md) | SemVer rules, image tags, Cosign verify, how to cut a release |
| [CHANGELOG.md](./CHANGELOG.md) | What is true of the tree today. Nothing is tagged, so it is all under `[Unreleased]` |
| [SECURITY.md](./.github/SECURITY.md) | How to report a vulnerability |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Local setup, extension rules, tests, and the pull request checklist |
| [.github/pull_request_template.md](./.github/pull_request_template.md) | What a pull request needs, including `npm run test:ci` |

---

## License / ownership

BCBP Solutions FZC LLC — internal platform remote. Not for external distribution.
