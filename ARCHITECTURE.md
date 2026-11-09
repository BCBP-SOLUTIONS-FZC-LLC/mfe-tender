# Architecture

`mfe-tender` is the Module Federation remote **`tenders`**. The shell (`web-shell`) loads `remoteEntry.js` and renders `./App`. This process does not authenticate users and does not call a backend. Tender, intake, and tracking rows are fixtures in the bundle. Drafting screens C9–C11 are owned by a separate remote.

Diagram sources live in [docs/architecture/mermaid/](docs/architecture/mermaid). The fences below match those files.

## Layers

```mermaid
flowchart TB
    host["web-shell app1\nloads remoteEntry.js"]
    app["src/App.tsx\nexpose ./App"]
    shell["AppShellLayout\nsearch, theme, logout"]
    pages["Tender list / Intake\nWorkspace C3–C17"]
    data["src/mocks/tenders.ts\nfixture data"]
    nginx["nginx :8080\n/healthz / remoteEntry.js"]

    host --> app
    app --> shell
    shell --> pages
    pages --> data
    nginx --> app
```

> Source: `docs/architecture/mermaid/layer-model.mmd`

| Module | Responsibility |
|---|---|
| `src/app/bootstrap/main.tsx` | Applies the stored theme, then mounts `<App />` on `#app`. Throws if `#app` is missing. Used when this repo is the page. The shell imports `./App` and does not run `main.tsx` |
| `src/App.tsx` | Federation expose. Re-exports `src/app/routes.tsx`, which owns `userLabel?`, `onLogout?`, and embedded or standalone routing |
| `src/app/layouts/AppShellLayout.tsx` | Sidebar (list + intake), search, theme. Publishes `{ search }` on the outlet context |
| `src/app/layouts/TenderWorkspaceLayout.tsx` | Tender header and sub-nav for C4–C17; outlet context `{ tender }` |
| `src/presentation/pages/TenderListPage.tsx` | C1 filters and list |
| `src/presentation/pages/IntakeInboxPage.tsx` | C2 accept / reject with mandatory reject reason |
| `src/presentation/pages/tender/*` | C3–C8 and C12–C17 workspace screens |
| `src/mocks/tenders.ts` | Fixture data including ~70 KTI fields |
| `src/theme/themeMode.ts` | `bcbp.appTheme` and `bcbp.themeMode` in `localStorage` |
| `src/infrastructure/storage/tender-edits.ts` | Workspace copies of list edits and tender patches. Hydrated from SDK storage; a signed-out `set` is a no-op. `src/data/tenderEdits.ts` re-exports it |
| `nginx/default.conf` | Port 8080, `/healthz`, no-cache federation files, `*.map` returns 404 |

Shared singletons come from `@bcbp-solutions-fzc-llc/webpack-preset` in `rsbuild.config.ts`: React and `@opentelemetry/api`. The shell must provide those. The remote does not share `react-router-dom`.

## Routing

```mermaid
flowchart TD
    start["App props\nuserLabel, onLogout"]
    embedded{"Already inside\na router?"}
    relative["Index: TenderListPage\nintake / :tenderId/*"]
    browser["BrowserRouter"]
    tenders["/t/:slug/tenders/* → same pages"]
    root["/ and * → /t/demo/tenders"]

    start --> embedded
    embedded -->|yes| relative
    embedded -->|no| browser
    browser --> tenders
    browser --> root
    root --> tenders
```

> Source: `docs/architecture/mermaid/routing.mmd`

`useInRouterContext()` is the branch. The shell owns `/t/:slug/tenders/*`, so the remote's routes are relative (`/`, `intake`, `:tenderId`, …). Opened alone, `BrowserRouter` redirects `/` and unknown paths to `/t/demo/tenders`.

Sidebar and workspace links are absolute under `/t/${slug}/tenders/...`, which matches both modes.

## Workspace navigation

```mermaid
flowchart LR
    list["C1 Tender list"]
    intake["C2 Intake inbox"]
    overview["C3 Overview"]
    workspace["Workspace sub-nav"]
    drafting["Drafting app C9–C11"]

    list --> overview
    intake --> list
    overview --> workspace
    workspace --> drafting
```

> Source: `docs/architecture/mermaid/tender-nav.mmd`

C3 is the home for a tender. Sub-nav reaches documents, KTI, risk, stages, deliverables, gaps, clarifications, decisions, submission, access, and activity. Opening Sections from Deliverables is documented as a Drafting hand-off.

## Logout and theme

