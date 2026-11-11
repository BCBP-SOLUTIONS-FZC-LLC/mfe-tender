# Architecture

The narrative with diagrams is [`ARCHITECTURE.md`](../ARCHITECTURE.md); the decisions are in [`docs/adr`](../docs/adr/README.md). This file is the map.

## Repository Layout

```
mfe-tender/
├── src/                           the constitution's layers (ADR 0004, 0005; .dependency-cruiser.cjs, layers.test.ts)
│   ├── App.tsx                    federation expose: re-exports app/routes (default, workspaceBasename)
│   ├── app/                       composition root: routes/index.tsx (routes, basename, TenderServicesProvider),
│   │                              bootstrap/ (main, standalone, remote placeholder), layouts/ (AppShellLayout,
│   │                              TenderWorkspaceLayout, appShellContext), providers/composition.ts (adapters)
│   ├── presentation/              pages/ (TenderListPage, IntakeInboxPage, tender/*Page), components/ (ui.tsx,
│   │                              BrandLogo, NavIcons, ThemePicker), features/tender/ (services, useTenderData,
│   │                              useTenderAccess)
│   ├── application/               queries/, commands/, use-cases/tender.ts (the barrel pages import)
│   ├── domain/                    entities/, value-objects/ (TenderPatch), rules/ (plan*), events/ (telemetry port),
│   │                              repositories/ (TenderRepository)
│   ├── infrastructure/            api/ (fixture-tender-repository, tender-fixtures), storage/ (tender-edits),
│   │                              telemetry/metrics, configuration/ (messages.ts, locales/en.json, en/<screen>.json)
│   ├── shared/                    constants/app.ts (APP_ID), utilities/ (dates.ts, files.ts), hooks/ (useActor, useDraft, useDismiss),
│   │                              ui/theme/ (themeMode, daisyThemes, CSS)
│   └── assets/images/             logos (imported, emitted under assets/)
├── test/
│   ├── setup.ts                   fresh createTestPlatform + resetTenderEdits per DOM test
│   ├── fixtures/                  platform.ts, problem.ts, list-pages.tsx + repo-overrides.ts, workspace-pages.tsx,
│   │                              remote-build.ts
│   ├── unit/<area>/               app, architecture, authz, domain, application, infrastructure, tender, components,
│   │                              hooks, theme, i18n, metrics, monitoring, sdk, docs, claude
│   ├── integration/               remote-entry: built container via init(shareScope) / get('./App')
│   ├── e2e/                       app flows and workspace actions (happy-dom)
│   ├── smoke/                     the image or a deployment (SMOKE_BASE_URL; vitest.smoke.config.ts)
│   └── browser/                   Playwright, Chromium/Firefox/WebKit, document policy (playwright.config.ts)
├── README.md, ARCHITECTURE.md      screens and actions catalogue, integration, running inside web-shell; layers, 14 diagrams, the runtime flows, authorization, concurrency, invariants
├── VERSIONING.md, CONTRIBUTING.md runtime contract, first-tag checklist, deploy alongside web-shell; how to add a rule, an action, a step-up action, a dependency update, a diagram; component map, PR checklist
├── CHANGELOG.md                   per-PR changes, known gaps
├── monitoring/                    prometheus/tenders.rules.yml (+ .rules.test.yml), slo/tenders.slo.yml, grafana/tenders.json
├── docs/
│   ├── lld/mfe-tender-lld.md      low-level design (contract, SDK, rules, flows, failures, release, open items)
│   ├── adr/                       0001–0006
│   ├── architecture/mermaid/      14 diagram sources (embedded in ARCHITECTURE.md)
│   ├── pipeline/                  CI and release map, mermaid/ (ci-flow, release-flow)
│   ├── observability.md           metric inventory and rules
│   └── runbook-*.md               coverage gate, image scan, release
├── public/                        standalone only: favicons, config/runtime.json (default SDK runtime config)
├── nginx/, Dockerfile            platform SPA rule (as mfe-dashboard); root-owned files served by uid 101
├── rsbuild.config.ts              environments: remote (pluginPlatform tenders) and standalone
├── config/runtime.local.json      the dev and preview servers' /config/runtime.json (environment local, signInUrl the local web-shell)
├── config/remote-manifest-entry.mjs  post-build: dist/remote-manifest-entry.json
├── vitest.config.ts               happy-dom; test/{unit,integration,e2e}; coverage on src/
├── .dependency-cruiser.cjs        architecture lint (npm run arch-lint)
├── eslint.config.js               @bcbp-solutions-fzc-llc/eslint-plugin, React hooks, layer rules
└── .github/                       ci.yml, validate-{test,quality,metrics}.yml, changelog-check.yml, release.yml,
                                   scripts/ (coverage gate, bundle budget, metrics-check, smoke, release)
```

