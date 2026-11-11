# mfe-tender — Low-Level Design

## Tender Management SaaS Platform — Tenders Remote (`tenders`)

| | |
|---|---|
| Repository | `BCBP-SOLUTIONS-FZC-LLC/mfe-tender` (private) |
| Deliverables | Container image `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender` and, from the first tag, the release `dist` tarball. `package.json` is private (`0.0.0`); nothing is published to npm |
| Version | `0.1.0`, the first release (2026-11-11; [CHANGELOG.md](../../CHANGELOG.md)), prepared on `release/v0.1.0`; the `v0.1.0` tag is pushed after that pull request merges. SemVer rules and the runtime contract in [VERSIONING.md](../../VERSIONING.md) |
| Host | `web-shell`, which mounts this remote at `/t/<slug>/tenders/*` from [web-shell `v0.4.0`](https://github.com/BCBP-SOLUTIONS-FZC-LLC/web-shell/releases/tag/v0.4.0) (2026-11-11, SDK `1.0.0-alpha.6`), its first release with the route (PR #67): `RemoteBoundary remote="tenders"`, no props, `ownerDomain: tender_management`. web-shell `v0.3.0` has no tenders route (`/tenders` redirects to the dashboard). §15 item 2 |
| Platform SDK | `@bcbp-solutions-fzc-llc/frontend-sdk` `1.0.0-alpha.6` (peer `^1.0.0-alpha.6`, provided by the shell); `webpack-preset` and `eslint-plugin` `1.0.0-alpha.6` (§12) |
| Runtime | React 19, React Router 7, Tailwind 4 + daisyUI 5; built with Rsbuild 2 (Rspack); served by nginx 1.31 on port 8080 |
| Narrative | [ARCHITECTURE.md](../../ARCHITECTURE.md): 14 diagrams, the remote load, read, write, step-up and telemetry flows, authorization, concurrency, failure domains, invariants, review-driven decisions. [README.md](../../README.md): the screens and actions catalogue, integration, running inside web-shell locally. [CONTRIBUTING.md](../../CONTRIBUTING.md): how to add a rule, an action, a step-up action, a dependency update |
| Sibling | [mfe-dashboard's LLD](../../../mfe-dashboard/docs/lld/mfe-dashboard-lld.md), whose structure this document follows |

### Revision history

| Version | Date | Change |
|---|---|---|
| 1.5 | 2026-11-11 | Release `0.1.0` prepared (Version row, §15 #3); the tag follows the release pull request |
| 1.4 | 2026-11-11 | Dependency update (PR #8): `@playwright/test` 1.65.0 with its CI container, `dependency-cruiser` 18.7.2, the `node` builder digest, four Actions (§12.2, §12.5). Documentation to iam-org-membership's depth: the Narrative row points at the new ARCHITECTURE flows, the README catalogue and CONTRIBUTING; §7 links each flow's diagram. §15 #9 adds the unchecked `package.json` version; new #14 (macOS WebKit flake under Playwright 1.65) |
| 1.3 | 2026-11-11 | web-shell `v0.4.0` released, its first release with the tenders route: Host line, §15 #2 (now deployment and mfe-tender's first release) and #8 name the release instead of PR #67 |
| 1.2 | 2026-11-11 | web-shell PR #67 merged into its `main` as `9b62254`, unreleased (Host line, §15 #2 and #8) |
| 1.1 | 2026-11-11 | web-shell PR #67 adds the `/t/<slug>/tenders/*` route (Host line, §15 #2; role map path §2.2). §4.4 and §7.1 corrected: `react-router-dom` is not shared, so inside web-shell the remote runs its own `BrowserRouter` (it never uses the host's router). New open item 13 (navigation between the two routers); §15 #7 and #8 cross-reference web-shell LLD §15 #18. Runtime image `apk upgrade` (§12.3) |
| 1.0 | 2026-11-11 | First LLD, written from the `tender-constitution-migration` tree. It covers the constitution layers, injected adapters (ADR 0004, 0005), platform packages alpha.6 and build once, deploy everywhere. It includes the 2026-11-11 production-readiness fixes: the saved bid decision, step-up on every access change, intake guards, rules moved out of pages, real file upload with SHA-256, translated stored codes, and the edit cache that reloads when the tab is shown. It also includes the nginx SPA rule and pipeline alignment with mfe-dashboard |

### Table of Contents

1. [Document Overview](#1-document-overview)
2. [Responsibilities and Boundaries](#2-responsibilities-and-boundaries)
3. [Architecture and Source Layout](#3-architecture-and-source-layout)
4. [Runtime Contract with the Shell](#4-runtime-contract-with-the-shell)
5. [Platform SDK Usage](#5-platform-sdk-usage)
6. [Domain Model](#6-domain-model)
7. [Key Flows](#7-key-flows)
8. [Authorization (UI hints)](#8-authorization-ui-hints)
9. [i18n](#9-i18n)
10. [State and Storage](#10-state-and-storage)
11. [Failure Handling](#11-failure-handling)
12. [Build, Image, Configuration and Release](#12-build-image-configuration-and-release)
13. [Security](#13-security)
14. [Testing](#14-testing)
15. [Open Items](#15-open-items)

---

## 1. Document Overview

This LLD records how the remote is built and what it promises its host: the exposed module and its props, routes, shared modules, the SDK APIs it depends on, the domain rules and data it shows, and how it fails. Where this document and the code disagree, the code is right and this document has a bug.

The remote has no backend of its own yet. Tender rows, registers (documents, key information, risks, stages, deliverables, gaps, clarifications, decisions, submission, access, activity) and intake packages are fixtures in `src/infrastructure/api/tender-fixtures.ts`, behind the `TenderRepository` port. Signed-in edits are saved in SDK storage for the workspace. That is not a backend. §15 lists what replaces it.

## 2. Responsibilities and Boundaries

### 2.1 In scope

| Concern | Where |
|---|---|
| C1 tender list: search, saved views, filters drawer, paging, selection | `src/presentation/pages/TenderListPage.tsx` |
| C2 intake inbox: classify, accept, reject | `src/presentation/pages/IntakeInboxPage.tsx` |
| C3–C8, C12–C17 tender workspace: overview, documents, key information, risk and bid/no-bid, stages, deliverables, gaps, clarifications, decisions, submission, restriction and access, activity | `src/presentation/pages/tender/*Page.tsx`, `src/app/layouts/TenderWorkspaceLayout.tsx` |
| Chrome inside the remote: sidebar, search, theme picker, language and profile dialogs, user menu, logout, signed-out banner | `src/app/layouts/AppShellLayout.tsx`, `src/presentation/components/` |
| Business rules (`plan*`), use cases, the `TenderRepository` and `TenderTelemetry` ports | `src/domain/`, `src/application/` |
| Routing under the shell's workspace prefix, and standalone | `src/app/routes/index.tsx` |
| The `tenders` message catalogue | `src/infrastructure/configuration/messages.ts`, `locales/en.json`, `locales/en/<screen>.json` |
| Tier 3 metrics `tender_management_tenders_*`, their SLOs, rules and dashboard | `src/infrastructure/telemetry/metrics.ts`, `docs/observability.md`, `monitoring/` |
| Static hosting of `remoteEntry.js`, chunks and the standalone page | `nginx/`, `Dockerfile` |

Drafting screens C9–C11 are a separate remote; Deliverables links away to it.

### 2.2 Out of scope (owned elsewhere)

| Concern | Owner |
|---|---|
| Sign-in, MFA, tokens, session, sign-out, workspace slug and switch | Platform SDK `/auth` in web-shell (Keycloak) |
| Which roles a user has; whether an action is allowed | IAM and the backend services; the gateway authorises every request |
| Role → UI permission map | web-shell `src/domain/rules/permissions.ts` |
| Permission checks, storage, formatting, messages, data loading, route templates, step-up | Platform SDK. This repo uses them and must not reimplement them (§5) |
| A tenders API and durable writes | Not built yet (§15 item 1) |
| The remote manifest (`/remotes/manifest.json`), SRI enforcement, kill switch, loading the container | web-shell and SDK `/mfe` (`loadRemote`) |
| Tier 1 browser metrics, telemetry export (`/otel`), the boundary around the remote | SDK and web-shell (`RemoteBoundary`) |
| Hosting in an environment (CloudFront / S3 path) | Platform deployment. This repo ships an image and a tarball only |

## 3. Architecture and Source Layout

The Frontend Architecture Constitution's layers (ADR [0004](../adr/0004-incremental-structure-migration.md), [0005](../adr/0005-complete-tree-and-inject-adapters.md)). The brackets show the import directions each folder may use:

```
src/
├── App.tsx                           federation expose ./App: re-exports app/routes (default App, workspaceBasename)
├── app/                              composition root (may import every layer)
│   ├── routes/index.tsx              routes, basename, TenderServicesProvider with the composition root's services
│   ├── providers/composition.ts      tenderServices: the fixture repository and the metrics telemetry (the only wiring point)
│   ├── bootstrap/                    main.tsx (standalone entry), standalone.ts (runtime config, identity), remote.ts (empty entry)
│   └── layouts/                      AppShellLayout (chrome, MFEErrorBoundary per page), TenderWorkspaceLayout (tab bar, tender),
│                                     appShellContext (outlet context: search)
├── presentation/                     UI (application, domain as types, shared)
│   ├── pages/                        TenderListPage, IntakeInboxPage, tender/<Screen>Page.tsx (12 workspace tabs)
│   ├── components/                   ui.tsx (controls, formatDate/formatWhen, LoadFailed), BrandLogo, NavIcons, ThemePicker
│   └── features/tender/              services.tsx (TenderServicesProvider, useTenderRepository, useTenderTelemetry,
│                                     useTenderPatches), useTenderData.ts (loads via useApi), useTenderAccess.tsx (UpdateOnly, DeleteOnly)
├── application/                      use cases, no React, browser or SDK runtime (domain)
│   ├── queries/tender-queries.ts     list*, getTender, getSubmission, loadStoredIntake, storeIntake (copies, never fixture rows)
│   ├── commands/tender-commands.ts   assignWorkflow, reassignOwner, recordOutcome, withdrawTender, restrictTender,
│   │                                 recordBidDecision (rule, then savePatch), and the plan* rules pages call for list edits
│   └── use-cases/tender.ts           the barrel pages import
├── domain/                           pure TypeScript (nothing of ours)
│   ├── entities/tender.ts            TenderListItem, TenderDetail, IntakeItem, KtiField, TenderDocument, RiskItem, StageWorkflow,
│   │                                 DeliverableItem, GapItem, ClarificationItem, DecisionItem, SubmissionRecord, AccessGrant,
│   │                                 ActivityItem, BidChoice
│   ├── value-objects/tender-patch.ts TenderPatch: the TenderDetail fields an edit may change
│   ├── rules/tender-rules.ts         plan* (§6.3)
│   ├── events/tender-events.ts       TENDER_ACTIONS, ACTION_OUTCOMES, STEP_UP_ACTIONS, LOAD_RESOURCES, LOAD_OUTCOMES, TenderTelemetry
│   └── repositories/                 TenderRepository (the port)
├── infrastructure/                   implementations (domain, shared constants and utilities; no React)
│   ├── api/                          fixture-tender-repository.ts (the adapter), tender-fixtures.ts (sample rows)
│   ├── storage/tender-edits.ts       tender.patches and tender.lists in storage('tenders'); reloads when the tab is shown
│   ├── telemetry/metrics.ts          the four Tier 3 instruments; tenderTelemetry (the TenderTelemetry adapter)
│   └── configuration/                messages.ts (registerNamespace), locales/en.json, locales/en/<screen>.json
├── shared/                           depends on nothing of ours
│   ├── constants/app.ts              APP_ID = 'tenders'
│   ├── utilities/                    dates.ts (calendarDate, todayCalendarDate, addCalendarDays), files.ts (sha256Hex)
│   ├── hooks/                        useActor (useActorName, newId), useDraft, useDismiss
│   └── ui/theme/                     themeMode.ts, daisy themes, aura.css (+ WCAG ink tokens), daisyAuraBridge.css
└── assets/images/                    logos (imported; emitted as assets/<name>.<hash>.png)
```

`.dependency-cruiser.cjs` refines the layers into 13 components (`domain`, `application`, `infrastructure`, `shared-kernel`, `shared`, `components`, `features`, `pages`, `layouts`, `routes`, `composition`, `bootstrap`, `entry`). Each declares what it may depend on and which packages it may import. Named rules: no SDK storage, metrics or config in `presentation/`, no telemetry or server-state libraries, no cycles, nothing unresolvable, nothing from `test/`. `npm run arch-lint` checks the component map. `test/unit/architecture/{layers,arch-lint,layer-rules}.test.ts` prove each rule fires. `eslint.config.js` repeats the domain, application and infrastructure rules. A new folder joins a component in the same PR.

## 4. Runtime Contract with the Shell

This is the SemVer surface ([VERSIONING.md](../../VERSIONING.md)).

### 4.1 Container

| Item | Value |
|---|---|
| Container name / global | `tenders`, defined synchronously by `remoteEntry.js` as `var __platform_mfe_tenders` (the preset's `containerName('tenders')`, read by the SDK's `loadRemote`) |
| Exposed module | `./App` → `src/App.tsx`, which only re-exports `src/app/routes/index.tsx` (default `App`, named `workspaceBasename`) |
| Chunk loading | Relative to `remoteEntry.js` (the remote's public path, `assetPrefix: 'auto'`); every lazy script and stylesheet is pinned by sha384 inside `remoteEntry.js` |
| Images and fonts | Imported from `src/`, emitted under `assets/`. Never root-relative: inside web-shell `/image/…` would resolve on the shell's origin. `public/` holds only the standalone favicons and `config/runtime.json` |
| Split chunks | Async only; a split entry would make the container global a Promise, which `loadRemote` refuses |
| Manifest entry (shell side) | `"tenders": { "entry": ".../remoteEntry.js", "version", "ownerDomain": "tender_management", "integrity": "sha384-…" }`. Every build writes it to `dist/remote-manifest-entry.json` (`config/remote-manifest-entry.mjs`); the image serves it; a release attaches it. The deploy makes `entry` absolute. `ownerDomain` must be `tender_management` or the metrics do not register |

### 4.2 Shared modules

The preset's `sharedFor('remote')` offers React, React DOM, `@opentelemetry/api` and every SDK subpath as strict singletons; the build consumes only what `src/` imports:

| Share key | `requiredVersion` | Notes |
|---|---|---|
| `react`, `react/jsx-runtime` | `^19.0.0` | Strict singleton |
| `@bcbp-solutions-fzc-llc/frontend-sdk/{auth,config,i18n,logging,metrics,problem,react,storage}` | `^1.0.0-alpha.6` | `import: false`: never bundled, no fallback |

`/core` is used only by the standalone bootstrap. `react-router-dom` is **not** shared; the remote brings its own router (§4.4). `test/integration/remote-entry.test.tsx` builds the remote, loads it through a shell share scope (`init` / `get('./App')`), and checks these points:
- every share key is one the shell provides;
- no SDK code is in the bundle;
- CSS integrity holds;
- assets load from the remote's public path;
- no environment-specific value is compiled in.

### 4.3 Props

| Prop | Type | Default |
|---|---|---|
| `userLabel` | `string?` | `useCurrentUser()` email, then name, then the catalogue's `User` |
| `onLogout` | `() => void?` | `useSignOut()()` (global sign-out); when it rejects (no shell), `defaultLogout()` → `auth.signInUrl`, else the page root |

A new required prop is a MAJOR change.

### 4.4 Routes

| Mounted | Router | Paths |
|---|---|---|
| Inside web-shell (`RemoteBoundary remote="tenders"` at `/t/<slug>/tenders/*`, no props) | The remote's own `BrowserRouter`, `basename = workspaceBasename(pathname)` (`workspacePathPrefix + slugFromPath`, e.g. `/t/acme`). `react-router-dom` is not shared, so the remote's `useInRouterContext()` is false under the shell's router | `/tenders/*` under the basename; unknown paths → `/tenders` |
| A host that shares this remote's `react-router-dom` (none today) | The host's (`useInRouterContext()` true) | Relative: index, `intake`, `:tenderId/*` |
| Standalone (`npm run dev`, the image's `/`) | Same as above, no basename | `/tenders`, `/tenders/intake`, `/tenders/:tenderId[/<tab>]` |

| Screen | Path | Route template |
|---|---|---|
| C1 Tender list | index | `/t/:slug/tenders` |
| C2 Intake inbox | `intake` | `/t/:slug/tenders/intake` |
| C3 Overview | `:tenderId` | `/t/:slug/tenders/:tenderId` |
| C4 Documents, C5 Key information, C6 Risk & bid, C7 Stages, C8 Deliverables | `documents`, `key-information`, `risk`, `stages`, `deliverables` | `/t/:slug/tenders/:tenderId/<path>` |
| C12 Gaps, C13 Clarifications, C14 Decisions, C15 Submission, C16 Access, C17 Activity | `gaps`, `clarifications`, `decisions`, `submission`, `access`, `activity` | same |

Each page registers its template with `useRouteTemplate`, so telemetry names the route by template, not by slug. Dashboard and User management are plain anchors (the shell loads them).

## 5. Platform SDK Usage

The rule: anything the SDK provides is used from the SDK, through public subpaths only. These checks enforce it:
- `npm run lint` (`@bcbp-solutions-fzc-llc/eslint-plugin`: no raw storage, no deep or root SDK imports, no unsafe HTML, no identity headers, no `eval`);
- `test/unit/sdk/dependency-rules.test.ts`: no `console` in `src/`; no `new Date('YYYY-MM-DD')`; no `formatDate(calendarDate(…))`; no HTTP client; no TanStack Query, Zustand or i18next; the SDK is never a runtime dependency;
- `test/unit/sdk/no-sdk-duplicates.test.ts`: no module-level name that copies an SDK export.

| Concern | SDK API | Used in |
|---|---|---|
| Signed-in user, sign-out | `useCurrentUser`, `useSignOut` (`/react`) | `app/routes/index.tsx`, `shared/hooks/useActor.ts` |
| Workspace basename | `slugFromPath` (`/auth`), `tryGetConfig().auth.workspacePathPrefix` (`/config`) | `app/routes/index.tsx` |
| Route naming | `useRouteTemplate` (`/react`) | every page |
| Permissions, read-only tenant | `Can`, `useReadOnly` (`/react`) | `presentation/features/tender/useTenderAccess.tsx` |
| Step-up MFA | `useStepUp` (`needed`, `reauthenticate()`) | `RiskBidPage.tsx`, `AccessPage.tsx` |
| Data loading | `useApi(loader, deps)` | `presentation/features/tender/useTenderData.ts` (ADR 0002) |
| API errors | `isProblemError` (`/problem`), `problemMessage` (`/i18n`) | `useTenderData.ts`, `components/ui.tsx` (`LoadFailed`) |
| Logs | `getLogger({ mfe: 'tenders' })` | `useTenderData.ts`, `infrastructure/telemetry/metrics.ts` |
| Render errors | `MFEErrorBoundary` (`mfe="tenders"`) around each routed page (`resetKeys` = path), and around `App` standalone | `app/layouts/AppShellLayout.tsx`, `app/bootstrap/main.tsx` |
| Messages, locale | `registerNamespace`, `useT('tenders')`, `useLocale`, `setLocale` | `infrastructure/configuration/messages.ts`, components, layouts |
| Dates and numbers | `formatDate` (takes `YYYY-MM-DD` since alpha.6), `formatNumber` | `components/ui.tsx` (`formatDate`, `formatWhen`), pages |
| Per-app storage, redirect hook | `storage('tenders')`, `useBeforeAuthRedirect` | `infrastructure/storage/tender-edits.ts`, `shared/ui/theme/themeMode.ts`, `shared/hooks/useDraft.ts` |
| Standalone host page | `loadRuntimeConfig`, `initializeCore` (with the file's `environment`), `setRuntimeConfig`, `tryGetConfig` | `app/bootstrap/standalone.ts` (never in the remote) |
| Metrics | `getServiceMeter({ mfe: 'tenders' })` | `infrastructure/telemetry/metrics.ts` (through the `TenderTelemetry` port) |
| Tests | `createTestPlatform`, `mockApi`, `parseProblemResponse` | `test/fixtures/platform.ts`, `test/fixtures/problem.ts`, `test/setup.ts` |

**Our own helpers, each with no SDK counterpart:**

| Helper | Why it is ours |
|---|---|
| `workspaceBasename` | Composes `slugFromPath` and `workspacePathPrefix` |
| `calendarDate`, `todayCalendarDate`, `addCalendarDays` | Day arithmetic and the local calendar day; the SDK has no day-difference API |
| `relativeTime` and the deadline helpers | The SDK has no relative-time API |
| `useDismiss` | Popup behaviour; mfe-dashboard's hook |
| `useDraft` | Built on `useBeforeAuthRedirect` |
| `sha256Hex` | Web Crypto |
| `newId` | Row ids, not request ids |
| The theme helpers | Theme handling, stored through the SDK's `storage()` |
| `defaultLogout` | `location.assign` to the sign-in page, which is another origin; the SDK's `navigate` is same-origin only |

Standalone, with no shell, every SDK API answers with its anonymous defaults: no user, deny all, the default locale, and `storage()` refuses writes. The standalone page sets the page identity and runtime config itself (§7.2).

## 6. Domain Model

### 6.1 Types (`src/domain/entities/tender.ts`)

| Type | Fields / values |
|---|---|
| `TenderListItem` | `id`, `reference`, `title`, `client`, `lifecycleState` (`Intake` … `Withdrawn`), `stageState`, `stageName`, `stageProgress`, `submissionDeadline` (`YYYY-MM-DD`), `ownerDepartment`, `restricted`, `lastActivity` (instant), `assignedTo` |
| `TenderDetail` | The list row plus counts, evidence, `advisoryOutcome?` (`BID`/`NO-BID`/`REJECT`), `advisoryConfidence?`, `restrictedAt?`/`restrictedBy?`, `workflowName?`, `bidDecision?` (`BidChoice`), `bidRationale?`, `bidDecidedBy?`, `bidDecidedAt?`, `userTasks`, `timeline`, `ktiHighlights` |
| `TenderPatch` | `Partial<Pick<TenderDetail, …>>`: lifecycle, stage, restriction, owner, status label, department, workflow, the bid decision fields |
| `IntakeItem` | Package label, received time, `source` (`email`/`upload`), proposed classification and regime, confidence, documents, extraction steps, `status` (`Pending`/`Accepted`/`Rejected`) |
| `TenderDocument` | `name`, `role`, `version`, `parseStatus` (`Queued`/`Parsing`/`Indexed`/`Failed`/`Quarantined`/`Translated`), `language`, `evidenceStatus`, `sha256?`, `impacts?` |
| `ClarificationItem` | `question`, `raisingDepartment`, `round`, `issuedDate` (`YYYY-MM-DD`), `clientResponse?`, `responseStatus` (`Draft` … `Follow-up`), `linkedGap?` |
| `AccessGrant` | `user`, `level` (`View`/`Edit`/`Approve`), `grantor`, `reason`, `expiresAt` (`YYYY-MM-DD` or `Never`), `revoked?` |
| `DecisionItem` | `stage`, `decision`, `decider` (may be a board), `rationale`, `inputs`, `timestamp`, `kind?`, `recordedBy?` (the signed-in user who entered it) |
| Others | `KtiField`, `RiskItem`, `StageWorkflow`, `DeliverableItem`, `GapItem`, `SubmissionRecord`, `ActivityItem` |

Calendar dates are `YYYY-MM-DD` days. They are formatted by passing the string to the SDK's `formatDate`, and compared as day strings or through `calendarDate()`. They are never built with `new Date('YYYY-MM-DD')`, which gives the previous day west of UTC. "Today" is `todayCalendarDate()`, the local day, never `toISOString()`.

### 6.2 The repository port (`domain/repositories/tender-repository.ts`)

| Method | Contract |
|---|---|
| `listTenders()`, `getTender(id)`, `listIntake()` | Rows; `getTender` → `null` when unknown |
| `clarifications()` … `activity()` | The open tender's registers |
| `savePatch(id, patch)`, `readPatches()`, `subscribePatches(listener)` | Per-tender edits. `readPatches()` returns the same object until the next write (`useSyncExternalStore` relies on it) |
| `readRows(key)`, `saveRows(key, rows)` | An edited list for the signed-in workspace |

The fixture adapter (`infrastructure/api/fixture-tender-repository.ts`) implements it over the samples and `tender-edits.ts`. Queries return copies, so a page edit never reaches a fixture row. An HTTP adapter will replace it in `app/providers/composition.ts` alone (§15 item 1).

### 6.3 Rules (`domain/rules/tender-rules.ts`)

Pure functions. A refusable rule returns `{ ok: true, … }` or `{ ok: false, failure }`. Text is trimmed. "Today" and "now" are inputs, so a rule never reads the clock.

| Rule | Refuses | Accepts with |
|---|---|---|
| `planOwnerReassignment`, `planOutcome`, `planWithdrawal`, `planRestriction` | blank owner, outcome or reason | a `TenderPatch` |
| `planWorkflowAssignment` | — | a `TenderPatch` |
| `planBidDecision({ choice, rationale, actor, at })` | `choice-required`, `rationale-required` | the decision, `decider = actor` (the signed-in approver), and the bid patch |
| `planIntakeAcceptance`, `planIntakeRejection` | `already-decided` (not `Pending`), `fields-required` (classification/regime), `reason-required` | the updated package list |
| `planAccessGrant({ user, reason, level, expiresAt, grantor, today })`, `planGrantExpiry` | `fields-required`, `expiry-invalid` (not `YYYY-MM-DD`, or before today) | the grant / new expiry |
| `planClarification`, `planClarificationResponse`, `planClarificationAcceptance`, `planClarificationFollowUp` | `question-required`, `response-required` (accepting needs a recorded response) | the new row, the response patch, `Accepted`, the next round (`round + 1`) with the source marked `Follow-up` |
| `planWorkflowStart(stage, workflow)` | `stage-closed` (complete or abandoned), `fields-required` | binding, `In progress`, `Running` |
| `planStageOverride`, `planDeliverableAbandon`, `planGapResolution`, `planDecision` | missing assignee, reason, note or fields | the change |
| `planDocumentUpload`, `planDocumentReplacement` | `fields-required` (name, hash), `not-quarantined` | a `v1` queued document; the next version, queued, with the new hash |
| `planKtiValue`, `planKtiOutcome`, `planKtiNotApplicable`, `planKtiReextract` | — | the field change, with `correctedBy` |

`test/unit/domain/rule-paths.test.ts` pins each rule both ways. The coverage gate holds every `src/domain/` file above 95%.

### 6.4 Load states (`useTenderData.ts`)

`useTenderList()`, `useTenderDetail(id)`, `useIntakePackages()`, `useReadFixture(load)` and `useEditableList(key, load)` run the query through the SDK's `useApi`, which aborts superseded loads. `useTenderList`, `useTenderDetail` and `useIntakePackages` return `loading`, `failed`, `error` and `reload`; `useReadFixture` returns the data (or `undefined` until it settles); `useEditableList` returns `[rows, setRows]`, where `setRows` saves the list. Every load calls `telemetry.loadStarted(resource)` and finishes it once with `success` or `error`.

| Load result | Handling |
|---|---|
| SDK `ApiError` | Logged once (`warn`, `tender data failed to load`); the page shows `LoadFailed` with the problem message and Retry |
| Any other throw | Reaches the page's `MFEErrorBoundary` |

Patches are overlaid on the rows (`useTenderPatches()` = `useSyncExternalStore(repo.subscribePatches, repo.readPatches)`).

## 7. Key Flows

Each flow below has a sequence diagram in ARCHITECTURE.md: [remote load](../../ARCHITECTURE.md#remote-load-flow-inside-web-shell), [basename](../../ARCHITECTURE.md#workspace-basename-resolution), [read](../../ARCHITECTURE.md#read-flow), [write](../../ARCHITECTURE.md#write-flow), [step-up](../../ARCHITECTURE.md#step-up-flow), [telemetry](../../ARCHITECTURE.md#telemetry-event-flow).

### 7.1 Mount inside web-shell

1. The shell resolves `tenders` from its manifest. `loadRemote` injects `remoteEntry.js` (with SRI), calls `init(shareScope)` and `get('./App')`, and renders `App` inside `RemoteBoundary` at `/t/:slug/tenders/*`.
2. Importing the routes module registers the `tenders` catalogue and the CSS.
3. `react-router-dom` is not shared, so the remote's `useInRouterContext()` is false under the shell's router. `App` mounts its own `BrowserRouter` with `workspaceBasename(location.pathname)` (e.g. `/t/acme`) and routes `/tenders/*`. `TenderServicesProvider` hands presentation the composition root's repository and telemetry. The two routers share the URL but not navigation (§15 item 13).
4. Nothing here calls `initializeCore`, loads `runtime.json`, starts telemetry or signs in: the shell already did.

### 7.2 Standalone

`app/bootstrap/main.tsx` applies the stored theme and finds `#app`. It then awaits `startStandalone()`, which follows the SDK's alpha.6 order:
1. `loadRuntimeConfig({ timeoutMs: 5000 })`;
2. `initializeCore({ serviceName: 'mfe-tender', domain: 'portal', environment, buildVersion })`, where `environment` is the file's, else `local` on the dev server and `prod` in a build;
3. `setRuntimeConfig`.

Any failure is a `warn` through the SDK logger, which writes it to the console while logging is off. The page still renders, and `startStandalone` never rejects. `App` mounts inside `MFEErrorBoundary`, with its own `BrowserRouter`.

The page is anonymous:
- the signed-out banner shows;
- writes are hidden (deny all);
- SDK storage refuses writes, so an edit lasts until reload;
- metrics have no owning domain and are dropped (logged once).

### 7.3 Read and command

| Step | What happens |
|---|---|
| Read | The page calls a query through a `useTenderData` hook (§6.4) |
| Command | The page calls a command or a `plan*` rule. On refusal, the page shows the catalogue message for the failure and records `recordAction(<action>, 'failure')`; nothing is saved |
| Accepted tender change | `repo.savePatch(id, patch)` → `tender-edits.ts` replaces the in-memory patch object, writes `tender.patches`, and notifies subscribers, which re-render. The page records `recordAction(<action>, 'success')` |
| List edit | `useEditableList` saves the whole list under `tender.lists` as `<tenderId>.<key>`. A stored list wins over the fixture on the next load |

### 7.4 Intake (C2)

1. Packages load through `useIntakePackages()`. A stored `intake.packages` list wins and is marked as kept.
2. Classification and regime start from the selected package's own values, whether the list came from storage or the load.
3. Accept and Reject go through `planIntakeAcceptance` / `planIntakeRejection`. A package already decided is refused, and acceptance needs both values.
4. Each change is stored with `storeIntake`.

### 7.5 Bid decision (C6)

1. The advisory outcome and confidence show as given, or `—`; the page never pre-selects or invents one.
2. On submit, a stale login (`useStepUp().needed`) records `step_up_required_total{action="bid_decision"}` and shows a banner whose button calls `stepUp.reauthenticate()`.
3. Otherwise `recordBidDecision(repo, id, { choice, rationale, actor: useActorName(), at: now })` saves the patch. The page shows the recorded decision (choice, decider, time, rationale) from then on.

### 7.6 Access changes (C16)

1. Restricting, adding a grant, changing a grant's expiry and revoking each check `useStepUp()` first. When a fresh login is needed, the page:
   - records `step_up_required_total` (`access_restrict`, `access_grant` for a grant or an expiry change, `access_revoke`);
   - shows `access.stepUpRequired`;
   - calls `stepUp.reauthenticate()`.
2. The SDK and the shell own the MFA redirect. `useDraft` writes unsent text to session storage just before it and restores it once afterwards.
3. Expiry defaults to 90 days from today; the date input's `min` is today; `planAccessGrant` and `planGrantExpiry` refuse an earlier date.
4. Restriction cannot be reversed.

### 7.7 Documents (C4)

1. Upload and Replace open a file picker. The page reads the chosen file and hashes it in the browser (`sha256Hex`, Web Crypto).
2. Upload adds it through `planDocumentUpload`. Replace goes through `planDocumentReplacement`, for a quarantined document only.
3. A file still being read when the page goes away is dropped.

The file's bytes go nowhere: there is no upload API (§15 item 1). Only the name and hash are recorded.

### 7.8 Sign-out

The user menu's Logout calls `onLogout`:
1. the shell's prop, if it gave one;
2. else `useSignOut()` (the SDK's global sign-out, which also clears `storage()`);
3. if that rejects (no shell), `defaultLogout()`: `location.assign` to `auth.signInUrl`, else the page root.

### 7.9 Theme, keyboard and focus

| Control | Behaviour |
|---|---|
| Theme | `showAppTheme(readStoredAppTheme())` sets `data-theme` on `<html>`. A choice is stored as `appTheme` (and `themeMode` for Aura themes) |
| User menu, theme picker (`role="menu"`; picker items are `menuitemradio`) | Focus moves to the checked or first item; the arrow keys, Home and End move it; Escape returns focus to the trigger (`useDismiss`, `menu: true`) |
| Profile and language dialogs | Escape closes them |
| Filters drawer (`role="dialog"`) | Escape, the backdrop or the close button close it; Escape returns focus to the Filters button (`useDismiss`) |
| Overview "Record outcome" | The label is tied to its select |

Layout uses logical classes only (RTL-ready). Brand-coloured text uses the ink tokens. `test/browser` runs axe WCAG 2.1 AA in light and dark.

## 8. Authorization (UI hints)

All checks here are UI hints. The APIs decide.

| UI | Needs |
|---|---|
| Every screen | `read:tender` |
| Edits, intake accept/reject, owner, outcome, workflow, uploads, the clarification response field | `update:tender` and not `useReadOnly()` (`UpdateOnly`) |
| Revoke a grant, withdraw a tender, abandon a deliverable | `update:tender` and `delete:tender`, and not `useReadOnly()` (`DeleteOnly` inside `UpdateOnly`) |
| Bid decision; access restriction, grant, expiry change, revoke | Additionally a fresh MFA login (`useStepUp()`) |

Role names never appear in this repo. Roles and the role → permission map are IAM's and web-shell's.

## 9. i18n

Namespace `tenders` (`APP_ID`):
- The chrome's strings are in `locales/en.json`.
- Each screen's strings are in `locales/en/<screen>.json`, every key starting with the screen prefix (`list.`, `intake.`, `risk.`, …).
- `registerNamespace` returns English for `en*`; other locales fall back to English through the SDK.

Stored values (dropdown values, statuses, roles, workflow names, choices) stay the English code; only what is shown is translated, through a literal `t('…')` call per code. A code the catalogue does not know (a new workflow, a free-text role) shows as stored. Fixture data (names, titles, questions) is not translated.

| Test | Fails on |
|---|---|
| `test/unit/i18n/catalog.test.ts` | A missing key, an unused key, or a key without its screen prefix |
| `test/unit/i18n/tender-text.test.ts` | Hard-coded user-facing text in pages, layouts, components or `shared/` |

## 10. State and Storage

| State | Where | Lifetime |
|---|---|---|
| `tender.patches` (`{ [tenderId]: TenderPatch }`), `tender.lists` (`intake.packages`, `<tenderId>.<list>`) | SDK `storage('tenders')`, local, per workspace | Until sign-out or workspace switch (the SDK clears it). Not written while anonymous |
| In-memory copy of those two keys | `tender-edits.ts` | Read once, then again whenever the tab becomes visible (`visibilitychange`), so edits saved and clears made in another tab are picked up |
| `appTheme`, `themeMode` | SDK `storage('tenders')` | As above |
| `draft.<tenderId>.<key>`, or `draft.<key>` outside a tender | SDK session storage via `useDraft` | Written just before an SDK redirect, removed once restored |
| Search text, filters, selection, open dialogs | React state | The mount |

A fixture seeds a list only when nothing is stored, and never during render with `Date.now()`. No tokens, user data or permissions are stored. Raw browser storage is rejected by lint.

## 11. Failure Handling

| Failure | Behaviour |
|---|---|
| A rule refuses an action | Catalogue message; `actions_total{outcome="failure"}`; nothing saved |
| Step-up needed | The action is held; `step_up_required_total`; re-authentication starts (access) or a banner offers it (bid) |
| A load fails with an API error | `LoadFailed` with the problem message and Retry; logged once; `loads_total{outcome="error"}` |
| A page throws while rendering | The page's `MFEErrorBoundary` (only the page is replaced; it clears when the path changes); the sidebar still navigates |
| Unknown `:tenderId` | "Tender not found."; the list stays reachable |
| A file cannot be read | "<name> could not be read."; nothing recorded |
| Storage refuses a write (signed out) | The change lasts in memory until reload; the banner says so |
| Standalone `runtime.json` missing, invalid or slow (> 5 s) | `warn` on the console; the page renders as `prod` (`local` on the dev server); logout goes to the page root |
| The shell lacks a shared SDK subpath, or its SDK or React is out of range | `get('./App')` or the singleton check fails; the shell's `RemoteBoundary` shows its error |
| A request for a dotfile, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes`, or a missing static file | `404`, never `index.html` (§12.3) |

## 12. Build, Image, Configuration and Release

### 12.1 Build (`rsbuild.config.ts`)

`npm run build` runs `tsc` over sources and tests, empties `dist/`, builds both environments, then writes `remote-manifest-entry.json`:

| Environment | Entry | Output | SDK |
|---|---|---|---|
| `remote` | `src/app/bootstrap/remote.ts` (empty) + `pluginPlatform({ role: 'remote', name: 'tenders', exposes: { './App': './src/App.tsx' } })` | `remoteEntry.js`, chunks beside it, CSS in `assets/` | From the shell (`import: false`) |
| `standalone` | `src/app/bootstrap/main.tsx`, `index.html`, `assetPrefix: '/'` (so a nested route reloads) | `index.html`, `assets/` | Bundled |

The preset's `SdkVersionPlugin` fails the build unless the installed SDK is the preset's version, so the three platform packages move together and never ahead of web-shell. Inline scripts and styles are off (CSP). The dev server (port 5003, `strictPort`, CORS `*`) runs without HMR or live reload and serves `config/runtime.local.json` as `/config/runtime.json`. `npm run budget` holds the gzip budget: entry 230 KB, total JS+CSS 270 KB, largest file 85 KB, images 160 KB.

### 12.2 Dependencies

| Package | Version | Note |
|---|---|---|
| Node | `26` (`.nvmrc`, CI, the builder image); `engines` `>=22` | |
| `@bcbp-solutions-fzc-llc/frontend-sdk` | dev `1.0.0-alpha.6`, peer `^1.0.0-alpha.6` | web-shell's version; never a runtime dependency |
| `@bcbp-solutions-fzc-llc/webpack-preset`, `eslint-plugin` | `1.0.0-alpha.6` | Same as web-shell |
| `react-router-dom` | 7 | The remote's own router, not shared |
| `@fontsource-variable/geist`, `inter` | — | Standalone page only (`font-src 'self'`) |
| `dependency-cruiser` | `18.7.2` (exact) | `npm run arch-lint` |
| `@playwright/test` | `1.65.0` (exact), dev | `npm run test-browser` |
| `axe-core` | `^4.14.0`, dev | WCAG 2.1 AA checks in `test/browser` |
| Registry | GitHub Packages (`.npmrc`, `NODE_AUTH_TOKEN` with `read:packages`) | CI and the Docker build pass the token (BuildKit secret `npm_token`) |

### 12.3 Image

The builder is `node:26-bookworm` and the runtime is `nginxinc/nginx-unprivileged:1.31-alpine`; both are digest-pinned. The runtime stage runs `apk upgrade --no-cache`, because the pinned base lags Alpine security fixes (as mfe-dashboard). The image runs as uid 101 on port 8080.
- Source maps are deleted from the image.
- The served files are root-owned, so the nginx user can read them but not rewrite them.
- The only build args are `BUILD_VERSION` and `SOURCE_DATE_EPOCH`; nothing environment-specific.

| Path | Behaviour (`nginx/default.conf`) |
|---|---|
| `/healthz` | `200 ok` |
| `/remoteEntry.js` | `no-cache`, `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin` |
| Hashed chunks beside the entry, `/assets/*` (`^~`) | Immutable, 1 year, CORS, CORP `cross-origin`; `404` when absent |
| `*.map` (anywhere, `/assets/` included) | `404` |
| `/config/runtime.json` | `no-cache`; `404` when absent. The image ships client `tender-web`, no `environment`, no `signInUrl`; each deployment mounts its own |
| `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` (other files), any dotfile | `404` |
| A path whose last segment ends in a static-asset extension | The file, `no-cache`; `404` when absent |
| Any other path (app routes, dotted ones such as `/tenders/ref.2026` included) | `index.html` |
| Every response except the `*.map` 404 | `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`; gzip for text; no nginx version |
| The document | CSP `default-src 'self'` (script, style, font, connect `'self'`; `img-src 'self' data:`; `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Robots-Tag: noindex`, `no-cache` (`nginx/document-headers.conf`) |

The SPA rows are the platform's rule (platform-reactcommon `examples/cloudfront/spa-rewrite.js`), as in mfe-dashboard. `test/smoke` and `test/browser/server.ts` follow them.

### 12.4 Configuration

| Value | When | Default | Note |
|---|---|---|---|
| `environment` in `/config/runtime.json` | Run time, standalone only | `prod` in a build, `local` on the dev server | One build serves every environment |
| `auth.signInUrl` | Run time, standalone only | None (logout to the page root) | Absolute `https` outside local, dev and test |
| `BUILD_VERSION` | Build | `npm_package_version` | The only compiled-in value |

### 12.5 CI and release

| Workflow | What it does |
|---|---|
| `ci.yml` | Runs `validate-test` (coverage gate, build, bundle budget), `validate-quality` (lint, arch-lint, metrics-check, rules and dashboards check, typecheck, workflow hygiene, digest pins, audit) and `validate-metrics` (`metricslint`). Then `build-image`, `trivy`, `smoke`, and `browser` (Chromium, Firefox, WebKit with axe, in the digest-pinned Playwright container). `pr-summary` posts a status table. A push to `main` pushes and Cosign-signs the image |
| `release.yml` | Triggered by a tag `vX.Y.Z`. Re-validates. Packs the tarball and the manifest entry; source maps are kept as the workflow artifact `sourcemaps-<tag>`. Pushes the image by digest; Trivy; SBOM; SLSA provenance; Cosign. Only then adds the version tags and `latest`. Opens the GitHub Release |
| `changelog-check.yml` | A PR touching the remote, its dependencies, the image or the config also updates `CHANGELOG.md` |

Details: [docs/pipeline/README.md](../pipeline/README.md), [docs/runbook-release.md](../runbook-release.md). The workflows are mfe-dashboard's plus this repo's additions (metrics job, bundle budget, monitoring checks, source maps, three-engine browser job).

There is no deploy job. To deploy, copy the `tenders` object from `remote-manifest-entry.json` into the environment's manifest, with `entry` made absolute and `ownerDomain: tender_management`, alongside a web-shell on the same platform packages. The full operator procedure is [VERSIONING.md § Deploy alongside web-shell](../../VERSIONING.md#deploy-alongside-web-shell); a maintainer prepares a release with `/release X.Y.Z`.

**Dependencies.** Dependabot opens one pull request per npm, Docker or Actions update and ignores the three platform packages (they move by hand, together, at web-shell's version). Pending updates are combined into one `chore/` pull request (PR #8 replaced #3–#7). `@playwright/test` moves with the browser job's container (`mcr.microsoft.com/playwright:v<version>-noble@sha256:…`), `typescript` stays within `typescript-eslint`'s range (`<6.1.0`), and a base-image digest bump is built and scanned for `linux/amd64` ([CONTRIBUTING § Updating other dependencies](../../CONTRIBUTING.md#updating-other-dependencies)).

## 13. Security

| Item | Handling |
|---|---|
| Tokens | Never seen; the SDK holds them in memory in the shell. Lint and `dependency-rules.test.ts` reject cookies, JWT parsing and `Authorization` headers |
| Identity headers | Never set (lint `no-identity-headers`) |
| HTML injection | No `dangerouslySetInnerHTML`; all text is React-escaped |
| CSP | No inline script or style, no `eval`, no third-party origin (fonts self-hosted). `test/browser` fails on any CSP violation |
| Audit attribution | The bid decider, grantor, restrictor and the `recordedBy` of a decision are the signed-in user (`useActorName`), never typed text |
| Approver actions | Bid decision and every access change need a fresh MFA login |
| Uploaded files | Hashed in the browser; their bytes are not sent anywhere |
| Image | Digest-pinned bases, uid 101, root-owned read-only content, no source maps, Trivy, SBOM, provenance, Cosign; the shell pins `remoteEntry.js` by SRI |
| Fixture data | Sample names and emails only |

## 14. Testing

Laid out as mfe-dashboard's `test/` ([test/README.md](../../test/README.md)). The stack is Vitest 5, happy-dom and Testing Library. Every DOM test runs on a fresh `createTestPlatform` with tender edits reset (`test/setup.ts`).

| Suite | Command | Covers |
|---|---|---|
| `test/unit/<area>` | `npm run test-unit` | One area of `src/` each. The areas are `app`, `architecture`, `authz`, `domain`, `application`, `infrastructure`, `tender`, `components`, `hooks`, `theme`, `i18n`, `metrics`, `monitoring`, `sdk`, `docs` and `claude`. `tender/code-labels.test.tsx` renders every stored code |
| `test/integration` | `npm run test-integration` | The built `remoteEntry.js` loaded through a shell share scope |
| `test/e2e` | `npm run test-e2e` | User flows through the whole `App`: the list, intake, the workspace, file upload, the saved bid decision |
| `test/browser` | `npm run test-browser` (after a build) | The production standalone page in Chromium, Firefox and WebKit: journeys, nested reload, CSP violations, axe WCAG 2.1 AA in light and dark |
| `test/smoke` | `npm run test-smoke`; CI `smoke` | The image or a deployment: document, SPA rule (404 paths, dotted routes), root-absolute scripts, `remoteEntry.js` (CORS, CORP, gzip), manifest integrity, the SDK-validated runtime file, headers |

The gate is 95% on statements, branches, functions and lines, plus every `src/domain/` file above 95% (`.github/scripts/coverage-gate.mjs`). Today: 99.12% / 98.02% / 99.81% / 99.18% with 448 tests in 47 files. The image smoke run has 24 passed and 1 skipped; the browser suite has 30 passed.

## 15. Open Items

| # | Item | Owner |
|---|---|---|
| 1 | No tenders API: rows, registers and intake are fixtures, and edits live in SDK storage. When an API exists, an HTTP `TenderRepository` on the SDK's `createApiClient` replaces the fixture adapter in `app/providers/composition.ts`, and only there. Uploads need an upload API (today only the name and hash are kept) | mfe-tender, Tender Service |
| 2 | Deployment. [web-shell `v0.4.0`](https://github.com/BCBP-SOLUTIONS-FZC-LLC/web-shell/releases/tag/v0.4.0) has the `/t/:slug/tenders/*` route. What remains: mfe-tender's own first release (item 3); each environment's shell manifest needs the `tenders` entry with `ownerDomain: tender_management` (or the metrics stay silent) and, until CloudFront, an ingress route for `/remotes/tenders/`. Deploy the pair together on SDK `1.0.0-alpha.6` (web-shell `v0.4.0` or later with mfe-tender's first tag) | platform deployment, mfe-tender |
| 3 | The first release `0.1.0` is prepared (CHANGELOG section, `package.json`); the `v0.1.0` tag and `release.yml`'s GitHub Release follow the release pull request ([runbook-release](../runbook-release.md)) | mfe-tender |
| 4 | Several controls only show a message: Upload Enquiry and bulk assignment on the list, Translate and Compare on documents, Preview Steps on stages, Request generation and Open Sections (a mock deep link to Drafting) on deliverables, and Download on submission. Parse status never advances after upload. They need the document, workflow, drafting and intake services | mfe-tender, product |
| 5 | Every screen is in one chunk: no route-level lazy loading. It is within the bundle budget, but the remote could load each workspace tab on demand | mfe-tender |
| 6 | Only an English catalogue. Layout is logical (RTL-ready), but the shell must set `<html dir>`, and directional icons need a check | mfe-tender, web-shell |
| 7 | The remote ships its own Tailwind and daisyUI CSS and sets `data-theme` on `<html>`. Theme and CSS ownership when embedded need a decision with web-shell (as mfe-dashboard item 8; web-shell LLD §15 #18). `platform-design-system` does not exist yet ([ADR 0003](../adr/0003-localization-and-components.md)) | web-shell, mfe-tender, platform |
| 8 | No test loads the real `remoteEntry.js` inside the real web-shell in a browser: web-shell `v0.4.0`'s e2e for the tenders route stubs the tenders entry, and its `npm run test-contract` serves only the dashboard; `remote-entry.test.tsx` here builds the share scope itself (web-shell LLD §15 #18) | web-shell, mfe-tender |
| 9 | `validate-metrics` needs `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN`; Dependabot needs `PACKAGES_READ_TOKEN`; make `Browser tests` a required check. `release.yml` does not compare `package.json` `version` with the tag (the maintainer does, or `/release`) | repository admins, mfe-tender |
| 10 | Markdown-only pull requests get no required checks (`ci.yml` ignores `**.md`) and need an override | repository admins |
| 11 | The SLOs and burn alerts in `monitoring/` were set while the screens run on fixtures; revisit them when an API is behind the loader, and give them an owner in the platform's Prometheus/Grafana | mfe-tender, platform observability |
| 12 | Each deployment's standalone `runtime.json` must set `environment` and `auth.signInUrl` (deploy check: `SMOKE_MODE=live`) | platform deployment |
| 13 | Two routers, one URL. Inside web-shell the remote runs its own `BrowserRouter` (§4.4), which does not hear the shell's router: when web-shell changes the URL into `/tenders/…` while tenders is mounted (for example the SDK's `navigate('tenders', …)` through web-shell's registered navigator), the remote does not re-render. A link from the remote to a non-`/tenders` path hits its `*` → `/tenders` redirect instead of leaving. Options: `react-router-dom` as a shared singleton in the preset (then the remote uses the host's router through its relative-routes branch), or tenders navigating only through the SDK's `/nav` `navigate` and listening for `popstate` | mfe-tender, platform-reactcommon, web-shell |
| 14 | macOS WebKit under Playwright 1.65 occasionally fails a click with `<html> intercepts pointer events` (about 1 run in 30 locally); the Linux Playwright container CI uses passes (60/60 over two repeats). Reproduce in that container before chasing a WebKit failure (CONTRIBUTING § Browser-suite note); re-check on the next Playwright release | mfe-tender |
