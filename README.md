# mfe-tender

The tenders remote for the BCBP micro-frontend platform. It renders tender discovery, intake, information, lifecycle and tracking (screens C1–C8 and C12–C17). web-shell loads `remoteEntry.js` and mounts `./App` inside the shell origin. This repository does not sign users in, does not hold tokens, and does not call a tenders API. Drafting screens C9–C11 belong to a separate remote.

**Repository:** `github.com/BCBP-SOLUTIONS-FZC-LLC/mfe-tender`
**Runtime:** Node.js 26 · Rsbuild 2 (Rspack) · React 19.3 · `@bcbp-solutions-fzc-llc/frontend-sdk` `1.0.0-alpha.11` · private npm package `mfe-tender` (`"private": true`) · production image is nginx on port **8080**
**Contract:** Module Federation remote `tenders`, container `__platform_mfe_tenders`, expose `./App` from `src/App.tsx`, built with `@bcbp-solutions-fzc-llc/webpack-preset` (`role: 'remote'`). Optional props are `userLabel` and `onLogout`. `react`, `react/jsx-runtime` and ten SDK subpaths come from the shell as strict singletons (never bundled); `react-router-dom` is not shared, so the remote runs its own router under the workspace basename. Versioning of the image and that contract is in [VERSIONING.md](./VERSIONING.md).
**Design:** [ARCHITECTURE.md](./ARCHITECTURE.md) is the structure (layers, bootstrap, routing, storage, cache, the image). The [LLD](./docs/lld/mfe-tender-lld.md) is the detail: the runtime contract, SDK usage, domain rules, flows, failure handling and open items. The decisions are in [docs/adr](./docs/adr/README.md). The platform SDK stays the source of auth, i18n, storage, logging, metrics and `useApi`.
**Status (2026-12-02):** First release `0.1.0` prepared (`package.json` `0.1.0`, CHANGELOG section cut); tagging pending: the `v0.1.0` tag is pushed after the release pull request merges ([VERSIONING § Maintainer release process](./VERSIONING.md#maintainer-release-process)). Not deployed to any environment yet. Host: web-shell [`v0.4.0`](https://github.com/BCBP-SOLUTIONS-FZC-LLC/web-shell/releases/tag/v0.4.0), its first release that mounts `/t/<slug>/tenders/*`. Workflow work (C7, C7a, steps 0–8, LLD v1.13) is under `[Unreleased]`. Gates as of 2026-12-02: 558 tests in 58 files, coverage 97.75% / 95.86% / 98.53% / 98.15%, image smoke 24 passed and 1 skipped; the browser suite passes in Chromium, Firefox and WebKit except the dark-theme contrast case (`.text-amber-700`), which also fails on the base commit. What is still open: [LLD §15](./docs/lld/mfe-tender-lld.md#15-open-items). On an SDK upgrade the shell deploys first: this remote is built on `1.0.0-alpha.11` and must not move ahead of the shell that loads it.

---

## Mental model

| This remote owns | Lives elsewhere |
|---|---|
| Tender screens C1–C8 and C12–C17, and the workspace chrome around them | Sign-in, MFA, tokens, the workspace slug (web-shell and the SDK's `/auth`) |
| Domain rules and the `TenderRepository` port. The fixture adapter is the implementation until a tenders API exists | A tenders API. Edits in SDK storage are not a backend |
| Tier 3 metrics `tender_management_tenders_*` | Tier 1 browser metrics and the `/otel` export (the SDK, started by the shell) |
| `GET /healthz`, `remoteEntry.js`, and the standalone document | Cluster rollout, and the shell's `/remotes/manifest.json`. A tag publishes an image. It does not deploy |
| Optional `userLabel` and `onLogout` on `./App` | Accepted and ignored: web-shell's frame shows the user and signs out (the remote draws no user menu or logout) |
| The `tenders` catalogue: every word on the screens (`locales/en.json`, `locales/en/<screen>.json`) | Other locales and `<html dir>` (web-shell sets the page locale; only English exists today) |
| The UI permission gates (`UpdateOnly`, `DeleteOnly`, `useStepUp`), keyed by permission | Roles and the role → permission map (IAM and web-shell `src/domain/rules/permissions.ts`); authorisation (the APIs) |
| Its own router under the workspace basename (`workspaceBasename`) | The shell's router and the `/t/<slug>` prefix. The two routers share the URL, not navigation (LLD §15 item 13) |
| The nginx image's SPA rule, CSP and cache headers for the standalone page and the remote's assets | Hosting in an environment: the `/remotes/tenders/` ingress or CloudFront path, the shell's CSP |
| — | The Drafting screens C9–C11 (another remote; Deliverables links away) |
| — | Uploading file bytes (no upload API: only the name and SHA-256 are kept) |

Inside the shell, this remote does not call `initializeCore`. Opened alone, `src/app/bootstrap/main.tsx` starts a standalone page so the same screens can be opened without the shell. That page is anonymous.

**Every decision is a domain rule.** A page never decides an outcome itself: it calls a pure `plan*` function in `src/domain/rules/tender-rules.ts`, which takes "today" and "now" as inputs, returns `{ ok, patch }` or `{ ok: false, failure }`, and is tested both ways. The page shows the catalogue message for a refusal and counts it; an acceptance is saved through the `TenderRepository` port and counted. When a tenders API exists, only the repository adapter in `src/app/providers/composition.ts` changes.

---

## Why this remote exists

The tender screens are a separate build. The browser still needs one bundle the shell can load that:

- Renders the tender list, intake and workspace under the shell's `/t/:slug/tenders/*`.
- Takes React, the OTel API and the SDK from the shell, so the page has one copy of each.
- Keeps a thrown screen inside `MFEErrorBoundary` (`mfe="tenders"`). Inside the shell, the shell's `RemoteBoundary` wraps the expose as well.

This is enforced structurally, not by convention:

- **Layers.** `src/` follows the constitution's folders: presentation → application → domain, with infrastructure implementing domain contracts and `app/` as the composition root. `eslint.config.js` and `npm run arch-lint` (`.dependency-cruiser.cjs`) fail any import across a layer the rules do not allow, in CI. Pages get the repository and telemetry from `TenderServicesProvider`, never from `app/providers/composition.ts`.
- **No copies of the SDK.** `test/unit/sdk/dependency-rules.test.ts` fails a hand-rolled HTTP client, raw storage, and SWR, axios, ky, Zustand or i18next; TanStack Query is allowed only in `presentation` and `app` ([ADR 0007](docs/adr/0007-tanstack-query-for-workflow-reads.md)).
- **One wiring point.** `src/app/providers/composition.ts` exports the fixture repository and the metrics adapter; `app/routes/index.tsx` hands them to presentation through `TenderServicesProvider`. An HTTP adapter replaces the repository export when a tenders API exists.

Local development runs the standalone page at `http://localhost:5003`.

---

## Screens and actions overview

**14 screens** under `/t/:slug/tenders` (C1, C2 and the 12 workspace tabs C3–C8, C12–C17), and **23 recorded actions** (`TENDER_ACTIONS` in `src/domain/events/tender-events.ts`, each counted as `tender_management_tenders_actions_total{action,outcome}`). Source of truth: `src/app/routes/index.tsx` for the screens, the pages under `src/presentation/pages/` for what each can change. Every write renders only behind a permission gate; the gates are UI hints and the APIs decide.

**Gates:** `UpdateOnly` = `update:tender` and not a read-only tenant; `DeleteOnly` = `UpdateOnly` plus `delete:tender`; `StartWorkflowOnly` = `start:workflows` (Start and Change pickers); `ManageRunsOnly` = `manage:workflow-runs` (the Stage override); `ManageAccessOnly` = `manage:tender-access` (live access grants only); **step-up** = a login newer than the tenant's MFA window (`useStepUp`), else the action is held and counted in `step_up_required_total{action}`.

### List and intake

| # | Path | Purpose | Writes (action → rule) | Gate |
|---|---|---|---|---|
| C1 | `/t/:slug/tenders` | Tender list: search, saved views, filters drawer, paging, selection | — (Upload Enquiry and bulk assignment show a message only) | `UpdateOnly` for those buttons |
| C2 | `…/intake` | Intake inbox: classify, accept or reject a received package | `intake_accept` → `planIntakeAcceptance` (`already-decided`, `fields-required`), `intake_reject` → `planIntakeRejection` (`already-decided`, `reason-required`) | `UpdateOnly` |

### Tender workspace (`…/:tenderId/<tab>`)

| # | Tab | Purpose | Writes (action → rule) | Gate |
|---|---|---|---|---|
| C3 | Overview (index) | Status, lifecycle rail, tasks, evidence; owner, workflow, outcome, withdrawal | `tender_withdraw` → `planWithdrawal`; owner, workflow and outcome through `reassignOwner`, `assignWorkflow`, `recordOutcome` (not counted) | `UpdateOnly`; withdraw `DeleteOnly` |
| C4 | `documents` | Repository by role, Ingestion index status, hold, quarantine reason and remedy | `document_upload` → `planDocumentUpload`, `document_replace` → `planDocumentReplacement` (`not-quarantined`), `document_set_role` → `planDocumentRole`, `document_retry` → `planDocumentRetry`; `describeIngestion` words each state; a real file, SHA-256 in the browser | `UpdateOnly` |
| C5 | `key-information` | Key tender information with sources; correct, mark not applicable, re-extract with AI (R-4) as suggestions | `planKtiValue`, `planKtiOutcome`, `planKtiNotApplicable`, `planKtiReextract`, `planKtiSuggestions`, `planKtiAcceptSuggestion` (`kti_reextract`, `kti_accept_suggestion`) | `UpdateOnly`; Re-extract also `use:ai-drafting` |
| C6 | `risk` | Advisory recommendation with its evidence tier, risk matrix; the bid decision | `bid_decision` → `recordBidDecision` / `planBidDecision` (`choice-required`, `rationale-required`); decider = the signed-in approver | `UpdateOnly` + **step-up** |
| C7 | `stages`, `stages/:stageKey`, `stages/:stageKey/activity` | Per Stage: engine status, progress, workflow and version, assignees, pause reason, earlier runs, the progress graph, a start preview (workflow picker, steps, default people, Change; Start is still a fixture action), a run page and its activity; free-text assignee override | `stage_workflow_start` → `planWorkflowStart` (`stage-closed`), `stage_override` → `planStageOverride` | `UpdateOnly` |
| C8 | `deliverables` | Deliverables per stage, evidence roll-up and section chips; Generate whole Deliverable (R-7, W-1) | `deliverable_abandon` → `planDeliverableAbandon`; `generation_start` → `planGeneration` (`not-generatable`, `run-live`) | Abandon `DeleteOnly`; Generate `use:ai-drafting` |
| C12 | `gaps` | Gaps with severity and links, found-by AI and its gap report; resolve | `gap_resolve` → `planGapResolution` (`note-required`) | `UpdateOnly` |
| C13 | `clarifications` | Raise, record the client's response, accept, follow up | `clarification_draft` → `planClarification`, `clarification_respond` → `planClarificationResponse`, `clarification_accept` → `planClarificationAcceptance` (`response-required`), `clarification_follow_up` → `planClarificationFollowUp` | `UpdateOnly` |
| C14 | `decisions` | Decision timeline with filters; record a decision (`recordedBy` = the signed-in user) | `decision_record` → `planDecision` (`fields-required`) | `UpdateOnly` |
| C15 | `submission` | Submission record and artifact integrity (read-only) | — | — |
| C16 | `access` | Restriction and access grants; AI access diagnosis (P-1, P-3, `read:collection-grants`) | `access_restrict` → `restrictTender` / `planRestriction`, `access_grant` → `planAccessGrant` / `planGrantExpiry` (`expiry-invalid`; default expiry today + 90 days), `access_revoke` | `UpdateOnly` + **step-up**; revoke `DeleteOnly` + **step-up**. With `TENDER_ACCESS_ADAPTER = 'api'` the grants go to IAM's Tender ACL routes (TAC-1/2/3, no modify-expiry) behind `ManageAccessOnly` + **step-up**; default `fixture` |
| C17 | `activity` | Activity feed (read-only) | — | — |

Each screen also counts its loads in `loads_total{resource,outcome}` (`tender_list`, `tender_detail`, `intake`, `workspace_register`, `stage_runs`, `stage_activity`). Rules, failures and flows in detail: [LLD §6.3 and §7](./docs/lld/mfe-tender-lld.md#63-rules-domainrulestender-rulests); sequence diagrams: [ARCHITECTURE.md § Write flow](./ARCHITECTURE.md#write-flow).

---

## What the browser sees

There is no API server in this repository. The production process is nginx serving the Rsbuild `dist/` tree. Tender rows come from `src/infrastructure/api/tender-fixtures.ts`. Signed-in edits are kept in SDK storage for the workspace. Standalone writes are dropped, and a banner says so.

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
| C7 Stage run | `…/stages/:stageKey` |
| C7a Run activity | `…/stages/:stageKey/activity` |
| C8 Deliverables | `…/deliverables` |
| C12 Gaps | `…/gaps` |
| C13 Clarifications | `…/clarifications` |
| C14 Decisions | `…/decisions` |
| C15 Submission | `…/submission` |
| C16 Restriction & access | `…/access` |
| C17 Activity | `…/activity` |

| How it is opened | Paths |
|---|---|
| Inside the shell (web-shell `v0.4.0` and later mount `/t/:slug/tenders/*`) | `react-router-dom` is not shared, so the remote's `useInRouterContext()` is false: it runs its own `BrowserRouter` with the workspace basename (e.g. `/t/acme`) and routes `/tenders/*` under it. The two routers share the URL, not navigation ([LLD §15 item 13](./docs/lld/mfe-tender-lld.md#15-open-items)) |
| Alone (`npm run dev`, or the image) | `BrowserRouter`. The basename is the SDK workspace slug when the URL is under `/t/<slug>/`. `/` and unknown paths redirect to `/tenders` |

Each page calls `useRouteTemplate('/t/:slug/tenders/…')` so telemetry groups by template. A task in the dashboard and a workflow in the designer go through the SDK's `navigate(appId, path)` (the shell answers it; standalone it is a full page load). This router only knows `/tenders`. Opening Sections from Deliverables leaves this remote for Drafting.

### How it starts

**Inside web-shell.** The shell's manifest names `tenders`. The SDK's `loadRemote` reads `remoteEntry.js`, which defines `var __platform_mfe_tenders`, and renders `./App`. This file does not run `src/app/bootstrap/main.tsx`. `src/app/bootstrap/remote.ts` is an empty module so Rsbuild has an entry.

**Standalone.** `main.tsx` shows the stored theme (or light), then `startStandalone()`. That loads `/config/runtime.json` (`loadRuntimeConfig`, 5 second timeout), calls `initializeCore` (`serviceName` `mfe-tender`, `domain` `portal`, the file's `environment`, else `local` in dev / `prod` in a build), then sets the config. A missing or invalid config does not stop the page. Logout then returns to the page root. The metric owner is not this identity. Counters register only when the shell manifest sets `ownerDomain` to `tender_management`.

Dev server: `http://localhost:5003` (`strictPort`). HMR is off, so `remoteEntry.js` stays a synchronous container. The image listens on **8080**.

### Federation contract

| Item | Value |
|---|---|
| Remote | `tenders` (`rsbuild.config.ts`, `pluginPlatform({ role: 'remote', name: 'tenders' })`) |
| Container | `__platform_mfe_tenders` |
| Expose | `./App` from `src/App.tsx`, which re-exports `src/app/routes/index.tsx` |
| Entry | `remoteEntry.js`, plus `remote-manifest-entry.json` (`entry`, `version`, `integrity`). The file this build writes records `ownerDomain: tender_management`. The shell's manifest must set `tender_management` and an absolute `entry` |
| Props | Optional `userLabel` and `onLogout`, accepted and ignored: the shell's frame shows the user and signs out |
| Shared | Consumed from the shell as strict singletons: `react`, `react/jsx-runtime` and the SDK subpaths `auth`, `config`, `http`, `i18n`, `logging`, `metrics`, `nav`, `problem`, `react`, `storage` (`import: false`, never bundled). `react-router-dom` is not shared, so this remote keeps its own router under the workspace prefix |

A Vite remote does not load through the SDK's `loadRemote`. Do not build this remote against a newer SDK than the shell.

### nginx paths

| Path | Behavior |
|---|---|
| `GET /healthz` | `200` and the text `ok`. No access log. It does not check the shell, the fixtures or the SDK |
| `GET /` and app routes (any path that is not a file, dotted ones such as `/tenders/ref.2026` included) | Standalone document (`id="app"`), `Cache-Control: no-cache`, the document CSP (`default-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Robots-Tag: noindex` |
| `GET /remoteEntry.js` | `no-cache`, `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, gzip. The shell loads it with `crossorigin="anonymous"` |
| Hashed chunks beside the entry, and `GET /assets/*` | `Cache-Control: public, max-age=31536000, immutable`, CORS `*`, CORP `cross-origin` |
| `GET /config/runtime.json` | `no-cache`. `404` when the file is absent (never `index.html`) |
| Dotfiles (`/.env`, `/.git/…`), `/api`, `/otel`, `/csp-report`, `/config`, `/remotes`, and a missing static file (`.js`, `.css`, `.json`, images, fonts …) | `404`, never `index.html`: the platform's SPA rule (`spa-rewrite.js`), as mfe-dashboard |
| `*.map` | `404`. The image also deletes maps before they are copied |
| Every response except the `*.map` 404 | gzip for text, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, no nginx version |

The container listens on **8080** as uid **101**; the served files are root-owned, so nginx cannot rewrite them. The image sends the document CSP itself. There is no Trusted Types policy and no CloudFront split.

---

## Input validation and error handling

There is no tenders API, so this remote does not parse problem responses from one. A business rule (`plan*` in `src/domain/rules/tender-rules.ts`) that refuses an action returns `{ ok: false, failure }`. The page shows the catalogue message, and `tender_management_tenders_actions_total` records `failure`. Step-up holds the bid decision and every access change (restrict, grant, expiry, revoke) and records `step_up_required_total`. The gateway still decides. Buttons follow the SDK's `Can` and `useReadOnly` (`UpdateOnly`, `DeleteOnly`) and `useStepUp`. Standalone is anonymous, so stored writes are dropped.

Words come from `src/infrastructure/configuration/locales`. `test/unit/i18n/catalog.test.ts` fails a key the source calls that is missing, a key nothing calls, and a screen key without its prefix. The ESLint plugin forbids unsafe HTML.

### Notable validation rules

| Rule | Enforcement |
|---|---|
| An action the rules refuse is not applied | `src/domain/rules/tender-rules.ts`. The page shows catalogue text, not an invented error |
| An intake package is accepted or rejected once, and accepted with a classification and a regime | `planIntakeAcceptance`, `planIntakeRejection` (`already-decided`, `fields-required`) |
| A grant expires today or later; a new grant defaults to 90 days | `planAccessGrant`, `planGrantExpiry` (`expiry-invalid`) |
| A clarification is accepted only once its response is recorded; a complete or abandoned stage cannot start a workflow; only a quarantined document is replaced | `planClarificationAcceptance`, `planWorkflowStart`, `planDocumentReplacement` |
| The bid decider, grantor and restrictor are the signed-in user, never typed | `useActorName()`; `planBidDecision` takes the actor |
| "Today" is the local calendar day | `todayCalendarDate()`, never `toISOString()` |
| Unknown `:tenderId` | The workspace shows "Tender not found." The list stays reachable |
| A fixture seeds a list only when storage is empty | `infrastructure/storage/tender-edits.ts`. A seed must not write, and must not call `Date.now()` during render |
| Stored values are codes | A dropdown `value`, a status, a role or a workflow name is the English code. What is shown is catalogue text; an unknown code shows as stored (`test/unit/tender/code-labels.test.tsx`) |
| Standalone `/config/runtime.json` is validated by the SDK | `startStandalone` never rejects. Without a config, logout returns to the page root |
| Nothing environment-specific is compiled in | The sign-in URL and environment are `/config/runtime.json` (`test/integration/remote-entry.test.tsx`) |
| No tokens in this repository | SDK `/auth` when the shell is present. Lint rejects raw storage |
| Text is catalogue text | `catalog.test.ts`. Brand and fixture sample rows stay as data |

A render error is caught by `MFEErrorBoundary` with `mfe="tenders"`. Inside the shell, the shell's `RemoteBoundary` wraps the expose. The shell's frame stays.

---

## Architecture

```
mfe-tender/
├── src/
│   ├── App.tsx                  # Federation expose. Re-exports app/routes/index.tsx
│   ├── app/
│   │   ├── bootstrap/           # main.tsx and standalone.ts (standalone only); remote.ts is empty
│   │   ├── routes/index.tsx     # Relative routes, or a standalone BrowserRouter; mounts TenderServicesProvider
│   │   ├── layouts/             # Page outlet, workspace tab bar
│   │   └── providers/           # composition.ts: repository and telemetry adapters. The only wiring point
│   ├── presentation/
│   │   ├── pages/               # C1–C8 and C12–C17
│   │   ├── features/tender/     # TenderServicesProvider, data and access hooks
│   │   └── components/          # UI until platform-design-system exists
│   ├── application/             # commands/, queries/; use-cases/tender.ts is the public surface
│   ├── domain/                  # entities/, value-objects/, repositories/, events/, rules/ (plan*)
│   ├── infrastructure/          # Fixture adapter and samples, SDK storage, catalogue, metrics
│   ├── shared/                  # constants (APP_ID), utilities (dates, files), hooks (useDraft, useDismiss, useActor), ui/theme
│   └── assets/images/           # Logos, imported
├── test/                        # setup, fixtures/, unit/<area>/, integration/, e2e/, smoke/, browser/ (test/README.md)
├── monitoring/                  # Prometheus rules and alert tests, SLOs, Grafana dashboard
├── .dependency-cruiser.cjs      # Architecture lint
├── rsbuild.config.ts            # Remote and standalone builds
├── config/                      # runtime.local.json (dev server's runtime config), remote-manifest-entry.mjs
├── public/config/runtime.json   # Runtime config the image ships (no environment)
├── eslint.config.js             # TypeScript, React hooks, platform rules, layer rules
├── nginx/                       # default.conf (SPA rule), document headers, security headers
├── Dockerfile                   # Node 26 builder, nginx-unprivileged runtime
├── docs/                        # lld/, adr/, architecture/ (mermaid), pipeline/, observability.md, runbooks
├── .claude/                     # Claude Code guidance, reviewers and skills
├── .github/workflows/           # ci, test, quality, metrics, changelog, release
└── VERSIONING.md                # Image tags and how to cut a release
```

`src/` imports the SDK through public subpaths only. The ESLint plugin fails a root or deep import.

### Dependency rules (enforced by ESLint and `npm run arch-lint` in CI)

| Layer | May import | Must not |
|---|---|---|
| `domain/` | SDK types | React, the browser, any other layer, the SDK runtime |
| `application/` | `domain/`; SDK types and `/problem` | React, the browser, `infrastructure/`, `presentation/`, `app/` |
| `infrastructure/` | `domain/`, `shared/constants` and `shared/utilities`, the SDK | React, `presentation/`, `application/`, `app/` |
| `presentation/` | Application, its own components and features, `shared/`; `domain/` and `layouts/` as types; SDK `/react` and `/i18n` | `infrastructure/`, `app/providers/composition.ts`; `fetch`, storage, `location`, `history`, `navigator`, `open` |
| `app/providers/composition.ts` | The fixture and metrics adapters; the ports as types | The screens |
| `app/routes/index.tsx`, layouts | What they render; SDK `/auth`, `/config`, `/i18n`, `/react`. Routes also mount `TenderServicesProvider` with the composition root | Layouts: `infrastructure/` |

The full component map is in [CONTRIBUTING.md](./CONTRIBUTING.md) (§ Architecture lint). `test/unit/architecture/layer-rules.test.ts` and `test/unit/architecture/arch-lint.test.ts` prove each rule fires.

### Storage

| Key | Store | Purpose |
|---|---|---|
| `appTheme`, `themeMode` | SDK `storage('tenders')` | Theme id, and `light` or `dark`. Writes are ignored until someone is signed in, so standalone resets on reload |
| `tender.lists`, `tender.patches` | SDK `storage('tenders')` | Intake decisions, workspace lists, workflow, owner, outcome, withdrawal, restriction, the bid decision. Read again when the tab is shown, so another tab's edits and clears are picked up |
| Draft fields | SDK session storage, via `useDraft` | Free text kept across an SDK sign-in, step-up or reload redirect, then restored once |
| Search text | React state | Not stored |
| Tokens | None | The shell's SDK holds them in memory |

Details: [ARCHITECTURE.md](./ARCHITECTURE.md) § Browser storage and § Cache strategy.

### Shared library dependencies

| Package | Version | What it provides |
|---|---|---|
| `@bcbp-solutions-fzc-llc/frontend-sdk` | `1.0.0-alpha.11` (exact) | Auth hooks, runtime config, storage, i18n, logging, metrics, `useApi`, `MFEErrorBoundary` |
| `@bcbp-solutions-fzc-llc/webpack-preset` | `1.0.0-alpha.11` (exact) | `pluginPlatform({ role: 'remote' })`: the container, the share scope, chunk loading |
| `@bcbp-solutions-fzc-llc/eslint-plugin` | `1.0.0-alpha.11` (exact) | Public-subpath imports, no identity headers, no raw storage, no unsafe HTML |
| `react`, `react-dom` | 19.3 | Taken from the shell when loaded as a remote. Bundled in the standalone page |
| `@tanstack/react-query` | 5 | Caches for the Workflow reads, bundled ([ADR 0007](docs/adr/0007-tanstack-query-for-workflow-reads.md)); only `presentation` and `app` import it |
| `react-router-dom` | 7 | This remote's own router. Not shared with the shell |
| `@opentelemetry/api` | `1.10.0` (exact) | Shared singleton. The SDK's telemetry runs on it |
| Tailwind 4, daisyUI, `@fontsource-variable/*` | — | Local UI and self-hosted Inter |
| `dependency-cruiser` | `18.7.2` (dev, exact) | `npm run arch-lint` |
| `@playwright/test` | `1.65.0` (dev, exact) | `npm run test-browser` |

The three platform packages move together, and not ahead of the shell ([CONTRIBUTING.md](./CONTRIBUTING.md)).

---

## Integrating with the shell and other services

### 1. Prerequisites

The host is web-shell `v0.5.0` or later on platform packages `1.0.0-alpha.11` (the same version as this remote). Its share scope provides `react`, `react/jsx-runtime` and the SDK subpaths `auth`, `config`, `http`, `i18n`, `logging`, `metrics`, `nav`, `problem`, `react`, `storage`; this remote bundles none of them and has no fallback. A Vite host, or a shell on another SDK version, does not load it. The full checklist: [ARCHITECTURE.md § Host conformance checklist](./ARCHITECTURE.md#host-conformance-checklist).

### 2. web-shell — the host

| Direction | What | Notes |
|---|---|---|
| shell → remote | `RemoteBoundary remote="tenders" module="./App"` at `/t/:slug/tenders/*`, no props | `useRouteTemplate('/t/:slug/tenders')` on the shell side; each page registers its own template |
| shell → remote | `/remotes/manifest.json` entry `tenders`: absolute `entry`, `integrity`, `ownerDomain: tender_management` | Copy it from this release's `remote-manifest-entry.json`; the shell's `remotes.allowedOrigins` must include its origin |
| shell → remote | SDK state: user, permissions, read-only, step-up, locale, runtime config | Read through the SDK's hooks; the remote never runs a Keycloak client or reads tokens |
| remote ↔ shell | The URL | Two routers, one URL: the shell's `navigate()` into `/tenders/…` does not re-render the remote (LLD §15 item 13). Dashboard and User management are full-page anchors |

### 3. IAM and web-shell's role map — permissions

This remote checks permissions only (`read:tender`, `update:tender`, `delete:tender`), never role names. web-shell `src/domain/rules/permissions.ts` maps IAM roles to them: `member` → read; `tender_admin`, `tenant_admin`, `tenant_owner` → read, update, delete (provisional until the Tender Service confirms them). A read-only tenant (`useReadOnly()`, from IAM's subscription state) sees no write controls. Step-up uses the session's `mfaFreshnessSeconds`.

### 4. The platform SDK

Everything the SDK provides is used from it, through public subpaths only: data loading (`useApi`), errors (`isProblemError`, `problemMessage`, `MFEErrorBoundary`), messages and formatting (`useT`, `formatDate`, `formatNumber`), storage (`storage('tenders')`), metrics (`getServiceMeter`), route templates, permissions and step-up. The map, with the few helpers of our own and why: [LLD §5](./docs/lld/mfe-tender-lld.md#5-platform-sdk-usage). If the SDK lacks something, the ask goes to platform-reactcommon; it is not built here.

### 5. Drafting remote — C9–C11

Not loaded by this remote. Deliverables (C8) shows "Open Sections" as a mock deep link today; when Drafting is live, the link is a full-page navigation to its route in the shell.

### 6. Tender Service — when an API exists

There is no tenders API yet. `src/infrastructure/api/fixture-tender-repository.ts` implements the `TenderRepository` port over `tender-fixtures.ts` and SDK storage. An HTTP adapter on the SDK's `createApiClient` replaces it in `src/app/providers/composition.ts` and nowhere else: the rules, use cases and pages do not change. Uploads also need an upload API (today only the file's name and SHA-256 are kept). Open item: [LLD §15 item 1](./docs/lld/mfe-tender-lld.md#15-open-items).

### 7. Telemetry — the observability backend

The shell exports this remote's metrics and render errors to `/otel`. The shell's manifest must give `tenders` `ownerDomain: tender_management`, or `getServiceMeter` refuses and every point is dropped (logged once as `tender metrics disabled`). Recording rules, SLO alerts and the Grafana dashboard are in `monitoring/` for the platform's Prometheus and Grafana.

### 8. Handling errors

| Error | Where it surfaces |
|---|---|
| A rule refuses an action | The page's catalogue message; `actions_total{outcome="failure"}` |
| A load fails with an SDK `ApiError` | `LoadFailed` with the problem message and Retry; logged once; `loads_total{outcome="error"}` |
| Anything else thrown in a page | The page's `MFEErrorBoundary` (the shell's frame keeps working) |
| The remote cannot load | The shell's `RemoteBoundary`; the rest of the shell keeps working |

Full table: [LLD §11](./docs/lld/mfe-tender-lld.md#11-failure-handling).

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

The standalone page is at **http://localhost:5003**. You land on `/tenders`. There is no session, so the banner says changes last until reload, and theme and tender writes are dropped. The dev server serves `config/runtime.local.json` as `/config/runtime.json`, so logout goes to the local web-shell (`http://localhost:5001`).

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
| Documents | Open `/tenders/tnd-1001/documents`, choose Upload / Drag & drop and pick a file. It is added as `v1` with its SHA-256 (the bytes go nowhere) |
| Bid decision | Open `…/risk`, choose Bid, No-Bid or Reject, give a rationale and submit. The decider is the signed-in user; signed out, the decision lasts until reload |
| SPA rule | Against the image: `/api/x`, `/.env` and `/missing.css` are 404; `/tenders/ref.2026` is the page |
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
| `npm test` | Vitest once (unit, integration, e2e) |
| `npm run test-unit` | `test/unit` |
| `npm run test-integration` | `test/integration` (builds the remote into a temp directory) |
| `npm run test-e2e` | `test/e2e` |
| `npm run test-contract` | `test/contract`: the Workflow and IAM adapters against the SHA-256-pinned Swagger; `npm run contracts:check` compares `../docs` with the pin, `contracts:pin` re-pins |
| `npm run budget` | Gzip budget over `dist/` after a build: entry 230 KB, total JS+CSS 340 KB (with the lazy bpmn-js chunk), largest file 85 KB, images 160 KB |
| `npm run metrics-check` | The metrics match [docs/observability.md](./docs/observability.md) |
| `npm run rules-check` / `dashboards-check` | promtool over `monitoring/prometheus` (syntax and alert unit tests) and the dashboard's PromQL (Docker) |
| `npm run metrics:inventory` | The metrics unit tests |
| `npm run test-browser` | Playwright against the production standalone build ([test/browser/README.md](./test/browser/README.md)). Build first |
| `npm run test-smoke` | The smoke suite against `SMOKE_BASE_URL` ([test/smoke/README.md](./test/smoke/README.md)) |
| `npm run test:coverage` | Vitest with the v8 report |
| `npm run test:ci` | Coverage plus the 95% gate (`.github/scripts/coverage-gate.mjs`) |
| `npm run hooks:install` | Copy `.githooks/pre-commit` into `.git/hooks` |

### Run one test file

```bash
npx vitest run test/e2e/app-flows.test.tsx
npx vitest run test/unit/domain/tender-rules.test.ts
```

---

## Running inside web-shell locally

The standalone page (`npm run dev`) is anonymous: no permissions, no stored edits, no metrics. To see the remote as users will, signed in with permissions, step-up and storage, run it inside a local web-shell.

### How the pieces fit

```
browser ── http://localhost:5001/t/bcbp/tenders ──▶ web-shell dev server (signed in through local Keycloak :8080)
                                                     │  /remotes/manifest.json = config/remotes.local.json
                                                     ▼
                         tenders entry  http://localhost:5003/remoteEntry.js  ◀── this repo's npm run dev
```

### Step 1 — Start web-shell (v0.5.0 or later)

```bash
cd ../web-shell
export NODE_AUTH_TOKEN=$(gh auth token)
npm ci
npm run keycloak:setup   # local Keycloak on :8080, seeds a user and prints its email
npm run dev              # http://localhost:5001
```

web-shell's dev server stubs the platform APIs: any sign-in email resolves to realm `tenant-bcbp`, the workspace slug is `bcbp`, and the roles are `member` and `tenant_owner` (so update and delete are granted). `POST /otel/*` answers 204 and drops the data.

### Step 2 — Start this remote

```bash
npm run dev              # http://localhost:5003, serves remoteEntry.js with CORS *, no HMR
```

### Step 3 — Sign in and open the tenders route

Open http://localhost:5001, sign in with the seeded user, then go to http://localhost:5001/t/bcbp/tenders. Open a tender (`tnd-1001`) and try a write: record a bid decision on Risk & Bid, add a grant on Access, upload a file on Documents.

### Step 4 — Inspect what the remote did

| What | Where |
|---|---|
| Stored edits | DevTools → Application → Local storage → the SDK's keys for `tenders` (`tender.patches`, `tender.lists`) |
| Unsent drafts across a redirect | DevTools → Session storage (`draft.…`) |
| Metric points | DevTools → Network → the shell's requests to `/otel/…` (the stub answers 204 and drops them; the payloads carry `tender_management_tenders_*`) |
| Logs | The console: the SDK logger writes `warn` and `error` while logging is off |

### Step 5 — Try the other paths

| Path | How |
|---|---|
| Read-only user | Restart web-shell with `DEV_ROLES=member npm run dev`: no write controls render |
| Remote down | Stop this dev server: `/t/bcbp/tenders` shows the shell's boundary error, the rest of the shell keeps running |
| Another tab | Record a bid decision in one tab, then switch to a second tab already open on that tender's Risk & Bid: the decision shows once the tab is visible (patches are re-read on `visibilitychange`; an edited list is read when its screen mounts) |

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `/t/bcbp/tenders` shows the boundary error | This dev server is not running, or not on port 5003 | `npm run dev` here (`strictPort`; free the port) |
| `Shared module … doesn't exist in shared scope` | web-shell and this remote are on different platform package versions | Both on `1.0.0-alpha.11` (`npm ci` in both) |
| No write controls although signed in | `DEV_ROLES` without `tender_admin`, `tenant_admin` or `tenant_owner`, or a read-only tenant | Restart web-shell without `DEV_ROLES`, or with one of those roles |
| A navigation from the shell into `/tenders/…` does not change the page | The two routers do not share navigation (LLD §15 item 13) | Reload; tracked as an open item |
| Edits gone after reload | Opened standalone (`:5003`), where the SDK refuses anonymous writes | Use the shell at `:5001` |

---

## Testing

| Layer | Path | What it exercises |
|---|---|---|
| Unit | `test/unit/<area>/` | One area of `src/` per folder: domain rules, use cases, adapters, pages, components, theme, i18n, metrics, architecture, SDK rules, docs diagrams. See [test/README.md](./test/README.md) |
| Integration | `test/integration/` | The built remote, loaded the way web-shell loads it (`remoteEntry.js`, share scope, `./App`) |
| Metrics-check | `test/unit/metrics/metrics-check.test.ts` | `.github/scripts/metrics-check.mjs` against the SDK. `npm test` runs it |
| Monitoring | `test/unit/monitoring/` | Rules, SLOs and the dashboard use only this remote's metrics, labels and values; alerts have runbooks; SLO objectives = alert thresholds. promtool is `npm run rules-check` |
| End to end | `test/e2e/` | The list, intake, workspace navigation and the standalone redirect, with `<App />` in `MemoryRouter` or alone |
| Smoke | `test/smoke/` | `npm run test-smoke` against the image (CI) or a deployment: the SPA rule (routes, 404 paths, dotted routes), CORS and CORP on `remoteEntry.js`, root-absolute scripts, manifest integrity, the SDK-validated runtime file, document security headers. See [test/smoke/README.md](./test/smoke/README.md) |
| Browser | `test/browser/` | `npm run test-browser` after a build: the production standalone build in Chromium, Firefox and WebKit, served with the document policy and nginx's SPA rule, with axe WCAG 2.1 AA in light and dark. See [test/browser/README.md](./test/browser/README.md) |

Vitest uses happy-dom at `http://localhost:5003/` and Testing Library. `vitest.config.ts` does not load Rsbuild. DOM tests start a fresh SDK and clear tender edits (`test/setup.ts`). A file marked `// @vitest-environment node` skips that. No suite calls a tenders API.

### Canonical tests

- **`test/e2e/app-flows.test.tsx`** — the list, intake, workspace navigation, and `/` redirecting to `/tenders`.
- **`test/e2e/workspace-actions.test.tsx`** — commands that change the open tender through the fixture.
- **`test/unit/domain/rule-paths.test.ts`** — every `plan*` rule, both what it accepts and what it refuses.
- **`test/unit/tender/code-labels.test.tsx`** — every stored code is shown through the catalogue.
- **`test/unit/i18n/catalog.test.ts`** — every catalogue key is used, prefixed, and present.
- **`test/unit/sdk/dependency-rules.test.ts`** — no reimplemented SDK.
- **`test/unit/architecture/layer-rules.test.ts`**, **`test/unit/architecture/arch-lint.test.ts`** — every layer rule and architecture rule fires.
- **`test/unit/app/runtime-config-files.test.ts`** — the shipped and the dev `runtime.json` pass the SDK schema.
- **`test/unit/metrics/metrics-check.test.ts`** — the metrics-check script finds literal meters and reports the SDK's verdict.
- **`test/unit/sdk/no-sdk-duplicates.test.ts`** and **`test/unit/i18n/tender-text.test.ts`** — no copied SDK export name, and no hard-coded user-facing text.
- **`test/smoke/deployment.test.ts`** — what nginx must serve.
- **`test/browser/tenders.spec.ts`** — the production standalone build in a real browser.

### Coverage

`npm run test:ci` fails when statements, branches, functions, or lines fall below **95%**. Every file under `src/domain/` must also stay above **95%** on all four metrics (`DOMAIN_COVERAGE_THRESHOLD`). Coverage includes `src/**/*.{ts,tsx}` and excludes declaration files and CSS. Tests live in `test/`, outside that include. `COVERAGE_THRESHOLD` overrides the gate locally. CI does not set it.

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
| `BUILD_VERSION` | `package.json` `version` | Recorded on the build. A release build uses the tag (`release.yml`) |
| `NODE_AUTH_TOKEN` | — | `npm ci` only, and the image build secret `npm_token` |

The image takes `BUILD_VERSION` and `SOURCE_DATE_EPOCH` as build args. Nothing environment-specific: each deployment mounts its own `/config/runtime.json` (`environment`, `auth.signInUrl`).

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
| **Remote code** | The shell executes `./App` in the shell origin. `remoteEntry.js` is pinned by `integrity` outside local, dev and test |
| **CSP** | The standalone image sends `script-src 'self'` and `font-src 'self'` on the document (self-hosted Inter, no inline script or style). No Trusted Types policy. Inside the shell, the shell's CSP applies |
| **Source maps** | Hidden at build, deleted from the image, `404` if requested. A release keeps `sourcemaps-<tag>` as a workflow artifact |
| **Fixture data** | Names and emails in `src/infrastructure/api/tender-fixtures.ts` are sample rows |
| **Permissions** | UI hints (`Can`, `useReadOnly`). The bid decision and every access change also need a fresh MFA login (`useStepUp`). Standalone is anonymous. The gateway still decides |
| **Audit fields** | The bid decider, grantor, restrictor and a decision's `recordedBy` are the signed-in user, never typed text |
| **Uploads** | A chosen file is hashed in the browser (Web Crypto). Its bytes are not sent anywhere: there is no upload API |
| **Image** | nginx runs as uid 101 over root-owned files it cannot rewrite. Dotfiles and the platform's pass-through prefixes are 404. The registry token is a BuildKit secret and never lands in a layer |
| **Reporting** | [SECURITY.md](./.github/SECURITY.md). Email vijay@bcbpsolutions.com with subject `[mfe-tender]` |

---

## Observability

The shell starts telemetry for the page. This remote adds six Tier 3 metrics: screen loads and R&G calls (the availability and latency SLIs of each) and workflow usage. Names, labels, SLOs, rules, alerts and the dashboard are in [docs/observability.md](./docs/observability.md) and `monitoring/`.

**Identity when the shell has loaded it.** `domain` `tender_management` (the shell manifest's `ownerDomain`), `service` `tenders`. `getServiceMeter` refuses any other owner. The standalone page's `initializeCore` identity is `mfe-tender` / `portal`, and it records no metrics.

### Metrics

- **Tier 1 — `platform_web_*`:** the SDK, labelled `mfe="tenders"`, once governance ratifies them. This remote does not create them.
- **Tier 2 — `tender_management_*`:** none. A shared name needs a registry change first.
- **Tier 3 — `tender_management_tenders_*`:** `loads_total{resource,outcome}` and `load_duration_seconds{resource,outcome}` (SLOs: 99.5% of loads succeed, 95% of successful loads under 2 s), `actions_total{action,outcome}` and `step_up_required_total{action}`.

`npm run metrics-check` creates them against the SDK and checks the inventory. `validate-metrics.yml` runs gincommon's `metricslint check -strict`. `monitoring/` holds the Prometheus rules (`npm run rules-check`), the SLOs and the Grafana dashboard (`npm run dashboards-check`); `test/unit/monitoring` keeps them on the metric contract.

### Alerts and dashboards

`monitoring/` holds what the platform's Prometheus and Grafana load; `npm run rules-check` and `npm run dashboards-check` run promtool over it in CI, and `test/unit/monitoring` keeps it on the metric contract.

| Asset | File | What |
|---|---|---|
| SLOs | `monitoring/slo/tenders.slo.yml` (Sloth) | 99.5% of loads succeed; 95% of successful loads under 2 s; 28 days |
| Recording rules and alerts | `monitoring/prometheus/tenders.rules.yml` (+ `tenders.rules.test.yml`) | SLI rules over 5m–6h windows; `TenderLoadErrorBudgetBurnFast`, `TenderLoadErrorBudgetBurnSlow`, `TenderLoadsSlow`, each with a traffic guard |
| Dashboard | `monitoring/grafana/tenders.json` (uid `mfe-tender`) | Loads, latency, actions, step-up, by resource and action |
| Runbooks | [docs/observability.md § Runbooks](./docs/observability.md#runbooks) | One per alert, plus "the metrics gate is red" and "production shows no tender metrics" |

### Tracing and logs

Tracing and log export are the shell's (`/otel`); this remote does not call `initializeTracing`. Pages name themselves by route template (`useRouteTemplate`), so a span never carries a workspace slug or tender id. Logs go through the SDK's `getLogger({ mfe: 'tenders' })`: `warn` `tender data failed to load` (with the error, once per failure), `warn` `tender metrics disabled` (once per cause), and the standalone page's runtime-config warning. Render errors go through `MFEErrorBoundary` (`mfe="tenders"`). No token, credential or personal field is logged.

---

## Deployment

A tag publishes a signed image and a GitHub Release. Nothing in this repository deploys it.

### Container image

`ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`: nginx on 8080 as uid 101, serving root-owned files. A push to `main` publishes `main` and `sha-<short>` tags (Cosign-signed); a Git tag `vX.Y.Z` publishes `X.Y.Z`, `X.Y`, `X` and `latest` after Trivy, the SBOM, provenance and the signature pass. Tags, Cosign verify and how to cut a release: [VERSIONING.md](./VERSIONING.md), [docs/runbook-release.md](./docs/runbook-release.md).

### Pairing with web-shell

| Rule | Why |
|---|---|
| Deploy with web-shell `v0.5.0` or later | Earlier shells have no tenders route (`/tenders` redirects to the dashboard) |
| Same platform packages (`1.0.0-alpha.11`) | The container global and the shared ranges come from that version; on an upgrade the shell deploys first and this remote never runs ahead of it |
| The manifest entry from the same release | `integrity` must match the `remoteEntry.js` served; `ownerDomain: tender_management` or the metrics stay silent |
| Same-origin in production | The shell's CSP is `script-src 'self'`: serve the remote under `/remotes/tenders/` (ingress until CloudFront) |

### Per environment

| Concern | Where |
|---|---|
| Shell manifest | `/remotes/manifest.json` with `tenders` (absolute entry, integrity, `ownerDomain: tender_management`) |
| Standalone page | A mounted `/config/runtime.json` naming its `environment` and `auth.signInUrl` |
| Deploy check | `SMOKE_BASE_URL=https://<host> SMOKE_MODE=live ENVIRONMENT=<target> npm run test-smoke` |

### Rollback

Redeploy the previous image and restore the previous manifest entry (its `integrity` belongs to that build). `index.html`, `runtime.json` and `remoteEntry.js` are `no-cache`, so it takes effect on the next load; hashed chunks are immutable and stay valid for any build that references them.

---

## CI

Six workflow files, nine `ci.yml` jobs. Markdown-only pushes do not run `ci.yml`. Job order and the failure runbooks are in [docs/pipeline](docs/pipeline/README.md).

Every `npm ci` reads `@bcbp-solutions-fzc-llc/*` from GitHub Packages with `GITHUB_TOKEN` (`packages: read`). This repository needs read access on each package's page: Package settings → Manage Actions access → Add repository.

- **`ci.yml`** — orchestrator. `validate-test.yml`, `validate-quality.yml`, `validate-metrics.yml` and `validate-dependencies.yml` run in parallel with `build-image` (Hadolint, then a Buildx cache build). Trivy and the smoke job follow the image build; the smoke job sets up Node, runs `npm ci`, then `smoke-tests.sh` (size, startup gate, then `test/smoke`). `browser` runs the standalone production build in Chromium, Firefox and WebKit and gates the image push. Pull requests get a status comment, failures included. A push to `main` or `master` also pushes `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`, tagged with the branch name and `sha-<short>`, and Cosign-signs that digest.
- **`validate-test.yml`** — `npm ci`, `npm run test:coverage`, the 95% coverage gate, `npm run build`, then the bundle budget (`npm run budget`).
- **`validate-quality.yml`** — ESLint (`--max-warnings 0`), `npm run arch-lint`, `npm run metrics-check` and `npm run typecheck`. Workflow files must use literal operators and LF line endings, `Dockerfile` `FROM` lines must be digest-pinned, `.dockerignore` must exist, and `npm audit --omit=dev --audit-level=high` must pass.
- **`validate-dependencies.yml`** — OWASP Dependency-Check 12.1.3 on `package-lock.json` (production dependencies), blocking at CVSS 7. Suppressions only in `config/dependency-check-suppressions.xml`. It needs the `NVD_API_KEY` secret.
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

Two stages, both digest-pinned: `node:26-bookworm` runs `npm ci` and `npm run build`, then deletes the source maps; `nginxinc/nginx-unprivileged:1.31-alpine` upgrades its Alpine packages (`apk upgrade`, so Trivy stays green) and serves `/usr/share/nginx/html` as uid 101. The CI smoke job fails the image above 200 MB, requires `/healthz` and a document that contains `id="app"`, checks the container global, fails when the image contains a `.map` file, and then runs `npm run test-smoke`. Locally, after the `docker run` above: `SMOKE_BASE_URL=http://127.0.0.1:18080 npm run test-smoke`.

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
{ "tenders": { "entry": "https://<tenders-host>/remoteEntry.js", "version": "0.1.0", "ownerDomain": "tender_management", "integrity": "sha384-…" } }
```

`integrity` is the value in this build's `remote-manifest-entry.json`. `ownerDomain` must be `tender_management` or the counters do not register. The file the image writes already records `tender_management`.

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
| A tenders API, an upload API and durable tender writes | Not in this repository. The fixture adapter is the stand-in ([LLD §15](./docs/lld/mfe-tender-lld.md#15-open-items)) |
| Loading other remotes | This remote does not |
| Cluster deploy, Helm | An operator rolls the image and the shell manifest |
| `platform-design-system` | `src/presentation/components/` stays until that package exists |
| Roles and the role → permission map | IAM and web-shell `src/domain/rules/permissions.ts` |
| Uploading file bytes, parsing, translation | Not built: no upload or document API (only the name and SHA-256 are kept) |
| Tracing and log export, Tier 1 browser metrics | The SDK, started by the shell |
| Theme and CSS ownership when embedded | Open with web-shell (LLD §15 item 7) |

---

## Contributing

Setup, how to extend the remote, the test gate, and the pull request checklist are in [CONTRIBUTING.md](./CONTRIBUTING.md).

## Related documents

| Document | Description |
|---|---|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Layers, bootstrap, routing, storage, cache, metrics, the image, and the threat notes |
| [docs/lld/mfe-tender-lld.md](./docs/lld/mfe-tender-lld.md) | The runtime contract, SDK usage, domain model and rules, flows, failure handling, build and release, open items (§15) |
| [docs/README.md](./docs/README.md) | Diagrams, the pipeline, and the runbooks |
| [docs/adr/README.md](./docs/adr/README.md) | Constitution decisions: the SDK, state, catalogues, and waiting for an API |
| [docs/observability.md](./docs/observability.md) | The Tier 3 metrics, their labels, the SLOs, rules, alerts and dashboard in `monitoring/`, the CI gates and runbooks |
| [docs/pipeline/README.md](./docs/pipeline/README.md) | Job order for CI and release |
| [docs/runbook-release.md](./docs/runbook-release.md), [runbook-image-scan.md](./docs/runbook-image-scan.md), [runbook-coverage-gate.md](./docs/runbook-coverage-gate.md) | A tag that does not publish, a red image job, a red coverage job |
| [test/browser/README.md](./test/browser/README.md), [test/smoke/README.md](./test/smoke/README.md) | The browser suite and the smoke suite |
| [VERSIONING.md](./VERSIONING.md) | SemVer rules, image tags, Cosign verify, how to cut a release |
| [CHANGELOG.md](./CHANGELOG.md) | `0.1.0` (the first release), what has changed since under `[Unreleased]`, the known gaps |
| [SECURITY.md](./.github/SECURITY.md) | How to report a vulnerability |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Local setup, extension rules, tests, and the pull request checklist |
| [.github/pull_request_template.md](./.github/pull_request_template.md) | What a pull request needs, including `npm run test:ci` |
| [.claude/CLAUDE.md](./.claude/CLAUDE.md) | Top-level guidance for Claude Code in this repo: the critical rules |
| [.claude/architecture.md](./.claude/architecture.md) | Directory map, layers and components, the SDK map, build, access |
| [.claude/api-reference.md](./.claude/api-reference.md) | `./App`, routes, the `TenderRepository` port, rules, use cases, hooks, test fixtures |
| [.claude/request-flows.md](./.claude/request-flows.md) | Embedded mount, standalone, read, command, intake, bid decision, documents, step-up, logout, metrics |
| [.claude/wire-contracts.md](./.claude/wire-contracts.md) | Container and share scope, storage keys, runtime config, metrics, nginx paths, headers |
| [.claude/operations.md](./.claude/operations.md) | Commands, CI jobs, release steps, the image, platform upgrades, Claude Code settings |

---

## License / ownership

BCBP Solutions FZC LLC — internal platform remote. Not for external distribution.
