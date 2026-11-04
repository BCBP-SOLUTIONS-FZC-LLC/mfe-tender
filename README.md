# mfe-tender

Tender discovery, intake, information, lifecycle and tracking remote for the BCBP shell. Module Federation name **`app3`**. The shell (`web-shell`, container `app1`) loads `remoteEntry.js` and mounts `./App`. This repo does not sign users in. Drafting screens C9–C11 belong to a separate Drafting remote.

`package.json` is private. Consume the GHCR image or the release tarball. Do not `npm install` this package. Versioning rules are in [VERSIONING.md](VERSIONING.md).

## Mental model

| Piece | Role |
|---|---|
| `src/App.tsx` | Exposed module. Relative routes when a router already exists, otherwise its own `BrowserRouter` |
| `src/layouts/AppShellLayout.tsx` | Sidebar (list + intake), search, theme, logout |
| `src/layouts/TenderWorkspaceLayout.tsx` | C3 header and sub-navigation for C4–C17 |
| `src/pages/` | C1 list, C2 intake, and workspace screens C3–C8 / C12–C17 |
| `src/mocks/tenders.ts` | Fixture tenders, intake, KTI fields, risks, stages, tracking data |
| `src/theme/` | Aura light/dark and daisyUI themes in `localStorage` |
| `nginx/default.conf` | Static host for the production image |

Props the shell may pass:

| Prop | Meaning |
|---|---|
| `userLabel` | Display name or email. Default `Tender Admin` |
| `onLogout` | Called from the header. When omitted, the browser goes to `VITE_APP1_URL` |

## Routes

Mounted under `/t/:slug/tenders/*`:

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
| Inside the shell | Relative routes under the shell's `/t/:slug/tenders/*` |
| Alone (`npm run dev`) | `/` and unknown paths redirect to `/t/demo/tenders` |

Dev server: `http://localhost:5003` (`strictPort`). The image listens on **8080**.

## Federation

`module-federation.config.ts`:

- name `app3`, file `remoteEntry.js`, expose `./App` from `src/App.tsx`
- `bundleAllCSS: true`
- shared singletons: `react` `^19.3.0`, `react-dom` `^19.3.0`, `react-router-dom` `^7.18.4`

Those ranges must stay aligned with web-shell.

## nginx

| Path | Behaviour |
|---|---|
| `GET /healthz` | `200` and body `ok` |
| `GET /` | SPA document (`id="app"`) |
| `GET /remoteEntry.js`, `GET /mf-manifest.json` | `Cache-Control: no-cache` |
| `/assets/*` | immutable, 1 year |
| anything else | `try_files` back to `index.html` |

## Repository layout

```
src/App.tsx                      exposed remote
src/main.tsx                     standalone bootstrap (#app)
src/layouts/                     shell chrome and tender workspace
src/pages/                       C1–C8 and C12–C17 screens
src/mocks/tenders.ts             fixtures
src/theme/                       localStorage theme
module-federation.config.ts
nginx/default.conf
.githooks/                       pre-commit
test/                            Vitest unit and e2e
docs/                            pipeline map and runbooks
```

## Local setup

Node **22**. From this directory:

```bash
npm ci
npm run hooks:install
npm run dev
```

Open `http://localhost:5003`. You land on `/t/demo/tenders`. Logout without an `onLogout` prop navigates to `http://localhost:5001` unless you set `VITE_APP1_URL`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite on port 5003 |
| `npm run build` | `tsc` and production bundle |
| `npm test` | Vitest once |
| `npm run test:coverage` | Vitest with the v8 report |
| `npm run test:ci` | Coverage plus the 95% gate (`.github/scripts/coverage-gate.mjs`) |
| `npm run hooks:install` | Copy `.githooks/pre-commit` into `.git/hooks` |
| `npm run preview` | Preview the production build on port 5003 |

## Tests

Vitest 5, happy-dom, Testing Library. `vitest.config.ts` does **not** load the federation plugin. Layers:

| Directory | What it exercises |
|---|---|
| `test/unit` | Theme storage, presentational helpers, `main.tsx` |
| `test/e2e` | List, intake, workspace navigation, standalone redirect |

The gate requires **95%** statements, branches, functions, and lines on `src/**/*.{ts,tsx}`. Thresholds are not in the Vitest config. `COVERAGE_THRESHOLD` overrides the gate locally.

## Environment

| Variable | When | Default |
|---|---|---|
| `VITE_APP1_URL` | Build time. Logout target when `onLogout` is omitted | `http://localhost:5001` |

## Image

```bash
docker build -t mfe-tender:dev .
docker run --rm -p 18083:8080 mfe-tender:dev
```

Published name (when CI is wired): `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`. A Git tag `v0.1.0` becomes the image tag `0.1.0` (no `v`). See [VERSIONING.md](VERSIONING.md).

## Out of scope

Sign-in, token storage, Drafting (C9–C11), and loading other remotes belong elsewhere. This repo does not deploy a cluster and has no Helm chart.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md).

## Related docs

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [CHANGELOG.md](CHANGELOG.md)
- [docs/README.md](docs/README.md)
