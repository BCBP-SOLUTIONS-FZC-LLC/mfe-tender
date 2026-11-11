# Architecture

This document describes the internal structure, dependency direction, browser flows, data, caching, observability, security and deployment of `mfe-tender`.

`mfe-tender` is a **private Rsbuild application** (`github.com/BCBP-SOLUTIONS-FZC-LLC/mfe-tender`, Node.js 26 in CI, React 19.3) built on the platform SDK (`@bcbp-solutions-fzc-llc/frontend-sdk` `1.0.0-alpha.6`). The npm package name is `mfe-tender` and `"private": true`. Nothing installs it. What ships is a static bundle: a Module Federation remote (`tenders`, container `__platform_mfe_tenders`, expose `./App`) and a standalone page for opening the same screens without the shell. The production process is nginx on port **8080**, uid **101**. There is no API server, database, or message bus in this repository. Tender rows are fixtures until a tenders API exists.

Nothing is tagged yet. `package.json` `version` is `0.0.0`. Image tags, the SemVer contract, and how to cut a release are in [VERSIONING.md](./VERSIONING.md). The contract, rules, flows and open items are in detail in the [LLD](docs/lld/mfe-tender-lld.md); the decisions are in the [ADRs](docs/adr/README.md).

| This remote owns | Lives elsewhere |
|---|---|
| Tender screens C1–C8 and C12–C17, and the workspace chrome around them | Sign-in, MFA, tokens, the workspace slug (web-shell and the SDK's `/auth`) |
| Domain rules and the `TenderRepository` port | A tenders API. The fixture adapter is the implementation until one exists |
| Tier 3 metrics `tender_management_tenders_*` | Tier 1 browser metrics and the `/otel` export (the SDK, started by the shell) |
| `GET /healthz`, `remoteEntry.js`, and the standalone document | Cluster rollout, and the shell's `/remotes/manifest.json`. A tag publishes an image. It does not deploy |
| Optional `userLabel` and `onLogout` on `./App` | The shell value (`useCurrentUser`, `useSignOut`). Logout without `onLogout` goes to `auth.signInUrl` from `/config/runtime.json`, else the page root |

Drafting screens C9–C11 are another remote. This one links away; it does not render them.

Only `BUILD_VERSION` is compiled into the standalone bundle (build once, deploy everywhere). Everything the page needs from an environment, including its `environment` and `auth.signInUrl`, is `/config/runtime.json`. Inside the shell, the shell has already loaded that file and this remote does not.

---

## Layer model

`src/` follows the Frontend Architecture Constitution's structure. Presentation → application → domain; infrastructure implements the domain's contracts; `app/` is the composition root. `npm run arch-lint` checks every import. Dashed arrows are type-only.

> Source: [`docs/architecture/mermaid/layer-model.mmd`](docs/architecture/mermaid/layer-model.mmd)

```mermaid
graph TD
    subgraph app["app/ — composition root"]
        main["bootstrap/main.tsx\nstandalone entry"]
        stand["bootstrap/standalone.ts\nidentity and runtime config"]
        remoteEntry["bootstrap/remote.ts\nempty; the shell never loads it"]
        routes["routes/index.tsx\nmounts TenderServicesProvider"]
        layouts["layouts/\nchrome and workspace"]
        comp["composition.ts\nrepository and telemetry adapters"]
    end

    subgraph presentation["presentation/"]
        pages["pages/\nC1–C8 and C12–C17"]
        features["features/tender/\nservices context, data and access hooks"]
        components["components/\nUI until platform-design-system"]
    end

    subgraph application["application/"]
        usecases["commands/, queries/, use-cases/"]
    end

    subgraph domain["domain/"]
        dom["model, rules, events,\nTenderRepository, TenderTelemetry"]
    end

    subgraph infrastructure["infrastructure/"]
        infra["fixture adapter and samples,\nstorage, catalog, metrics"]
    end

    subgraph shared["shared/"]
        sh["constants/, utilities/,\nhooks/, ui/theme/"]
    end

    subgraph sdk["frontend-sdk, shared from the shell"]
        sdkmods["/react /auth /config /i18n\n/storage /logging /metrics /problem"]
    end

    expose["src/App.tsx\nexpose ./App"]

    expose --> routes
    main --> stand
    main --> expose
    main --> sdkmods
    stand --> sdkmods
    routes --> layouts
    routes --> pages
    routes --> comp
    layouts --> pages
    pages --> features
    pages --> usecases
    pages --> components
    pages --> sh
    pages --> sdkmods
    features --> usecases
    features -. types .-> dom
    comp --> infra
    usecases --> dom
    infra -. types .-> dom
    infra --> sh
    infra --> sdkmods
    components --> sdkmods
```

**Direction:** domain and application stay free of React and the browser. Application reaches infrastructure only through the `TenderRepository` port it is passed. Infrastructure never imports presentation, application or `app/`, and has no React.

Presentation never imports `app/providers/composition.ts` or `infrastructure/`. `app/routes/index.tsx` mounts `TenderServicesProvider` (`presentation/features/tender/services.tsx`) with the composition root's adapters. Pages and hooks read them with `useTenderRepository()` and `useTenderTelemetry()`, and pass the repository to the use cases. `useTenderPatches()` subscribes to saved edits through the port (`useSyncExternalStore`). ESLint and `.dependency-cruiser.cjs` both refuse a page that imports `app/providers/composition.ts`. ESLint also stops pages using `fetch`, storage or navigation themselves.

The SDK is imported through public subpaths only. `@bcbp-solutions-fzc-llc/eslint-plugin` fails a root or deep import, and `npm run lint` runs in `validate-quality`.

Every file under `src/` except `App.tsx` (the federation expose), `index.css` and `env.d.ts` is in one of the constitution's folders. `presentation/components/` holds the UI until `platform-design-system` exists (ADR 0003). `shared/` holds no tender rules: `constants/` (`APP_ID`), `utilities/` (calendar dates), `hooks/` (`useDraft`, `useActorName`) and `ui/theme/`. See ADR 0005.

---

## Module dependency graph

Arrows are TypeScript imports under `src/`. Dashed arrows are type-only.

> Source: [`docs/architecture/mermaid/package-dependencies.mmd`](docs/architecture/mermaid/package-dependencies.mmd)

```mermaid
graph LR
    expose(["src/App.tsx"])
    routes(["app/routes/index.tsx"])
    layouts(["app/layouts"])
    comp(["app/providers/composition.ts"])
    stand(["app/bootstrap/standalone.ts"])
    pages(["presentation/pages"])
    features(["presentation/features"])
    ui(["presentation/components"])
    shared(["shared/hooks, shared/ui"])
    kernel(["shared/constants, shared/utilities"])
    appn(["application/"])
    domain(["domain/"])
    infra(["infrastructure/"])
    sdk(["frontend-sdk subpaths"])

    expose --> routes
    routes --> layouts
    routes --> pages
    routes --> features
    routes --> comp
    routes --> sdk
    layouts --> features
    layouts --> ui
    layouts --> shared
    layouts --> sdk
    pages --> appn
    pages --> features
    pages --> ui
    pages --> shared
    pages --> sdk
    features --> appn
    features -. types .-> domain
    features --> sdk
    ui --> shared
    ui --> sdk
    shared --> kernel
    comp --> infra
    comp -. types .-> domain
    appn --> domain
    infra --> domain
    infra --> kernel
    infra --> sdk
    stand --> sdk
```

`src/App.tsx` only re-exports `app/routes/index.tsx`. The shell loads that file as `./App`. `bootstrap/remote.ts` is an empty module so Rsbuild has an entry; the shell never imports it.

| Module | May import |
|---|---|
| `domain/` (`entities`, `value-objects`, `repositories`, `events`, `rules`) | Nothing in this remote. SDK types only, never the SDK runtime |
| `application/` (`commands`, `queries`, `use-cases`) | `domain/`, SDK types, and `/problem` (a use case may test `instanceof`). No React, no browser |
| `infrastructure/` | `domain/`, `shared/constants` and `shared/utilities`, the SDK runtime. No React. Never presentation, application or `app/` |
| `shared/constants`, `shared/utilities` | Nothing else in this remote |
| `shared/hooks`, `shared/ui` | `shared/constants` and `shared/utilities`, React, react-router, SDK `/react` and `/storage`, daisyUI |
| `presentation/components` | `shared/`, `domain/` as types, React, SDK `/i18n`, `/problem`, `/react` |
| `presentation/features` | Application, `shared/constants`, `domain/` as types, React, react-router, SDK `/logging`, `/problem`, `/react` |
| `presentation/pages` | Application, components, features, `shared/`, `domain/` and `layouts/` as types, React, react-router, SDK `/react` and `/i18n`. Never `infrastructure/` or `app/providers/composition.ts` |
| `app/layouts` | Components, features, `shared/`, plus the SDK subpaths for config, i18n and React |
| `app/routes/index.tsx` | Layouts, pages, features (the provider), the composition root, and the catalog for its side effect |
| `app/providers/composition.ts` | The fixture and metrics adapters, and the ports as types. This is the only production module that wires an adapter |
| `app/bootstrap/standalone.ts` | SDK `/core`, `/config`, `/logging`, and `APP_ID` from `shared/constants/app.ts` |
| `app/bootstrap/main.tsx` | React, the fonts, the SDK boundary, `App`, the catalog, standalone start-up, the theme |
| `rsbuild.config.ts` | The platform plugin. `src/` does not import it |
| Tests | Production modules. Tests live in `test/`, outside `src/` and the architecture graph |

These rules are enforced twice. `eslint.config.js` gives editor feedback and covers browser globals (`test/unit/architecture/layer-rules.test.ts`). `.dependency-cruiser.cjs` declares every component, and `npm run arch-lint` fails an undeclared dependency, a file in no component, a cycle or an unresolvable import, plus mfe-dashboard's named rules: SDK storage, metrics or config in presentation, telemetry or server-state libraries anywhere, and `src/` importing `test/` (`test/unit/architecture/arch-lint.test.ts`).

---

## Bootstrap

The shell and the standalone page start this remote differently.

**Inside web-shell.** The shell's manifest names `tenders`. The SDK's `loadRemote` reads `remoteEntry.js`, which defines `var __platform_mfe_tenders`, and renders the expose `./App`. React, `@opentelemetry/api` and the SDK come from the shell as strict singletons. This remote does not call `initializeCore`. The preset shares them; Rsbuild's own Module Federation option stays unset.

**Standalone** (`src/app/bootstrap/main.tsx`), when this repository is the page. There is no shell, so this file sets the page identity itself and still renders if the config is missing.

> Source: [`docs/architecture/mermaid/bootstrap-flow.mmd`](docs/architecture/mermaid/bootstrap-flow.mmd)

```mermaid
sequenceDiagram
    participant Browser
    participant Main as main.tsx
    participant Stand as startStandalone
    participant SDK
    participant App as App
    Browser->>Main: GET / (standalone document)
    Main->>Main: show the stored theme, or light
    Main->>Stand: startStandalone (never rejects)
    Stand->>SDK: loadRuntimeConfig, 5s
    Stand->>SDK: initializeCore (portal / mfe-tender, the file's environment, else local in dev / prod in a build)
    Stand->>SDK: setRuntimeConfig
    alt config missing or invalid
        Stand->>SDK: warn (the SDK logger writes it to the console); logout returns to the page root
    end
    Stand->>App: MFEErrorBoundary + App
    Note over Browser,App: Inside web-shell this file never runs. The shell loads remoteEntry.js and renders ./App.
```

Standalone identity is `serviceName: mfe-tender`, `domain: portal`, `environment` from `/config/runtime.json` when the file names one (SDK `1.0.0-alpha.6`), else `local` on the dev server and `prod` in a build. The file is loaded before the identity is set, because the SDK refuses a config whose environment differs from the identity. That identity is not the metric owner. Metrics register only when the shell's manifest lists `tenders` with `ownerDomain: tender_management` ([docs/observability.md](docs/observability.md)).

---

## Routing

`useInRouterContext()` is the branch, but `react-router-dom` is not shared, so under web-shell's router the remote's own copy reports no router. Inside web-shell (PR #67, merged as `9b62254` and unreleased, mounts `/t/:slug/tenders/*`) and standalone alike, the remote mounts its own `BrowserRouter`; its basename is the SDK workspace prefix and slug (`workspaceBasename`, e.g. `/t/acme`) when the URL is under a workspace, and it sends `/` and unknown paths to `/tenders`. Relative routes (`index`, `intake`, `:tenderId/*`) under the host's router apply only to a host that shares this remote's `react-router-dom`: none today. The two routers share the URL but not navigation ([LLD §15 item 13](docs/lld/mfe-tender-lld.md#15-open-items)).

> Source: [`docs/architecture/mermaid/routing.mmd`](docs/architecture/mermaid/routing.mmd)

```mermaid
flowchart TD
    start["App props\nuserLabel?, onLogout?"]
    embedded{"Already inside\na router?"}
    relative["Relative routes\nindex, intake, :tenderId/*"]
    browser["BrowserRouter\nbasename from the workspace slug"]
    tenders["/tenders/* → the same pages"]
    root["/ and unknown paths → /tenders"]

    start --> embedded
    embedded -->|"yes: a host sharing react-router-dom (none today)"| relative
    embedded -->|"no: web-shell and standalone"| browser
    browser --> tenders
    browser --> root
```

The remote does not share `react-router-dom` with the shell, so it keeps its own router under the workspace prefix. Sidebar and workspace links are built with the SDK's route helpers, not by splitting `/t/`.

Cross-app links (Dashboard, User management) are plain anchors, so the shell handles them with a full page load. This router only knows `/tenders`.

---

## Workspace navigation

C3 is home for one tender. The sub-nav reaches documents, key information, risk, stages, deliverables, gaps, clarifications, decisions, submission, access and activity. Opening Sections from Deliverables leaves this remote for Drafting.

> Source: [`docs/architecture/mermaid/tender-nav.mmd`](docs/architecture/mermaid/tender-nav.mmd)

```mermaid
flowchart LR
    list["C1 Tender list"]
    intake["C2 Intake inbox"]
    overview["C3 Overview"]
    workspace["Workspace sub-nav\nC4–C8, C12–C17"]
    drafting["Drafting C9–C11\nanother remote"]

    list --> overview
    intake --> list
    overview --> workspace
    workspace --> drafting
```

Commands on those screens go through `application/use-cases/tender.ts` and the repository. A business rule that refuses an action is a `failure` outcome on the actions counter, not a thrown error the page invents.

---

## Browser storage

Tokens are never written here. The SDK holds them in memory when the shell has signed someone in.

| Key | Store | Written by | Purpose |
|---|---|---|---|
| `appTheme`, `themeMode` | SDK `storage('tenders')` | `src/shared/ui/theme/themeMode.ts` | Theme id, and `light` or `dark` for Aura themes. Writes are ignored until someone is signed in, so standalone resets on reload |
| `tender.lists`, `tender.patches` | SDK `storage('tenders')` | `infrastructure/storage/tender-edits.ts` | Intake decisions, workspace lists, workflow, owner, outcome, withdrawal, restriction. A fixture seeds a list only when nothing is stored |
| Draft fields | SDK session storage, via `useDraft` | `src/shared/hooks/useDraft.ts` | Free text kept across an SDK sign-in, step-up or reload redirect, then restored once |
| Search text | React state | `AppShellLayout` | Not stored |

Pages reach the workspace store only through `TenderRepository` (`readRows`, `saveRows`, `savePatch`, `readPatches`, `subscribePatches`). They do not import `infrastructure/`.

---

## Data model

There is no database. The domain names tender operations; the fixture adapter is the only implementation.

> Source: [`docs/architecture/mermaid/data-model.mmd`](docs/architecture/mermaid/data-model.mmd)

```mermaid
classDiagram
    class TenderRepository {
        listTenders()
        getTender(id)
        listIntake()
        savePatch(id, patch)
        readPatches()
        subscribePatches(listener)
        saveRows(key, rows)
    }
    class TenderTelemetry {
        recordAction(action, outcome)
        recordStepUpRequired(action)
        loadStarted(resource)
    }
    class TenderDetail {
        id, title, lifecycle
        documents, kti, risks
    }
    class TenderPatch {
        fields the screens may change
    }
    class FixtureAdapter {
        reads api/tender-fixtures.ts
        writes SDK storage
    }
    class MetricsAdapter {
        SDK getServiceMeter
    }
    TenderRepository <|.. FixtureAdapter
    TenderTelemetry <|.. MetricsAdapter
    FixtureAdapter --> TenderDetail
    TenderRepository --> TenderPatch
```

| Contract | Shape | Owner |
|---|---|---|
| `TenderRepository` | List, detail, intake, patches (read, save, subscribe) and row collections | `domain/repositories/tender-repository.ts` |
| `TenderTelemetry` and the action vocabulary | Tender actions as domain events | `domain/events/tender-events.ts`. `infrastructure/telemetry/metrics.ts` implements it as counters |
| `TenderDetail` and the row types | The screen model | `domain/entities/tender.ts` |
| Rules | `plan*`: what an action may do (`{ ok, … }` or `{ ok: false, failure }`), and its metric outcome. "Today" and "now" are inputs | `domain/rules/tender-rules.ts` ([LLD §6.3](docs/lld/mfe-tender-lld.md#63-rules-domainrulestender-rulests)) |
| Fixture adapter | `infrastructure/api/tender-fixtures.ts` plus SDK storage for edits | `infrastructure/api/fixture-tender-repository.ts`, wired only in `app/providers/composition.ts` |
| Runtime config | `/config/runtime.json`, validated by the SDK. The image ships no `environment` | Each deployment. Standalone reads it; the shell already has |
| Remote entry | `remote-manifest-entry.json`: `tenders.entry`, `version`, `integrity` | This build. The shell's manifest copies it and makes `entry` absolute |
| Catalogue | `en.json` and `en/<screen>.json`, keys prefixed by screen | `infrastructure/configuration`. `APP_ID` is `shared/constants/app.ts` |

---

## Cache strategy

Nothing this remote caches is a source of truth. A reload without a signed-in workspace drops edits. Tokens are not cached.

> Source: [`docs/architecture/mermaid/cache-strategy.mmd`](docs/architecture/mermaid/cache-strategy.mmd)

```mermaid
flowchart TD
    subgraph http["HTTP caching (nginx/default.conf)"]
        h1["/assets/* and hashed chunks beside remoteEntry.js\npublic, max-age=31536000, immutable"]
        h2["/, SPA routes, /config/runtime.json, /remoteEntry.js\nCache-Control: no-cache"]
        h3["*.map → 404. The image also deletes maps before they are copied"]
    end
    subgraph browser["In the browser"]
        b1["Theme and tender edits: SDK storage(tenders)\nignored until someone is signed in"]
        b2["Form drafts: SDK session storage via useDraft\nrestored once after sign-in, step-up or reload"]
        b3["Search text: React state only"]
        b4["Catalogue: bundled JSON, registered before the first screen"]
        b5["Tokens: none. This remote does not hold a session"]
    end
```

| What | Where | Lifetime | Invalidated by |
|---|---|---|---|
| Hashed JS, CSS, fonts, images | Browser and CDN | One year, `immutable` | A new build (new file names) |
| `index.html`, SPA routes, `runtime.json`, `remoteEntry.js` | Browser and CDN | Revalidated every request | Each deployment |
| Theme and tender edits | SDK storage, per workspace | Until logout or workspace switch | Sign-out. Standalone never writes them |
| Drafts | SDK session storage | Until restored once | The redirect they were saved for |
| Catalogue | The JS bundle | The build | A new build |

`remoteEntry.js` and its chunks also send `Access-Control-Allow-Origin: *`, because the shell loads them cross-origin with `crossorigin="anonymous"`.

---

## Observability

The shell starts telemetry for the page. This remote adds four Tier 3 metrics: screen loads (the availability and latency SLIs) and workflow usage. Names, labels, the SLOs, the rules and the dashboard (`monitoring/`): [docs/observability.md](docs/observability.md).

> Source: [`docs/architecture/mermaid/observability-stack.mmd`](docs/architecture/mermaid/observability-stack.mmd)

```mermaid
graph LR
    subgraph remote["tenders, when the shell has loaded it"]
        meters["getServiceMeter\ntender_management_tenders_loads_total\ntender_management_tenders_load_duration_seconds\ntender_management_tenders_actions_total\ntender_management_tenders_step_up_required_total"]
        bounds["MFEErrorBoundary mfe=tenders"]
    end
    subgraph alone["standalone page"]
        ident["initializeCore\nservice mfe-tender, domain portal"]
        warn["runtime config unavailable\nSDK logger warn, on the console while logging is off"]
    end
    shell["web-shell starts tracing, logging and metrics\nand exports to /otel"]
    meters --> shell
    bounds --> shell
    ident --> warn
```

| Signal | Emitted by | Notes |
|---|---|---|
| Metric identity | The shell's manifest | `ownerDomain` `tender_management`, service `tenders`. `getServiceMeter` refuses any other owner. The file this build writes (`remote-manifest-entry.json`) records `tender_management` too; the shell's manifest is what the SDK reads |
| Metrics | `infrastructure/telemetry/metrics.ts` | `loads_total{resource,outcome}` and `load_duration_seconds{resource,outcome}` (every read through `useFixture`), `actions_total{action,outcome}` and `step_up_required_total{action}`. Pages record through `useTenderTelemetry()` |
| Render errors | `MFEErrorBoundary` with `mfe="tenders"` | Standalone wraps `App`. Inside the shell, the shell's `RemoteBoundary` wraps the expose; layouts also wrap the page outlet |
| Standalone config failure | `startStandalone` | A warning. The page still renders. Logout returns to the page root |
| Export | The shell | This remote does not call `initializeTracing` or point at `/otel` |

The constitution's `TelemetryProvider` is the shell's bootstrap: tracing, `PlatformProvider` and the global error handlers are shell-only in the SDK. [ADR 0006](docs/adr/0006-observability-telemetry-provider.md) maps each observability requirement to where it is met.

`npm run metrics-check` creates the counters against the SDK and checks the inventory. `validate-metrics.yml` runs gincommon's `metricslint check -strict`.

---

## Content Security Policy

Two different pages enforce a policy.

| Where | Policy |
|---|---|
| Inside web-shell | The shell's CSP and Trusted Types. This remote ships no inline script, so it can run there. Fonts on that page are the shell's |
| Standalone image | `nginx/document-headers.conf` on `/` and the SPA fallback: `default-src 'self'`; script, style, font and connect `'self'`; `img-src 'self' data:`; `frame-ancestors 'none'`; `X-Frame-Options: DENY`; `X-Robots-Tag: noindex`. No Trusted Types policy. The image sends this itself; it is not waiting on CloudFront |
| `remoteEntry.js` and hashed chunks | Security headers (`nosniff`, referrer policy) and CORS. Not the document CSP |

`rsbuild.config.ts` sets `inlineScripts` and `inlineStyles` to false. Fonts for the standalone page come from `@fontsource-variable/geist` and `@fontsource-variable/inter`, the same packages as the shell, bundled under `/assets/`.

`test/browser` serves the production build with the document policy from `nginx/document-headers.conf`, so a real engine runs under that policy. `test/smoke` checks the image itself: gzip, `/healthz`, and that `*.map` was deleted before the image was packed.

---

## Concurrency

| Race | Guard |
|---|---|
| `/config/runtime.json` is slow or missing on the standalone page | `loadRuntimeConfig` times out at 5 seconds. `startStandalone` never rejects, so `App` still mounts |
| React StrictMode runs effects twice | Stores seed from SDK storage only when nothing is stored. A seed must not write |
| Sign-in, step-up or a reload redirect drops in-progress text | `useDraft` writes session storage before the redirect and restores once |
| Another tab signs out, switches workspace or saves edits | The SDK clears or writes `storage('tenders')`. `tender-edits.ts` keeps an in-memory copy for `useSyncExternalStore` and reads storage again whenever this tab becomes visible (`visibilitychange`) |
| A file is still being hashed when the Documents page goes away | The result is dropped: nothing is saved or counted |

---

## Failure domains

| Step | Dependency | Posture | On failure |
|---|---|---|---|
| Shell loads the remote | `remoteEntry.js` and its integrity | stop that boundary | The shell's `RemoteBoundary` shows its error. The rest of the shell keeps running |
| Standalone runtime config | `/config/runtime.json` | degrade | The page renders as `prod` (a build) or `local` (dev). Logout returns to the page root |
| Unknown `:tenderId` | Fixture adapter | stop that workspace | "Tender not found." The list is still reachable |
| Filters match nothing | The list query | empty | The empty-list message. Not an error |
| A rule refuses an action | `domain/rules/tender-rules.ts` | refuse | The page shows the catalogue message. The counter records `failure` |
| Step-up required (bid decision; access restrict, grant, expiry, revoke) | SDK `useStepUp` | hold | `step_up_required_total`. The action is not applied; re-authentication starts |
| A chosen file cannot be read | Web Crypto / `File` | refuse | "<name> could not be read." Nothing recorded |
| A dotfile, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` or a missing static file is requested | nginx | 404 | Never `index.html`, so a misrouted request does not get HTML |
| Render throws | A page | stop that tree | `MFEErrorBoundary` (`mfe="tenders"`) shows the SDK fallback. The sidebar stays |
| `#app` missing | `index.html` | stop | `main.tsx` throws before render. The shell does not use this file |
| `GET /healthz` | nginx only | liveness | `200` and `ok`. The shell, the fixtures and the SDK are not checked |

---

## Key invariants

| Invariant | Where it holds |
|---|---|
| Expose `./App`, container `__platform_mfe_tenders`, remote name `tenders` | `rsbuild.config.ts`. Smoke fails an entry that does not start with `var __platform_mfe_tenders;` |
| `remote-manifest-entry.json` integrity matches the served `remoteEntry.js` | `config/remote-manifest-entry.mjs`. Smoke hashes the served file |
| No tokens in this repository | SDK `/auth` when the shell is present. Lint rejects raw storage, cookies and JWT parsing |
| Edits persist only for a signed-in workspace | `storage('tenders')` ignores anonymous writes. The signed-out banner says so |
| A fixture seeds a list only when storage is empty | `tender-edits.ts`. Tests fail a seed that writes |
| Catalogue keys are prefixed and used | `test/unit/i18n/catalog.test.ts` |
| A stored value is a code; what is shown is catalogue text | Each page maps codes through literal `t('…')` calls; an unknown code shows as stored (`test/unit/tender/code-labels.test.tsx`) |
| Audit fields are the signed-in user | `useActorName()`: bid decider, grantor, restrictor, a decision's `recordedBy` |
| Calendar dates are local days | `todayCalendarDate()` for "today"; formatting through the SDK's `formatDate`; never `new Date('YYYY-MM-DD')` or `toISOString()` |
| `/healthz` does not depend on the shell or the fixtures | `nginx/default.conf` returns a constant |
| SPA routes serve `index.html`; scripts are root-absolute | `output.assetPrefix: '/'` on the standalone build. A nested reload must not request `/tenders/assets/…` |
| Only an app route gets `index.html` (the platform's `spa-rewrite.js` rule, as mfe-dashboard) | `nginx/default.conf`: dotfiles, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` and a missing static file (by extension) are 404, so a misrouted API or asset request never gets HTML. `remoteEntry.js`, hashed chunks and `/assets/` send `Cross-Origin-Resource-Policy: cross-origin` |
| Hashed assets are immutable; the document, config and `remoteEntry.js` revalidate | `nginx/default.conf` |
| Source maps are not in the image and are not served | The Dockerfile deletes `*.map`. nginx returns 404 for them. A release keeps them as the artifact `sourcemaps-<tag>` |
| The document is not framed and is not indexed | `nginx/document-headers.conf` |
| The coverage floor is 95% on statements, branches, functions and lines | `.github/scripts/coverage-gate.mjs` |
| Image base tags are digest-pinned | `validate-quality.yml` rejects a `FROM` line without `@sha256` |

---

## Deployment

### Image

| Piece | Where | Role |
|---|---|---|
| Builder | `node:26-bookworm`, digest-pinned | `npm ci` with the BuildKit secret `npm_token`, `npm run build`, delete `*.map` |
| Runtime | `nginxinc/nginx-unprivileged:1.31-alpine`, digest-pinned, then `apk upgrade --no-cache` (the pinned base lags Alpine fixes) | Serves `/usr/share/nginx/html` as uid 101; the files are root-owned, so nginx cannot rewrite them. `USER 101` because a named user fails Hadolint DL3066 |
| Listen | 8080 | `GET /healthz` returns `ok` |
| Document | `GET /` and app routes (no static-asset extension in the last segment) | `index.html`, `id="app"`, `Cache-Control: no-cache`, the document CSP |
| Remote | `GET /remoteEntry.js` | `no-cache`, CORS `*`, CORP `cross-origin`, gzip. Hashed chunks next to it and `/assets/` are immutable, with CORS and CORP |
| Runtime file | `GET /config/runtime.json` | `no-cache`, 404 when the file is absent (never `index.html`) |
| SPA rule | Dotfiles, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes`, a missing static file | 404 (platform-reactcommon `spa-rewrite.js`, as mfe-dashboard) |

Build args: `BUILD_VERSION`, `SOURCE_DATE_EPOCH`. Nothing environment-specific: one image serves every environment. The image ships `public/config/runtime.json` with client `tender-web` and no `environment`. Each deployment mounts its own file. Smoke `live` fails a deployment whose file names a different `environment` than `ENVIRONMENT`.

CI on `main` pushes `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender` with the branch tag and `sha-<short>`, then Cosign-signs the digest. A Git tag `vX.Y.Z` publishes image tags without the `v`, and `latest` when the tag has no pre-release suffix. The GitHub Release asset is `mfe-tender_<tag>_dist.tar.gz` plus checksums, `remote-manifest-entry.json`, the SBOM and the provenance file. Source maps stay a workflow artifact (`sourcemaps-<tag>`, 90 days) and are not on the Release. The tarball does not include the nginx `/healthz` location.

There is no Helm chart and no deploy job. Job order is [docs/pipeline/README.md](docs/pipeline/README.md).

### Local processes

| Process | Port | Command |
|---|---|---|
| Rsbuild dev server | 5003 | `npm run dev` |
| Static preview of `dist/` | 5003 | `npm run preview`. Playwright serves its own port (`test/browser/server.ts`) |
| Shell | 5001 | The `web-shell` repository. This remote does not start it |

The dev server allows the shell origin to load `remoteEntry.js` (`cors.origin: *`) and turns HMR off, so the container stays synchronous. `loadRemote` refuses a container that is still a Promise.

### Release and rollback safety

| Rule | Why |
|---|---|
| A tag publishes; nothing deploys | Operators choose when an environment moves |
| The shell deploys first on an SDK upgrade | This remote takes React, the OTel API and the SDK from the shell's share scope. A remote built on a newer SDK does not load in an older shell |
| The three `@bcbp-solutions-fzc-llc/*` packages move together | Exact pins. Dependabot ignores them |
| `index.html`, `runtime.json` and `remoteEntry.js` are `no-cache`; hashed files are immutable | A rollback takes effect on the next load |
| The image ships no `environment` in `runtime.json` | Each deployment writes its own |

---

## Testing strategy

Vitest 5, happy-dom at `http://localhost:5003/`, Testing Library. `vitest.config.ts` does not load Rsbuild or Module Federation.

| Layer | Path | What it locks |
|---|---|---|
| Unit | `test/unit/` | Domain rules, the catalogue, theme, standalone config, metrics, architecture lint, the SDK dependency rules |
| Metrics-check | `test/unit/metrics/metrics-check.test.ts` | `.github/scripts/metrics-check.mjs`: the SDK's verdict, literal meter names, and the inventory scan. `npm test` runs it |
| End to end | `test/e2e/` | List, intake, workspace navigation and the standalone redirect, with `<App />` in `MemoryRouter` or alone |
| Browser | `test/browser/`, CI `browser` | The production standalone build in Chromium, Firefox and WebKit: the list, the signed-out banner, a nested reload whose scripts stay root-absolute, an unknown path returning to `/tenders` |
| Smoke | `test/smoke/`, `.github/scripts/smoke-tests.sh` | Image at most 200 MB, `/healthz`, the container global, no `.map` in the image, then the suite: SPA rule, root-absolute scripts, manifest integrity, runtime config validated by the SDK, document security headers |

`npm run test:ci` is the gate: coverage, then `coverage-gate.mjs` at 95%. Include is `src/**/*.{ts,tsx}`; every `src/domain/` file must also stay above 95%. All tests live in `test/`, outside that include. Smoke uses `vitest.smoke.config.ts` and `SMOKE_BASE_URL`. The browser suite is Playwright (`npm run build`, then `npm run test-browser`). CI also fails a build over its gzip budget (`npm run budget`).

The host's contract, this remote mounted inside web-shell, stays in web-shell's browser suite. This repository does not boot the shell.

---

## Host checklist

Use this before pointing a shell manifest at this image.

- [ ] Build with `pluginPlatform({ role: 'remote', name: 'tenders', exposes: { './App': './src/App.tsx' } })`. A Vite remote does not load.
- [ ] Copy `remote-manifest-entry.json` into the environment's `/remotes/manifest.json` with an absolute `entry`, and set `ownerDomain` to `tender_management` so the counters register. The file this build writes already records `tender_management`.
- [ ] Serve `remoteEntry.js` and its chunks with CORS and the integrity from that file. Cache the entry `no-cache` and the hashed chunks as immutable.
- [ ] Share React, `@opentelemetry/api` and the SDK as singletons from the same `@bcbp-solutions-fzc-llc/webpack-preset` version this remote was built with.
- [ ] Mount this remote at `/t/:slug/tenders/*`. It does not register that prefix itself when it is already inside a router.
- [ ] Pass `userLabel` and `onLogout` when the shell owns them. Without `onLogout`, logout navigates to `auth.signInUrl` from `/config/runtime.json`, else the page root.
- [ ] Keep `GET /healthz` if the orchestrator probes the image. The release tarball does not include that location.

---

## Contract lifecycle

| Contract | Changes how | Checked by |
|---|---|---|
| Platform SDK version | All three packages together, exact pins, with the shell | `package.json`. The shell's share scope must satisfy them |
| `runtime.json` schema | The SDK's schema | Standalone start-up; smoke |
| Remote contract | Name `tenders`, container `__platform_mfe_tenders`, expose `./App`, optional `userLabel` and `onLogout` | Smoke on the container global; the shell's contract suite |
| Routes | `/t/:slug/tenders/*` embedded, `/tenders` standalone | `test/e2e`, `test/browser` |
| Catalogue | Keys of `infrastructure/configuration/locales`. A new locale adds a catalogue | `test/unit/i18n/catalog.test.ts` |
| Metrics | `tender_management_tenders_*` names and labels | `npm run metrics-check`, `validate-metrics.yml` |

---

## Threat model

Each row is a mechanism in this repository. Sign-in threats are the shell's and the SDK's.

| STRIDE | Threat | Where | What this remote does |
|---|---|---|---|
| Spoofing | A script plants a session in storage | SDK `/auth` | This remote writes no session. Theme and edits go through `storage('tenders')`, which the SDK namespaces and clears on logout |
| Tampering | The logout target is taken from the page URL | `defaultLogout` (`app/layouts/AppShellLayout.tsx`) | It is `auth.signInUrl` from the deployment's `/config/runtime.json` (validated by the SDK schema), else `/`. Logout is an open navigation to that origin, so the deployment sets it |
| Tampering | `remoteEntry.js` is swapped on the CDN | `remote-manifest-entry.json` | The shell pins `integrity` outside local, dev and test. Smoke checks the file the image serves |
| Tampering | This remote's script runs in the shell origin | Module Federation | Expected. The shell treats a remote as trusted code. A throw is caught by the boundary. It is not a sandbox |
| Information disclosure | `/config/runtime.json` holds a secret | `public/config/runtime.json` | It is public configuration (client id, IdP origin). A secret placed there ships to every browser |
| Information disclosure | Fixture names and emails are real accounts | `src/infrastructure/api/tender-fixtures.ts` | They are sample rows |
| Information disclosure | A source map is fetched cross-origin | Dockerfile, nginx | Maps are deleted from the image and `*.map` is 404. Chunks are served with CORS `*` |
| Elevation of privilege | The UI shows an action the user cannot perform | SDK `/authz` | Buttons follow `Can` and `useReadOnly` (`UpdateOnly`, `DeleteOnly`). Standalone is anonymous, so writes are dropped. The gateway still decides |
| Elevation of privilege | An approver action runs on a stale login | SDK `useStepUp` | The bid decision and every access change (restrict, grant, expiry, revoke) need a fresh MFA login |
| Repudiation | An audit field names someone else | `useActorName()` | The bid decider, grantor and restrictor are the signed-in user, never typed; a typed decision decider is kept with `recordedBy` |
| Tampering | A compromised nginx worker rewrites what it serves | Dockerfile | The files are root-owned; uid 101 can only read them |
| Denial of service | A tenders API is hammered | — | There is no tenders API. Screens read fixtures |

---

## Developer tools

| Tool | How to run | What it is for |
|---|---|---|
| Rsbuild dev server | `npm run dev` | Standalone page at `http://localhost:5003`, and `remoteEntry.js` for a shell on port 5001 |
| Preview | `npm run preview` | `dist/` on port 5003 |
| Lint | `npm run lint` | ESLint, typescript-eslint, React hooks, platform rules, layer rules |
| Architecture | `npm run arch-lint` | The component map in `.dependency-cruiser.cjs` |
| Tests | `npm run test:ci` | Unit and e2e, 95% gate |
| Browser | `npm run build`, then `npm run test-browser` | Playwright against the production standalone build |
| Image | `docker build --secret id=npm_token,env=NODE_AUTH_TOKEN` then `docker run -p 18080:8080` | nginx as the browser will get it. Then `SMOKE_BASE_URL=http://127.0.0.1:18080 npm run test-smoke` |

---

## Decisions

The accepted records are [docs/adr](docs/adr/README.md). The ones that shape this tree:

1. **The platform SDK stays.** Auth, i18n, storage, logging, metrics and `useApi` are the SDK's. TanStack Query, Zustand and i18next are not added (ADR 0001, ADR 0002).

2. **Rsbuild, not Vite.** The preset's share scope, the remote container and chunk loading are bundler plugins. `loadRemote` expects a `var` container. The same reason as web-shell.

3. **Screens get their adapters from context, not from the composition root.** `TenderServicesProvider` carries the repository and telemetry ports; `app/routes/index.tsx` is the only place it meets `app/providers/composition.ts` (ADR 0005). Pages still use the SDK hooks (`useT`, `useStepUp`) directly.

4. **The fixture adapter is the repository.** `app/providers/composition.ts` is the only wiring point. An HTTP adapter replaces it when a tenders API exists (ADR 0004). No local stand-in API is added.

5. **UI stays in `src/presentation/components` until `platform-design-system` exists** (ADR 0003).

6. **Its own router under the workspace prefix.** `react-router-dom` is not shared, so inside web-shell the remote runs a `BrowserRouter` with the workspace basename; relative routes under the host's router are kept for a host that shares the router. Standalone sends `/` to `/tenders`, not to a hard-coded `/t/demo`.

7. **The coverage gate is a script, not a Vitest threshold.** `coverage-gate.mjs` fails under 95% on all four metrics. `COVERAGE_THRESHOLD` overrides it locally.

8. **Numeric nginx user.** The unprivileged image's account is uid 101. `USER nginx` fails Hadolint DL3066.

9. **Smoke runs against the image.** CI starts the container and runs `test/smoke` with `SMOKE_MODE=image`. The same file checks a deployment with `SMOKE_MODE=live`.

10. **Source maps are hidden, then removed from the image.** The build emits them so a release can upload `sourcemaps-<tag>`. The image and the Release tarball do not contain them, and nginx 404s a request for one.

11. **Fonts are self-hosted on the standalone page.** Geist and Inter come from Fontsource, the same packages as the shell, so `font-src 'self'` holds. Inside the shell, the shell's document provides them.

12. **Business rules are pure `plan*` functions in the domain.** Pages never decide an outcome themselves: each check (intake already decided, a past expiry, a closed stage, an unquarantined document) is a rule that takes "today" or "now" as input and is tested both ways (`test/unit/domain/rule-paths.test.ts`).

13. **nginx follows the platform's SPA rule, as mfe-dashboard.** Only an app route gets `index.html`; pass-through prefixes, dotfiles and missing static files are 404. The pipeline (`.github/`) is mfe-dashboard's plus this repo's additions.

---

## Documentation assets

Diagrams in this file match the `.mmd` sources under [`docs/architecture/mermaid/`](docs/architecture/mermaid). The index is [`docs/architecture/README.md`](docs/architecture/README.md).

| Document | What it answers |
|---|---|
| [docs/lld/mfe-tender-lld.md](docs/lld/mfe-tender-lld.md) | The runtime contract, SDK usage, domain model and rules, flows, failure handling, build and release, open items |
| [docs/README.md](docs/README.md) | Diagrams, the pipeline, and the runbooks |
| [docs/adr/README.md](docs/adr/README.md) | Constitution decisions: the SDK, state, catalogues, and waiting for an API |
| [docs/observability.md](docs/observability.md) | The Tier 3 metrics, their labels, the SLOs, rules, alerts and dashboard in `monitoring/`, the CI gates and runbooks |
| [docs/pipeline/README.md](docs/pipeline/README.md) | Job order for CI and release |
| [README.md](./README.md) | How to run the remote, the image, and CI |
| [VERSIONING.md](./VERSIONING.md) | What a version number means, and how a tag is cut |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | How to change a screen, a metric, or a test |
| [CHANGELOG.md](./CHANGELOG.md) | What is true of the tree today |