## Layers and Components

`app` (composition root) → `presentation` → `application` → `domain`; `infrastructure` implements `TenderRepository` and the telemetry port; `shared` depends on nothing of ours. `.dependency-cruiser.cjs` refines this into 13 components (`domain`, `application`, `infrastructure`, `shared-kernel`, `shared`, `components`, `features`, `pages`, `layouts`, `routes`, `composition`, `bootstrap`, `entry`), each with `mayDependOn`, `typeOnlyDependOn` and the packages it may import. Named rules: no SDK storage/metrics/config in `presentation/`, no telemetry or server-state libraries, no cycles, nothing unresolvable, nothing from `test/`. `routes` is the only place presentation meets the adapters.

## The SDK Map

| Concern | SDK | File |
|---|---|---|
| User, sign-out | `useCurrentUser`, `useSignOut` | `app/routes/index.tsx`, `shared/hooks/useActor.ts` |
| Basename | `slugFromPath` (`/auth`), `tryGetConfig` (`/config`) | `app/routes/index.tsx` (`workspaceBasename`) |
| Route templates | `useRouteTemplate` | each page |
| Access | `Can`, `useReadOnly` | `presentation/features/tender/useTenderAccess.tsx` (`UpdateOnly`, `DeleteOnly`) |
| Step-up | `useStepUp` | `pages/tender/RiskBidPage.tsx`, `pages/tender/AccessPage.tsx` |
| Data, errors, logs | `useApi`, `isProblemError`, `problemMessage`, `getLogger` | `presentation/features/tender/useTenderData.ts`, `presentation/components/ui.tsx` |
| Render errors | `MFEErrorBoundary` (`mfe="tenders"`) | `app/layouts/AppShellLayout.tsx`, `app/bootstrap/main.tsx` |
| Text, dates, numbers, locale | `registerNamespace`, `useT`, `t`, `useLocale`, `setLocale`, `formatDate`, `formatNumber` | `infrastructure/configuration/messages.ts`, components, layouts |
| Storage | `storage('tenders')`, `useBeforeAuthRedirect` | `infrastructure/storage/tender-edits.ts`, `shared/ui/theme/themeMode.ts`, `shared/hooks/useDraft.ts` |
| Runtime config, identity | `loadRuntimeConfig`, `initializeCore`, `setRuntimeConfig`, `tryGetConfig`, `getIdentity` | `app/bootstrap/standalone.ts` |
| Metrics | `getServiceMeter` | `infrastructure/telemetry/metrics.ts` |
| Tests | `createTestPlatform`, `mockApi` | `test/fixtures/platform.ts` |

## Build

One `rsbuild build`, two environments into `dist/`:

| Environment | Output | SDK |
|---|---|---|
| `remote` | `remoteEntry.js` (`var __platform_mfe_tenders`), chunks beside it, CSS in `assets/async/`, logos in `assets/` | shell's (`import: false`) |
| `standalone` | `index.html`, `assets/` | bundled; anonymous defaults with no shell |

The remote consumes `react`, `react/jsx-runtime` and the SDK's `auth`, `config`, `i18n`, `logging`, `metrics`, `problem`, `react`, `storage`; `core` only in the standalone build. `react-router-dom` is not shared. Only `BUILD_VERSION` is compiled in: the environment and the sign-in URL are each deployment's `/config/runtime.json`.

## Access

| UI | Needs |
|---|---|
| Every screen | `read:tender` |
| Edits, intake accept/reject, owner, outcome, workflow, uploads, the clarification response field | `update:tender` and not `useReadOnly()` (`UpdateOnly`) |
| Revoke a grant, withdraw a tender, abandon a deliverable | `delete:tender` and not `useReadOnly()` (`DeleteOnly`) |
| Bid decision; access restriction, grant, expiry change and revoke | `useStepUp()`: a fresh MFA login when the tenant window has passed |