`onLogout` from the shell runs as-is. The default, used in standalone mode, is `window.location.assign` of `auth.signInUrl` from `/config/runtime.json`, otherwise `PUBLIC_APP1_URL` with one trailing slash removed. The default value is `http://localhost:5001`.

Theme keys:

| Key | Values |
|---|---|
| `bcbp.appTheme` | `light`, `dark`, or a daisyUI theme id |
| `bcbp.themeMode` | `light` or `dark`, written only for Aura themes |

## Browser storage

| Key | Store | Contents |
|---|---|---|
| `bcbp.appTheme` | `localStorage` | Theme id |
| `bcbp.themeMode` | `localStorage` | `light` or `dark` |

No tokens are written. Search text stays in React state.

## Image

`Dockerfile` builds with Node 22 and copies `dist` into `nginxinc/nginx-unprivileged`. `USER 101`. Listen 8080. Build args that affect the bundle: `PUBLIC_APP1_URL` (empty means `http://localhost:5001`), plus `BUILD_VERSION`, `PLATFORM_ENVIRONMENT`, and `SOURCE_DATE_EPOCH` for labels and reproducibility.

## Failure domains

| Failure | What the user sees |
|---|---|
| Unknown `:tenderId` | “Tender not found.” in the workspace layout |
| Filters match nothing | Empty list message on C1 |
| `#app` missing in standalone bootstrap | `main.tsx` throws before render |
| Shell and remote React ranges diverge | Federation fails in the shell; this repo cannot detect that at build time |

## Invariants

- Expose path is `./App` and the container name is `tenders`.
- Shared `requiredVersion` ranges match web-shell.
- `onLogout` is optional. The fallback URL is build-time only.
- `/healthz` returns `ok` on port 8080.
- Coverage gate is 95% on all four metrics, enforced by `.github/scripts/coverage-gate.mjs`.
- UI text comes from the `tenders` message namespace: shell chrome in `src/infrastructure/configuration/locales/en.json`, each screen in `src/infrastructure/configuration/locales/en/<screen>.json` with keys prefixed `<screen>.`. `src/i18n.ts` re-exports the catalog. `src/tests/unit/catalog.test.ts` fails on a missing, unused, or misprefixed key. A dropdown's visible label is catalog text; its `value` stays the English code that is stored.
- Free-text form fields use `useDraft` (`src/hooks/useDraft.ts`), which saves to session storage only before an SDK sign-in, step-up, or reload redirect and restores once.
- List edits and tender patches (`src/infrastructure/storage/tender-edits.ts`) are written to SDK storage for the signed-in workspace (`tender.lists`, `tender.patches`). A fixture seeds a list only when nothing is stored. Standalone is anonymous, so those writes do not persist and the shell shows a sign-in banner.
- Production JavaScript is built with `hidden-source-map`. nginx returns 404 for `*.map`, so the maps are in the image and are not fetched by the browser.
- Cross-app links (Dashboard, User management) are plain anchors through `useHref`, so the shell handles them with a full page load. This remote's router only knows `/tenders`.
- Telemetry metrics are Tier 3 only (`tender_management_tenders_*`), defined in `src/infrastructure/telemetry/metrics.ts` and re-exported from `src/metrics.ts`. The shell's manifest lists `tenders` with `ownerDomain: tender_management`. See [docs/observability.md](docs/observability.md).

## Testing

Vitest does not load `rsbuild.config.ts`, so the federation plugin is not in the test runner. End-to-end tests render `<App />` inside `MemoryRouter` for the embedded branch and alone for `BrowserRouter`.

## Threat notes

| Item | Note |
|---|---|
| `PUBLIC_APP1_URL` | Fixed at build. Logout is an open navigation to that origin. Do not take it from the query string |
| `localStorage` theme | Any script in the page origin can read it. It is not a credential |
| Mock data | Includes sample names and emails. They are not accounts |
| Source maps | Present in `dist` and the image. Not served (`*.map` is 404) because remote scripts use `Access-Control-Allow-Origin *` |
| Restricted tenders | Restriction UI is irreversible in product terms; fixtures may already be restricted |

## Decisions

| Decision | Why |
|---|---|
| Custom chrome inside the remote | The shell passes only `userLabel` and `onLogout`. Tender navigation lives here |
| Relative routes when embedded | The shell already mounted `/t/:slug/tenders/*` |
| C3 owns sub-nav | Matches the product workspace; Drafting stays out of this remote |
| Coverage script instead of a Vitest threshold | Same gate the shell and dashboard use, overridable with `COVERAGE_THRESHOLD` |

## Documentation

[docs/README.md](docs/README.md) indexes the pipeline map and the runbooks.
