# Architecture

`mfe-tender` is the Module Federation remote **`app3`**. The shell (`web-shell`, container `app1`) loads `remoteEntry.js` and renders `./App`. This process does not authenticate users and does not call a backend. Tender, intake, and tracking rows are fixtures in the bundle. Drafting screens C9–C11 are owned by a separate remote.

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
| `src/main.tsx` | Applies the stored theme, then mounts `<App />` on `#app`. Throws if `#app` is missing. Used when this repo is the page. The shell imports `./App` and does not run `main.tsx` |
| `src/App.tsx` | Contract props `userLabel?` and `onLogout?`. Picks embedded or standalone routing |
| `src/layouts/AppShellLayout.tsx` | Sidebar (list + intake), search, theme. Publishes `{ search }` on the outlet context |
| `src/layouts/TenderWorkspaceLayout.tsx` | Tender header and sub-nav for C4–C17; outlet context `{ tender }` |
| `src/pages/TenderListPage.tsx` | C1 filters and list |
| `src/pages/IntakeInboxPage.tsx` | C2 accept / reject with mandatory reject reason |
| `src/pages/tender/*` | C3–C8 and C12–C17 workspace screens |
| `src/mocks/tenders.ts` | Fixture data including ~70 KTI fields |
| `src/theme/themeMode.ts` | `bcbp.appTheme` and `bcbp.themeMode` in `localStorage` |
| `nginx/default.conf` | Port 8080, `/healthz`, no-cache federation files |

Shared singletons, declared in `module-federation.config.ts`: `react` `^19.3.0`, `react-dom` `^19.3.0`, `react-router-dom` `^7.18.4`. The shell must provide the same ranges. CSS is bundled with the expose (`bundleAllCSS: true`).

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

`onLogout` from the shell runs as-is. The default, used in standalone mode, is `window.location.assign` of `VITE_APP1_URL` with one trailing slash removed. The default value is `http://localhost:5001`.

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

`Dockerfile` (when present) builds with Node 22 and copies `dist` into `nginxinc/nginx-unprivileged`. `USER 101`. Listen 8080. Build args that affect the bundle: `VITE_APP1_URL` (default `http://localhost:5001`), plus `BUILD_VERSION` and `SOURCE_DATE_EPOCH` for labels and reproducibility.

## Failure domains

| Failure | What the user sees |
|---|---|
| Unknown `:tenderId` | “Tender not found.” in the workspace layout |
| Filters match nothing | Empty list message on C1 |
| `#app` missing in standalone bootstrap | `main.tsx` throws before render |
| Shell and remote React ranges diverge | Federation fails in the shell; this repo cannot detect that at build time |

## Invariants

- Expose path is `./App` and the container name is `app3`.
- Shared `requiredVersion` ranges match web-shell.
- `onLogout` is optional. The fallback URL is build-time only.
- `/healthz` returns `ok` on port 8080.
- Coverage gate is 95% on all four metrics, enforced by `.github/scripts/coverage-gate.mjs`.

## Testing

Vitest does not load `vite.config.ts`, so the federation plugin is not in the test runner. End-to-end tests render `<App />` inside `MemoryRouter` for the embedded branch and alone for `BrowserRouter`.

## Threat notes

| Item | Note |
|---|---|
| `VITE_APP1_URL` | Fixed at build. Logout is an open navigation to that origin. Do not take it from the query string |
| `localStorage` theme | Any script in the page origin can read it. It is not a credential |
| Mock data | Includes sample names and emails. They are not accounts |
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
