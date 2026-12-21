# mfe-tender — Low-Level Design

## Tender Management SaaS Platform — Tenders Remote (`tenders`)

| | |
|---|---|
| Repository | `BCBP-SOLUTIONS-FZC-LLC/mfe-tender` (private) |
| Deliverables | Container image `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender` and, from the first tag, the release `dist` tarball. `package.json` is private (`0.0.0`); nothing is published to npm |
| Version | `0.1.0`, the first release (2026-11-11; [CHANGELOG.md](../../CHANGELOG.md)), prepared on `release/v0.1.0`; the `v0.1.0` tag is pushed after that pull request merges. SemVer rules and the runtime contract in [VERSIONING.md](../../VERSIONING.md) |
| Host | `web-shell`, which mounts this remote at `/t/<slug>/tenders/*` from [web-shell `v0.4.0`](https://github.com/BCBP-SOLUTIONS-FZC-LLC/web-shell/releases/tag/v0.4.0) (2026-11-11, SDK `1.0.0-alpha.6`), its first release with the route (PR #67): `RemoteBoundary remote="tenders"`, no props, `ownerDomain: tender_management`. web-shell `v0.3.0` has no tenders route (`/tenders` redirects to the dashboard). §15 item 2 |
| Platform SDK | `@bcbp-solutions-fzc-llc/frontend-sdk` `1.0.0-alpha.11` (peer `^1.0.0-alpha.11`, provided by the shell); `webpack-preset` and `eslint-plugin` `1.0.0-alpha.11` (§12) |
| Runtime | React 19, React Router 7, Tailwind 4 + daisyUI 5; built with Rsbuild 2 (Rspack); served by nginx 1.31 on port 8080 |
| Narrative | [ARCHITECTURE.md](../../ARCHITECTURE.md): 14 diagrams, the remote load, read, write, step-up and telemetry flows, authorization, concurrency, failure domains, invariants, review-driven decisions. [README.md](../../README.md): the screens and actions catalogue, integration, running inside web-shell locally. [CONTRIBUTING.md](../../CONTRIBUTING.md): how to add a rule, an action, a step-up action, a dependency update |
| Upstream contracts (Workflow) | **Workflow Product and Screen Specification v0.1** (`workflow-product-screen-spec.md`, 1 Dec 2026, frontend workspace: C7, C7a, C7b, §5.3 the Tender hand-off, §7 shared components, §8 live updates, §9 errors); the Workflow Swagger in `docs/workflow-swagger/` (`workflow-execution-service.yaml`, `workflow-definition-service.yaml`, `workflow-stream-gateway.yaml`, each `1.0.0`); `iam-product-screen-spec.md` C16 (TAC-1/2/3); `mfe-admin` LLD 0.1.17 |
| Upstream contracts (Commercial) | **Commercial Product and Screen Specification v0.2** (13 Dec 2026): the `tender_limit` entitlement, the proposed `409 tender_limit_reached`, the shared UpgradePrompt (§7.13, §9.4), COM-FE-Q6 (the Tender count) and read-only behaviour (COM-UX-12); the Billing, Entitlements and Usage & Metering Swagger. mfe-tender builds no Commercial screen; the asks are in [commercial-tender-asks.md](commercial-tender-asks.md) |
| Sibling | [mfe-dashboard's LLD](../../../mfe-dashboard/docs/lld/mfe-dashboard-lld.md), whose structure this document follows |

### Revision history

| Version | Date | Change |
|---|---|---|
| 1.18 | 2026-12-21 | The LLM screens: `LlmPort` with fixture and R&G adapters, evidence rules, C5 re-extract as suggestions, C6 tier, C8 roll-up and Generate, C12 found-by, C16 AI diagnosis, R-6 at upload; R&G pinned (§15 item 29) |
| 1.17 | 2026-12-21 | C4 shows Ingestion's index status, hold and quarantine remedy per document version (`domain/rules/ingestion-rules.ts`, `document_set_role`, `document_retry`; §15 item 30). The 15 s poll is not built; R-6 came with 1.18 |
| 1.16 | 2026-12-15 | Aligned with web-shell `v0.6.0` and its tests: platform packages `1.0.0-alpha.11`; the shell's sidebar now draws the **Tenders sub-menu** (All tenders, Intake inbox), so the ask in [web-shell-tenders-submenu-ask.md](web-shell-tenders-submenu-ask.md) is met; the Workflow permissions are in the role map (§15 item 16); the shell adds a Plan & Billing section (`billing`, `/billing/*`). No behaviour change in this remote |
| 1.15 | 2026-12-14 | Aligned with the Commercial Product and Screen Specification v0.2 (docs only): the `tender_limit` refusal (`409 tender_limit_reached`) in §11, §15 items 26–28 (plan limit, the Tender count for billing, billing deep links) and [commercial-tender-asks.md](commercial-tender-asks.md). Read-only behaviour already matches COM-UX-12; no code change, because the start route and the SDK UpgradePrompt do not exist |
| 1.14 | 2026-12-02 | The remote drops its own frame (§2, §3, §7.8, §7.9, §15 item 17): `TenderLayout` replaces `AppShellLayout`; no sidebar, header search, theme picker, dialogs, user menu or logout; `userLabel` and `onLogout` accepted and ignored; `defaultLogout` and the logo images removed. The tender workspace's screens stay a horizontal tab bar, headed by the tender reference; "All tenders / Intake inbox" moved to web-shell's Tenders submenu (docs/lld/web-shell-tenders-submenu-ask.md) |
| 1.13 | 2026-12-02 | Build step 7: freshness and cross-remote links (§7.14, §4.4). `useStageRuns` subscribes to `RunEventSource`: a poll tick re-reads the tender's runs and any open activity, and an event is filtered client-side by `subject_id` and `workflow_instance_id` (`eventConcerns`) before it does. `RunEventSource.subscribe` now passes an optional `RunStreamEvent`, the room for the shared live client (§15 items 18, 20). The sidebar's Dashboard and User management links, the task link (B2) and the designer link (D2) all use `navigate(appId, path)`. §15 item 13 is unchanged: the remote's own router still does not hear the shell |
| 1.12 | 2026-12-02 | Build step 6: the start preview (§6.5, §7.10). `StartPreviewPanel` replaces the hard-coded workflow list and the mock "Preview Steps" message: the active workflows from Definition (an invalid one shows "Needs attention" with an "Open in designer" link through `navigate('workflows', …)` and cannot be picked), the chosen version's steps with department, the tenant's level label (P-12) and default people (`users:batch`), a Change picker per step (P-9 for the department, filtered to the level) building `override_map` with `planStartOverrides`, and the outside waits. Start is still the fixture action (`planWorkflowStart`) and says it is not live. The Assignee Overrides panel stays until C7b. The D2 path `<workspace>/workflows/<id>` is assumed from `mfe-workflow-designer`'s routes |
| 1.11 | 2026-12-01 | Build step 5: C7a. Routes `stages/:stageKey` (the Stage run page: status, workflow and version, progress, who started it, the graph, earlier runs) and `stages/:stageKey/activity` (the event log, newest first, keyset pages, a short or empty page with a cursor is not the end; null actor "System", unknown or reserved type "Other activity", 403 "You don't have access"). `useRunActivity` (`useInfiniteQuery`), `loadActivityPage`, `activityKind`. New load resources `stage_runs` and `stage_activity` (observability.md). Both pages call `useRouteTemplate` |
| 1.10 | 2026-12-01 | Build step 4: the read-only progress graph (§7.11): bpmn-js `NavigatedViewer` as a lazy chunk, step states with text badges and a step list, click → `navigate('dashboard', …)`, `getVersionBpmn` on the catalog port. §15 #24 checked: no CSP violation in Chromium and WebKit (Firefox only in CI), bundle `total` budget 340 KB, watermark kept (licence). `frontend-sdk/nav` becomes a consumed shared subpath |
| 1.9 | 2026-12-01 | Build step 3: C7 read joins runs from the Execution API (§6.5, §7.11): TanStack Query added (ADR 0007), `loadStageRuns`, `useStageRuns`, `WorkflowServicesProvider`, and the Stages page showing status, progress, workflow and version, assignees, pause reason, failed steps and earlier runs with join-failure states. Still off (`WORKFLOW_ADAPTERS` all fixture) until §15 item 15 |
| 1.8 | 2026-12-01 | Build step 2 of the Workflow work: the five ports (`domain/repositories/workflow-ports.ts`), the Definition, Execution and IAM adapters with their mappers and problem reader, the polling `RunEventSource`, fixture adapters, `createWorkflowServices` in the composition root (all fixtures until Tender's routes exist), and `test/contract/` with SHA-256-pinned Swagger. `frontend-sdk/http` becomes a consumed shared subpath (§4.1, §5). No screen uses the API adapters yet |
| 1.7 | 2026-12-01 | Build steps 0–1 of the Workflow work: platform packages `1.0.0-alpha.10` (§15 #17), ADR 0007 allows TanStack Query for the Workflow reads in `presentation` and `app` only (§15 #19), and the domain half of §3/§6.5 is built (`entities/stage-run.ts`, `rules/stage-runs.ts`; `StageWorkflow` carries `runs`, and the Running/Complete/Pending/Waiting codes are gone). `failedBranches` reads node keys from INSTANCE_DEGRADED events because the Swagger lists no failed-branch field. The fixture C7 maps through the new types; C7 read stays gated on `read:tender` until the Workflow permissions reach web-shell's map (§15 #16) |
| 1.6 | 2026-12-01 | Aligned with the **Workflow Product and Screen Specification v0.1** (C7, C7a, C7b, §5.3) and the Workflow Swagger (Execution, Definition, Stream Gateway `1.0.0`), and checked against `mfe-admin` LLD 0.1.17, `mfe-dashboard` LLD 1.23 and web-shell `0.5.0`. Design only, no code: sections marked **Planned (WF)** (§1, §2, §3, §4.4, §5, §6.5, §7.10–§7.14, §8, §10, §11, §13, §14) describe the move of C7 from fixtures to the Workflow services. Findings recorded: the instance states `Running / Complete / Pending / Waiting` are not the engine's (§6.5); the browser must not start a workflow itself (§7.10); C16 should be gated by `manage:tender-access` and call IAM's TAC routes (§8, §15 item 16); web-shell `0.5.0` partly fixes item 13. New open items 15–25 |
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

Sections marked **Planned (WF)** record how C7 (Stages and workflows) moves onto the Workflow services and gains C7a (instance activity) and C7b (admin interventions), aligned with the Workflow Product and Screen Specification v0.1 ("the workflow spec") and the Workflow Swagger. **Build status (2026-12-02, revisions 1.7–1.13):** C7 read, the progress graph, C7a, the start preview (Start stays a fixture action), freshness and the cross-remote links are built behind `WORKFLOW_ADAPTERS` (all `fixture` until Tender's routes exist, §15 item 15); sections and rows below say **Built** where that is so. Still **Planned (WF)**: C7b admin interventions, starting through Tender, the Workflow permissions (§15 item 16), idempotent mutations, the shared live-update client, and the Open-in-tender landing point. Sections below were written as design; where code exists, the code wins. On a Workflow matter the workflow spec wins (it was written from the Swagger and the service code); where the Swagger and the spec disagree, §15 item 21 lists it. Maturity labels are the spec's (§0.2): every Definition and Execution route used here is **Built**; the Tender Service routes C7 depends on (start, Stage list, Stage binding, Tender Admin interventions) are **Proposed**.

## 2. Responsibilities and Boundaries

### 2.1 In scope

| Concern | Where |
|---|---|
| C1 tender list: search, saved views, filters drawer, paging, selection | `src/presentation/pages/TenderListPage.tsx` |
| C2 intake inbox: classify, accept, reject | `src/presentation/pages/IntakeInboxPage.tsx` |
| C3–C8, C12–C17 tender workspace (C7's Workflow part: **Built**, C7b **Planned (WF)**, rows below): overview, documents, key information, risk and bid/no-bid, stages, deliverables, gaps, clarifications, decisions, submission, restriction and access, activity | `src/presentation/pages/tender/*Page.tsx`, `src/app/layouts/TenderWorkspaceLayout.tsx` |
| A frame inside the remote (sidebar, header search, theme picker, language and profile dialogs, user menu, logout, signed-out banner): **dropped 2026-12-02**, web-shell's frame owns them (§15 item 17); this remote draws only a page outlet, the list screens' "All tenders / Intake inbox" switch and the tender workspace's tab bar | `src/app/layouts/TenderLayout.tsx` |
| Business rules (`plan*`), use cases, the `TenderRepository` and `TenderTelemetry` ports | `src/domain/`, `src/application/` |
| Routing under the shell's workspace prefix, and standalone | `src/app/routes/index.tsx` |
| The `tenders` message catalogue | `src/infrastructure/configuration/messages.ts`, `locales/en.json`, `locales/en/<screen>.json` |
| Tier 3 metrics `tender_management_tenders_*`, their SLOs, rules and dashboard | `src/infrastructure/telemetry/metrics.ts`, `docs/observability.md`, `monitoring/` |
| Static hosting of `remoteEntry.js`, chunks and the standalone page | `nginx/`, `Dockerfile` |
| **Built** C7, the Workflow part (`StagesPage`, `StageRunPage`, `StartPreviewPanel`, `RunGraphPanel`; Start is the fixture action): per Stage the workflow name and version, instance status, progress, current steps and assignees, paused or needs-attention reason; the start preview (workflow picker, steps, default people, per-step **Change**); the read-only progress graph (BPMN viewer) | `StagesPage.tsx` (rewritten), `domain/rules/stage-runs.ts` (new) (§6.5, §7.10, §7.11) |
| **Built** C7a Instance activity, a tab on the Stage | `pages/tender/StageActivityPage.tsx`  (§7.12) |
| **Planned (WF)** C7b Admin interventions: pause, resume, cancel, terminate, skip to step, go back a step, change who does a step, record an outside answer | `pages/tender/StageRunMenu.tsx` (new) (§7.13) |
| **Planned (WF)** The landing point of the dashboard's "Open in tender" (B1/B2): a tender, a Stage, a Deliverable or Section | §4.4, §15 item 22 |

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
| Starting a Stage's workflow, the Stage → workflow binding, and Tender Admin interventions on a run | The Tender Service (**Proposed**: `POST /api/v1/tenders/:id/workflows` calls Execution `POST /instances`; WF-FE-Q4, Q5). The browser never calls `POST /instances` (workflow spec §5.3) |
| Workflow templates, versions, nodes, BPMN | Workflow Definition Service (read here); authoring is `mfe-workflow-designer` (D1–D6) |
| B1 dashboard tasks and the B2 task drawer | `mfe-dashboard` (a step click in C7 opens B2 there) |
| E2a impact review, user management | `mfe-admin` |
| The SSE connection (ticket, one connection per browser, backfill, resync, fallback poll) | The shared live-update client (workflow spec §7.1; home undecided, §15 item 18). This remote only subscribes |
| C16 grants: list, grant, revoke | IAM Tender ACL (TAC-1/2/3, **Built**, IAM spec C16); marking a tender restricted is the Tender Service's (v0.2 FE-Q6) |

## 3. Architecture and Source Layout

The Frontend Architecture Constitution's layers (ADR [0004](../adr/0004-incremental-structure-migration.md), [0005](../adr/0005-complete-tree-and-inject-adapters.md)). The brackets show the import directions each folder may use:

```
src/
├── App.tsx                           federation expose ./App: re-exports app/routes (default App, workspaceBasename)
├── app/                              composition root (may import every layer)
│   ├── routes/index.tsx              routes, basename, TenderServicesProvider with the composition root's services
│   ├── providers/composition.ts      tenderServices: the fixture repository and the metrics telemetry (the only wiring point)
│   ├── bootstrap/                    main.tsx (standalone entry), standalone.ts (runtime config, identity), remote.ts (empty entry)
│   └── layouts/                      TenderLayout (page outlet, MFEErrorBoundary per page), TenderWorkspaceLayout (tab bar, tender),
├── presentation/                     UI (application, domain as types, shared)
│   ├── pages/                        TenderListPage, IntakeInboxPage, tender/<Screen>Page.tsx (12 workspace tabs)
│   ├── components/                   ui.tsx (controls, formatDate/formatWhen, LoadFailed), NavIcons (four icons), RunProgressGraph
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

`.dependency-cruiser.cjs` refines the layers into 13 components (`domain`, `application`, `infrastructure`, `shared-kernel`, `shared`, `components`, `features`, `pages`, `layouts`, `routes`, `composition`, `bootstrap`, `entry`). Each declares what it may depend on and which packages it may import. Named rules: no SDK storage, metrics or config in `presentation/`, no telemetry libraries, SWR, axios or ky, and TanStack Query only in presentation and app, no cycles, nothing unresolvable, nothing from `test/`. `npm run arch-lint` checks the component map. `test/unit/architecture/{layers,arch-lint,layer-rules}.test.ts` prove each rule fires. `eslint.config.js` repeats the domain, application and infrastructure rules. A new folder joins a component in the same PR.

**Workflow additions** (built: `entities/stage-run.ts`, `workflow.ts`, `rules/stage-runs.ts`, `workflow-ports.ts`, the Definition, Execution and IAM adapters, `loadStageRuns`, `loadActivityPage`, `stageRunKeys`, `features/workflow/*`; not built: `loadStartPreview`/`startStageWorkflow` as separate use cases, the C7b commands, the eligible-person picker, status chips and confirm dialog components) (component map unchanged; the new adapters join `infrastructure`):

| Layer | Adds |
|---|---|
| `domain/entities` | `stage-run.ts`: `WorkflowSummary`, `PlanNode`, `PlanWait`, `InstanceSummary` / `InstanceDetail` (engine fields, `record_version`), `InstanceStatus`, `TaskStatus`, `WorkflowEvent`, `StartPreview` (nodes with default and chosen people) |
| `domain/rules` | `stage-runs.ts`: `runForStage` (match `business_key`; live run and earlier runs), `stageProgress` (completed vs total human tasks), `instanceStatusLabel`, `pauseReason` (from the `INSTANCE_PAUSED` initiator), `failedBranches`, `allowedInterventions` (the C7b table), `planStartOverrides` (`override_map`), `encodeWaitKey` (`/` → `%2F`, `#` → `%23`) |
| `domain/repositories` | `WorkflowCatalogPort` (Definition: active workflows, version, nodes), `WorkflowRunPort` (Execution: instances, events, tasks, the C7b signals), `StageStartPort` (Tender, **Proposed**), `PeoplePort` (IAM P-9, P-12, `users:batch`), `RunEventSource` |
| `application` | `loadStageRuns`, `loadStartPreview`, `startStageWorkflow` (through `StageStartPort`), `loadStageActivity`, one command per C7b action |
| `infrastructure/api` | `DefinitionCatalogApi`, `ExecutionRunApi`, `TenderStageApi` (off until the route exists), `IamPeopleApi`, the Workflow problem adapter (workflow spec §7.9), ID-keyed caches for immutable data |
| `presentation` | the BPMN viewer (workflow spec §7.6, lazy chunk), the eligible-person picker (§7.5), status chips (§7.4), the confirm-with-reason dialog (§7.8), from the shared package when it exists (§15 item 18) |
| `app/providers/composition.ts` | wires each new port, fixture or API, independently |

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
| `@bcbp-solutions-fzc-llc/frontend-sdk/{auth,config,http,i18n,logging,metrics,nav,problem,react,storage}` | `^1.0.0-alpha.11` | `import: false`: never bundled, no fallback |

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
| `onLogout` | `() => void?` | Accepted and ignored: web-shell's user menu signs out (§15 item 17) |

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

Each page registers its template with `useRouteTemplate`, so telemetry names the route by template, not by slug. The remote draws no sidebar or header (web-shell's frame links to the dashboard, administration and the other remotes); its own links to other apps, a task in the dashboard (B2) and a workflow in the designer (D2), go through the SDK's `navigate(appId, path)`. **Planned (WF):** links to other remotes go through SDK `/nav` `navigate(appId, '/t/<slug>/…')`: Dashboard, the B2 drawer (`navigate('dashboard', '/t/<slug>/dashboard?task=<taskId>')`), the workflow detail (`navigate('workflows', '/t/<slug>/workflows/:workflowId')`); User management now lives in `mfe-admin` (`/t/<slug>/admin/users`).

**Routes** (both built) (workflow spec §4.2):

| Screen | Path | Route template |
|---|---|---|
| C7 Stage detail (live run, earlier runs; the C7b menu is gated) — **built** | `stages/:stageKey` | `/t/:slug/tenders/:tenderId/stages/:stageKey` |
| C7a Instance activity — **built** | `stages/:stageKey/activity` | `/t/:slug/tenders/:tenderId/stages/:stageKey/activity` |
| Dashboard "Open in tender" targets | `deliverables/:deliverableId`, `deliverables/:deliverableId/sections/:sectionId` (proposed) | to be agreed with `mfe-dashboard` and drafting (§15 item 22) |

`:stageKey` is the Stage's key, the value Tender passes as the instance's `business_key`.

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

Standalone, with no shell, every SDK API answers with its anonymous defaults: no user, deny all, the default locale, and `storage()` refuses writes. The standalone page sets the page identity and runtime config itself (§7.2).

**As built (steps 2–7):** `createApiClient({ mfe: 'tenders' })` (or `useApiClient`) with route templates from `/v1/…` for Definition, Execution, IAM and, when it exists, the Tender start route; `useHasPermission('read','workflows')`, `('start','workflows')`, `('manage','workflow-runs')`, `('manage','tender-access')`; SDK `/nav` `navigate` for cross-remote links; `useOnlineStatus` to hold the 30 s poll offline. `dependency-rules.test.ts` rejects a hand-rolled HTTP client, SWR, axios and ky, and TanStack Query outside presentation and app: the first API adapter must go through the SDK client, and the server-state decision is §15 item 19. web-shell `0.5.0` and `mfe-admin` are on `1.0.0-alpha.10`; this remote is on alpha.6 (§15 item 17).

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
| Others | `KtiField`, `RiskItem`, `StageWorkflow` (its Workflow fields are replaced, §6.5), `DeliverableItem`, `GapItem`, `SubmissionRecord`, `ActivityItem` |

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

### 6.5 Stages and workflow runs — Built

From the workflow spec (§2, §5.3, C7) and the Swagger schemas `InstanceSummary` / `InstanceDetail`, `TaskSummary`, `WorkflowEvent` (Execution) and `WorkflowSummary`, `VersionNodes` / `PlanNode` / `PlanWait` (Definition). The engine is domain-generic: it knows a `subject_id` (Tender sends the tender ID) and a `business_key` (Tender sends the Stage key), not tenders. Every ID comes back raw and is joined (WF-UX-2).

| `StageWorkflow` field (today) | Planned source | Call |
|---|---|---|
| `id`, `stageName`, `stageState` | Tender's Stage list (Stage state stays in Tender's words) | Tender (**Proposed**); fixtures until then |
| `workflowBinding` (free text name) | instance `workflow_id` + `workflow_version_id` → workflow `name` and `version_number` | `GET /api/v1/instances?subject_id=<tenderId>`, Definition `GET /api/v1/workflows/:id`, `…/versions/:vid/nodes` |
| `workflowInstanceState` (`Running` / `Complete` / `Pending` / `Waiting`) | instance `status`: `RUNNING`, `PAUSED`, `DEGRADED`, `COMPLETED`, `TERMINATED`, `FAILED` | same |
| `progress` (a percentage) | completed human tasks (`tasks[]` with `COMPLETED`) against the version's `nodes` | `GET /instances/:id` (`tasks[]`), version nodes |
| `assignees` (names) | the open tasks' active assignees → names | `GET /tasks?instance_id=` (or `tasks[]`), `GET /tasks/:id` for assignments, IAM `POST /users:batch` |
| `pausedReason` (free text) | the latest `INSTANCE_PAUSED` event's `initiator` (`admin`, `tenant_state`, `safety_net`, `ooo`) and reason | `GET /instances/:id/events` |
| `steps` (names) | the version's `nodes` (name, department label, level) and `waits` | version nodes |
| new: `currentNodeKeys`, `instanceId`, `recordVersion`, `earlierRuns`, `failedBranches` | instance fields; `INSTANCE_DEGRADED` `failed_branches` | instance, events |

| Instance status | Label | Note |
|---|---|---|
| `RUNNING` | Running | |
| `PAUSED` | Paused | Reason from the `initiator`: an admin, the workspace became read-only or suspended, a member left, or the owner is out of office |
| `DEGRADED` | Needs attention | A parallel branch failed; banner with the failed branches and the three ways out (C7b) |
| `COMPLETED` | Finished | |
| `TERMINATED` | Stopped | Cancel and terminate share this value; the activity log tells them apart |
| `FAILED` | Failed | |
| anything else | as sent | |

Four vocabularies stay apart (workflow spec §2.2): version status, instance status, task status and Stage state. `Pending` and `Waiting` are not engine states: a Stage with no run shows its Stage state and "No workflow running"; a run waiting for an outside party is `RUNNING` with a wait in `current_node_keys`.

Rules:

- **Finding the run** (`runForStage`): `GET /instances?subject_id=<tenderId>` (cursor paging until `next_cursor` is absent), match `business_key` to the Stage key. One live run per Stage at a time (`RUNNING`, `PAUSED`, `DEGRADED`); finished ones are "Earlier runs".
- **Workflow picker:** `GET /workflows?status=active` (all pages); workflows with `is_valid=false` show "Needs attention — a default person left the department", link to D2, and cannot be picked. The current hard-coded names go.
- **Start preview:** every node in plan order: name, department `label`, level label (IAM P-12), default people (`users:batch`), and **Change** (IAM P-9 for `department.iam_department_id`, filtered to `role_level`) writing `override_map[node_key]`. `waits` read "Waits for an outside answer: {message}". `planStageOverride`'s free-text assignee and reason are replaced: before start there is no reason field; on a running step the override is C7b's.
- **Instance core fields** (`workflow_id`, `workflow_version_id`, `subject_id`, `business_key`) and published version nodes and BPMN are immutable: cache them by ID.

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

The remote draws no sign-out (dropped 2026-12-02): web-shell's user menu calls the SDK's global sign-out, which also clears `storage()`. `onLogout` is still an accepted, ignored prop.

### 7.9 Theme, keyboard and focus

| Control | Behaviour |
|---|---|
| Theme | The shell owns the theme. Standalone, `main.tsx` still applies the stored theme (`showAppTheme(readStoredAppTheme())`) but nothing in the remote changes it |
| Filters drawer (`role="dialog"`) | Escape, the backdrop or the close button close it; Escape returns focus to the Filters button (`useDismiss`) |
| Overview "Record outcome" | The label is tied to its select |

Layout uses logical classes only (RTL-ready). Brand-coloured text uses the ink tokens. `test/browser` runs axe WCAG 2.1 AA in light and dark.

### 7.10 Assign workflow (start) — Built (Start is the fixture action)

| Step | Who | Call |
|---|---|---|
| Pick a published workflow for the Stage | Browser | `GET /api/v1/workflows?status=active` (+ `is_valid`) |
| Preview its steps and outside waits | Browser | `GET /api/v1/workflows/:id/versions/:activeVersionId/nodes` |
| Choose people per step (optional) | Browser | IAM P-9 per `department.iam_department_id`, filtered to `role_level` |
| Start | **Tender** (`POST /api/v1/tenders/:id/workflows`, **Proposed**), which calls Execution `POST /instances {workflow_version_id, subject_id: <tenderId>, business_key: <stageKey>, override_map, context_json}` | `StageStartPort` |
| Read back | Browser | `GET /instances?subject_id=<tenderId>` |

Until Tender's route exists, **Start workflow** stays a fixture action (as today, `planWorkflowStart`) and is labelled as such: the browser must not call `POST /instances` from production screens (the API admits any member, does not check the concurrent-tender cap, and Tender would not learn of the run; WF-FE-Q4). A start is safe to repeat (same subject, key, version, caller, context and overrides return the live instance); send one `Idempotency-Key` per click. Start errors, relayed by Tender, are in §11.

### 7.11 Progress graph — Built

The read-only BPMN viewer (`bpmn-js` viewer, no modeler code; workflow spec §7.6) renders the run's version (`GET /api/v1/workflows/:wid/versions/:vid` → `bpmn_xml`) with overlays: current steps (`current_node_keys` → the `node_id` half), finished (tasks `COMPLETED`), sent back (`DEFERRED`), skipped (`SUPERSEDED`) and stopped (`FAILED`). Clicking a step opens the dashboard's B2 for its latest task (`navigate('dashboard', …?task=<id>)`). The viewer is a lazy chunk (bundle budget, §15 item 24). `StageProgressGraph` (bars) stays for the tender-level overview.

### 7.12 Instance activity (C7a) — Built

`GET /api/v1/instances/:id/events` (keyset, newest first; a list ends only when `next_cursor` is absent, a short page is not the end). Row: time, actor (user chip; `actor_user_id` null → "System"), event label (workflow spec §8.2; an unknown type → "Other activity"), step (node name), detail from `payload_json` (reason, new assignee, `initiator`, failed branches). Visible to anyone who can see the instance; a `403 NOT_AUTHORIZED_FOR_RESOURCE` reads "You don't have access" (WF-UX-7). Distinct from C17, the tender's own activity.

### 7.13 Admin interventions (C7b) — Planned (WF)

A menu on the Stage's run header, for `manage:workflow-runs`. Each call reads the instance first (`GET /instances/:id`) for its `record_version` (terminate takes none), sends a fresh `Idempotency-Key`, and uses the shared confirm-with-reason dialog.

| Action | Allowed from | Call | Body | Answer |
|---|---|---|---|---|
| Pause | `RUNNING`, `DEGRADED` | `POST /instances/:id/pause` | `record_version`, `reason?` ≤ 500 | `202` |
| Resume | `PAUSED`, `DEGRADED` | `…/resume` | `record_version` | `202` |
| Cancel | `RUNNING`, `PAUSED`, `DEGRADED` | `…/cancel` | `reason` 1–500, `record_version` | `202` |
| Terminate | not terminal | `…/terminate` | `reason` 1–500 | `200`, applied |
| Skip to step | `RUNNING`, `DEGRADED` (target in a failed branch) | `…/force-forward` | `target_node_key`, `record_version` | `202` |
| Go back a step | `RUNNING`, `DEGRADED` | `…/force-back` | `record_version`, `target_node_key?` | `202` |
| Change who does a step | the step has an open task | `POST /instances/:id/nodes/:node/override` | `new_user_id`, `record_version` of the **task**, `reason` (§15 item 21) | `200` (stored; the move follows) |
| Record outside answer | a wait is current | `…/nodes/:node/complete` or `…/nodes/:node/boundaries/:boundary/fire` (`/` → `%2F`, `#` → `%23`) | `variables{}` | `202` |

A `202` shows the **old** state: "Submitting…" until the live event or a re-read (WF-UX-5). Tender Admins without an admin role reach these only through Tender (WF-FE-Q5). The current `planStageOverride` (free text) is retired.

### 7.14 Freshness — Built (the poll; the shared live client is planned)

Live events come through the shared live-update client (`subscribe`), filtered client-side by `subject_id` / `workflow_instance_id` (there is no per-tender stream). Instance events reach only admins and the user who started the run (WF-FE-Q7), so while a Stages page is open it also re-reads on focus and every 30 s. `resync-required` → reload. Until the shared client exists (§15 item 18), the focus reload and the 30 s poll are the only source.

## 8. Authorization (UI hints)

All checks here are UI hints. The APIs decide.

| UI | Needs |
|---|---|
| Every screen | `read:tender` |
| Edits, intake accept/reject, owner, outcome, workflow, uploads, the clarification response field | `update:tender` and not `useReadOnly()` (`UpdateOnly`) |
| Revoke a grant, withdraw a tender, abandon a deliverable | `update:tender` and `delete:tender`, and not `useReadOnly()` (`DeleteOnly` inside `UpdateOnly`) |
| Bid decision; access restriction, grant, expiry change, revoke | Additionally a fresh MFA login (`useStepUp()`) |
| **Planned (WF)** C7 read, start preview | `read:workflows` (every role); the instance itself is visible to admins, assignees and the departments in it (Execution decides) |
| **Planned (WF)** C7 Start workflow | `start:workflows` (`tender_admin`, `tenant_admin`, `tenant_owner`), and not `useReadOnly()` |
| **Planned (WF)** C7b interventions | `manage:workflow-runs` (`tenant_admin`, `tenant_owner`; Tender Admin once WF-FE-Q5 is answered), and not `useReadOnly()` |
| **Planned (IAM)** C16 grants and revoke | `manage:tender-access` (`tender_admin` and above; already in web-shell's map), not `update:tender` / `delete:tender` (IAM spec §4.3) |

web-shell `v0.6.0`'s map has all three (§15 item 16): `read:workflows` and `start:workflows` for `tender_admin` and above, `manage:workflow-runs` for `tenant_admin` and `tenant_owner`. C7 read stays gated by `read:tender`, so a plain member still sees the Stages tab, but the designer's screens (D2) are hidden from a member.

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
| **Planned (WF)** Instance core fields, version nodes and BPMN, workflow names | ID-keyed cache in `infrastructure/api` | The mount (immutable; the spec allows the session) |
| **Planned (WF)** Pending interventions ("Submitting…") with their `Idempotency-Key` | page state | Until the event or a re-read |
| **Planned (WF)** Start preview overrides | page state (`useDraft` across the step-up redirect if Tender's start needs it) | The mount |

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
| **Planned (WF)** Start: `422 ASSIGNEE_INELIGIBLE` (`invalid_params` names the nodes) | Those preview rows: "Not eligible — choose someone else" |
| **Planned** Start or assign: `409 tender_limit_reached` (the plan's concurrent-active-tenders limit, Commercial §9.4; `gincommon.ErrorResponse`, proposed) | The SDK's shared UpgradePrompt ("Your plan allows {limit} active tenders"; owner and admin link to billing, others "Ask your workspace admin"). Until it exists, `problemMessage`. mfe-tender draws no prompt of its own |
| **Planned (WF)** Start: `409 VERSION_INVALID` / `VERSION_NOT_PUBLISHED` | "This workflow needs attention" (link D2) |
| **Planned (WF)** Start: `409 DUPLICATE_BUSINESS_KEY` | "This Stage already has a running workflow"; reload the Stage |
| **Planned (WF)** Start: `409 TENANT_NOT_ACTIVE`; `422 OVERRIDE_MAP_INVALID`; `404 VERSION_NOT_FOUND` | Read-only explanation; reload the preview; not found |
| **Planned (WF)** C7b: `409 INVALID_INSTANCE_STATE`, `INSTANCE_ALREADY_TERMINAL` | Refresh and hide the action |
| **Planned (WF)** C7b: `409 RECORD_VERSION_CONFLICT` | Re-read the instance (or task) and show what changed; never retry blindly |
| **Planned (WF)** C7b: `409 FORCE_BACK_NO_SAVED_BRANCH`, `TARGET_NODE_NOT_FOUND`, `NODE_ALREADY_RESOLVED`, `NOT_WAITING`; `404 WAIT_NOT_FOUND`, `TASK_NOT_FOUND` | "There's no earlier step", "That step has moved on", "It isn't waiting for that answer now"; for an override on a step not reached: "Set this person when starting instead" |
| **Planned (WF)** `400 OVERRIDE_NO_OP`; `409 TASK_NOT_HUMAN_ACTIONABLE` | "Already assigned to them"; hide for connector steps |
| **Planned (WF)** `403 FORBIDDEN`, `NOT_AUTHORIZED_FOR_RESOURCE` | Permission message; "You don't have access" |
| **Planned (WF)** `409 IDEMPOTENCY_KEY_REPLAY` / `IDEMPOTENCY_REQUEST_IN_PROGRESS` | Wait and re-read; never resubmit with a new key |
| **Planned (WF)** `503 UPSTREAM_UNAVAILABLE` (Definition or Execution) | "Nothing was changed. Try again"; retries only on `429` / `503`, only for reads or keyed calls |
| **Built** A join fails (workflow name, people) | The Stage row stays, with "Details unavailable" / "Unknown user" |
| **Built** Workflow problem bodies | One adapter reads `code ?? errorCode`, `invalid_params ?? validationErrors`, `trace_id ?? traceId` (workflow spec §9.1, WF-FE-Q10); text from the catalogue, never the server's `detail` |

## 12. Build, Image, Configuration and Release

### 12.1 Build (`rsbuild.config.ts`)

`npm run build` runs `tsc` over sources and tests, empties `dist/`, builds both environments, then writes `remote-manifest-entry.json`:

| Environment | Entry | Output | SDK |
|---|---|---|---|
| `remote` | `src/app/bootstrap/remote.ts` (empty) + `pluginPlatform({ role: 'remote', name: 'tenders', exposes: { './App': './src/App.tsx' } })` | `remoteEntry.js`, chunks beside it, CSS in `assets/` | From the shell (`import: false`) |
| `standalone` | `src/app/bootstrap/main.tsx`, `index.html`, `assetPrefix: '/'` (so a nested route reloads) | `index.html`, `assets/` | Bundled |

The preset's `SdkVersionPlugin` fails the build unless the installed SDK is the preset's version, so the three platform packages move together and never ahead of web-shell. Inline scripts and styles are off (CSP). The dev server (port 5003, `strictPort`, CORS `*`) runs without HMR or live reload and serves `config/runtime.local.json` as `/config/runtime.json`. `npm run budget` holds the gzip budget: entry 230 KB, total JS+CSS 340 KB (with the lazy bpmn-js chunk), largest file 85 KB, images 160 KB.

### 12.2 Dependencies

| Package | Version | Note |
|---|---|---|
| Node | `26` (`.nvmrc`, CI, the builder image); `engines` `>=22` | |
| `@bcbp-solutions-fzc-llc/frontend-sdk` | dev `1.0.0-alpha.11`, peer `^1.0.0-alpha.11` | web-shell's version; never a runtime dependency |
| `@bcbp-solutions-fzc-llc/webpack-preset`, `eslint-plugin` | `1.0.0-alpha.11` | Same as web-shell |
| `react-router-dom` | 7 | The remote's own router, not shared |
| `@fontsource-variable/inter` | — | Standalone page only (`font-src 'self'`) |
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
| `ci.yml` | Runs `validate-test` (coverage gate, build, bundle budget), `validate-quality` (lint, arch-lint, metrics-check, rules and dashboards check, typecheck, workflow hygiene, digest pins, audit) `validate-metrics` (`metricslint`) and `validate-dependencies` (OWASP Dependency-Check, CVSS 7, `NVD_API_KEY`). Then `build-image`, `trivy`, `smoke`, and `browser` (Chromium, Firefox, WebKit with axe, in the digest-pinned Playwright container). `pr-summary` posts a status table. A push to `main` pushes and Cosign-signs the image |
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
| **Planned (WF)** Starting workflows | Only through Tender's route; never `POST /instances` from the browser (§7.10) |
| **Planned (WF)** Retries and duplicates | One `Idempotency-Key` (a UUID) per user intent on every Workflow mutation, reused on automatic retry |
| **Built** BPMN rendering | Viewer only (no modeler), from the service's `bpmn_xml`; checked against the document CSP in `test/browser` (§15 item 24) |

## 14. Testing

Laid out as mfe-dashboard's `test/` ([test/README.md](../../test/README.md)). The stack is Vitest 5, happy-dom and Testing Library. Every DOM test runs on a fresh `createTestPlatform` with tender edits reset (`test/setup.ts`).

| Suite | Command | Covers |
|---|---|---|
| `test/unit/<area>` | `npm run test-unit` | One area of `src/` each. The areas are `app`, `architecture`, `authz`, `domain`, `application`, `infrastructure`, `tender`, `components`, `hooks`, `theme`, `i18n`, `metrics`, `monitoring`, `sdk`, `docs` and `claude`. `tender/code-labels.test.tsx` renders every stored code |
| `test/integration` | `npm run test-integration` | The built `remoteEntry.js` loaded through a shell share scope |
| `test/e2e` | `npm run test-e2e` | User flows through the whole `App`: the list, intake, the workspace, file upload, the saved bid decision |
| `test/browser` | `npm run test-browser` (after a build) | The production standalone page in Chromium, Firefox and WebKit: journeys, nested reload, CSP violations, axe WCAG 2.1 AA in light and dark |
| `test/smoke` | `npm run test-smoke`; CI `smoke` | The image or a deployment: document, SPA rule (404 paths, dotted routes), root-absolute scripts, `remoteEntry.js` (CORS, CORP, gzip), manifest integrity, the SDK-validated runtime file, headers |

The gate is 95% on statements, branches, functions and lines, plus every `src/domain/` file above 95% (`.github/scripts/coverage-gate.mjs`). Today (2026-12-02): 97.75% / 95.86% / 98.53% / 98.15% with 558 tests in 58 files. The image smoke run has 24 passed and 1 skipped; the browser suite has 48 passed and 3 failed in 51 (Chromium, Firefox, WebKit; the failure is the dark-theme contrast case, also failing on the base commit).

**Built, except the C7b dialogs:** a `test/contract` suite as in `mfe-admin` §14: each Workflow adapter run through the real SDK client with a stubbed `fetch` against vendored, SHA-256-pinned copies of the three Workflow YAMLs (and the IAM files used); every request must exist in the Swagger and every fixture must be a valid answer. Domain tests for `runForStage`, `stageProgress`, `pauseReason`, `allowedInterventions`, `planStartOverrides` and `encodeWaitKey`, each both ways; e2e against a fake Execution and Definition (a `202`, then the event; a `409` conflict; a `DEGRADED` run); browser: the BPMN viewer under the document CSP, axe on the preview, the activity tab and the C7b dialogs.

## 15. Open Items

| # | Item | Owner |
|---|---|---|
| 1 | No tenders API: rows, registers and intake are fixtures, and edits live in SDK storage. When an API exists, an HTTP `TenderRepository` on the SDK's `createApiClient` replaces the fixture adapter in `app/providers/composition.ts`, and only there. Uploads need an upload API (today only the name and hash are kept). **Workflow:** the Definition and Execution routes C7 needs are Built (workflow spec §11); C7 moves to them in spec phase 1b (read: runs, progress graph, assignees, C7a; built behind `WORKFLOW_ADAPTERS`, all fixture) and phase 3 (start through Tender, C7b), §6.5 and §7.10–§7.14 | mfe-tender, Tender Service |
| 2 | Deployment. [web-shell `v0.4.0`](https://github.com/BCBP-SOLUTIONS-FZC-LLC/web-shell/releases/tag/v0.4.0) has the `/t/:slug/tenders/*` route. What remains: mfe-tender's own first release (item 3); each environment's shell manifest needs the `tenders` entry with `ownerDomain: tender_management` (or the metrics stay silent) and, until CloudFront, an ingress route for `/remotes/tenders/`. Deploy the pair together on SDK `1.0.0-alpha.6` (web-shell `v0.4.0` or later with mfe-tender's first tag) | platform deployment, mfe-tender |
| 3 | The first release `0.1.0` is prepared (CHANGELOG section, `package.json`); the `v0.1.0` tag and `release.yml`'s GitHub Release follow the release pull request ([runbook-release](../runbook-release.md)) | mfe-tender |
| 4 | Several controls only show a message: Upload Enquiry and bulk assignment on the list, Translate and Compare on documents, Request generation and Open Sections (a mock deep link to Drafting) on deliverables, and Download on submission. Parse status never advances after upload. They need the document, workflow, drafting and intake services | mfe-tender, product |
| 5 | Every screen is in one chunk: no route-level lazy loading. It is within the bundle budget, but the remote could load each workspace tab on demand | mfe-tender |
| 6 | Only an English catalogue. Layout is logical (RTL-ready), but the shell must set `<html dir>`, and directional icons need a check | mfe-tender, web-shell |
| 7 | The remote ships its own Tailwind and daisyUI CSS and sets `data-theme` on `<html>`. Theme and CSS ownership when embedded need a decision with web-shell (as mfe-dashboard item 8; web-shell LLD §15 #18). `platform-design-system` does not exist yet ([ADR 0003](../adr/0003-localization-and-components.md)) | web-shell, mfe-tender, platform |
| 8 | No test loads the real `remoteEntry.js` inside the real web-shell in a browser: web-shell `v0.4.0`'s e2e for the tenders route stubs the tenders entry, and its `npm run test-contract` serves only the dashboard; `remote-entry.test.tsx` here builds the share scope itself (web-shell LLD §15 #18) | web-shell, mfe-tender |
| 9 | `validate-dependencies` needs the `NVD_API_KEY` secret (set it before the next push to `main`); `validate-metrics` needs `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN`; Dependabot needs `PACKAGES_READ_TOKEN`; make `Browser tests` a required check. `release.yml` does not compare `package.json` `version` with the tag (the maintainer does, or `/release`) | repository admins, mfe-tender |
| 10 | Markdown-only pull requests get no required checks (`ci.yml` ignores `**.md`) and need an override | repository admins |
| 11 | The SLOs and burn alerts in `monitoring/` were set while the screens run on fixtures; revisit them when an API is behind the loader, and give them an owner in the platform's Prometheus/Grafana | mfe-tender, platform observability |
| 12 | Each deployment's standalone `runtime.json` must set `environment` and `auth.signInUrl` (deploy check: `SMOKE_MODE=live`) | platform deployment |
| 13 | Two routers, one URL. Inside web-shell the remote runs its own `BrowserRouter` (§4.4), which does not hear the shell's router: when web-shell changes the URL into `/tenders/…` while tenders is mounted (for example the SDK's `navigate('tenders', …)` through web-shell's registered navigator), the remote does not re-render. A link from the remote to a non-`/tenders` path hits its `*` → `/tenders` redirect instead of leaving. Options: `react-router-dom` as a shared singleton in the preset (then the remote uses the host's router through its relative-routes branch), or tenders navigating only through the SDK's `/nav` `navigate` and listening for `popstate`. **Progress 2026-12-01:** web-shell `0.5.0` remounts a remote when `navigate()` moves inside it (mfe-admin LLD §15 #6), which fixes the first half once this remote runs inside `0.5.0`; the second half stays, so every cross-remote link (Dashboard, B2, D2, `mfe-admin`) must use `navigate(appId, …)` | mfe-tender, platform-reactcommon, web-shell |
| 14 | macOS WebKit under Playwright 1.65 occasionally fails a click with `<html> intercepts pointer events` (about 1 run in 30 locally); the Linux Playwright container CI uses passes (60/60 over two repeats). Reproduce in that container before chasing a WebKit failure (CONTRIBUTING § Browser-suite note); re-check on the next Playwright release | mfe-tender |
| 15 | **Tender Service routes C7 depends on** (all **Proposed**): the Stage list for a tender; the Stage → workflow binding (a Definition field or Tender configuration, WF-FE-Q4); `POST /api/v1/tenders/:id/workflows` (start, with the concurrent-tender cap); Tender Admin interventions proxied with Tender's own check (WF-FE-Q5); `GET /tenders:batch` for the dashboard | Tender Service, Workflow, product |
| 16 | **Permissions.** `read:workflows`, `start:workflows` and `manage:workflow-runs` (workflow spec §4.3) are in web-shell's role map (`src/domain/rules/permissions.ts`, checked 2026-12-04, unchanged in web-shell `v0.6.0`, checked 2026-12-15): `act:tasks` for every role, `read:workflows` and `start:workflows` for `tender_admin` and above, `manage:workflow-runs` for `tenant_admin` and `tenant_owner` only (Product has not given `tender_admin` run control). A plain member has no `read:workflows`, so C7's read stays gated on `read:tender`; the start and intervention actions can move to `start:workflows` / `manage:workflow-runs` when they go live (they need item 15 and item 21). C16 is gated here by `update:tender` / `delete:tender`; the IAM spec gates it by `manage:tender-access`, which the map already has | web-shell, mfe-tender |
| 17 | **Platform packages and frame.** web-shell `v0.6.0` is on `1.0.0-alpha.11`; this remote moved to alpha.10 on 2026-12-01 (v1.7) and to alpha.11 on 2026-12-15 (v1.16). **The remote's own frame was dropped 2026-12-02 (v1.14): web-shell's frame owns the sidebar, header, user menu, theme and sign-out.** web-shell draws the frame for `mfe-admin`; this remote still draws its own (web-shell §15 #23, mfe-admin §15 #2) | mfe-tender, web-shell |
| 18 | **Shared Workflow and identity components** (workflow spec §7): the live-update client, the join loader, status chips, the eligible-person picker, the BPMN viewer, the problems panel, the confirm-with-reason dialog and the problem adapter, plus the identity components `mfe-admin` built as interim copies (user chip, department label, member picker; mfe-admin §15 #5, ADR 0003). Home, package and owner undecided; `mfe-dashboard` needs the same (its §15 item 24) | platform-reactcommon, web-shell |
| 19 | **Server state.** *Decided 2026-12-01: TanStack Query, [ADR 0007](../adr/0007-tanstack-query-for-workflow-reads.md); the package is added and used by the Stages pages (step 3).* ADR 0002 (`useApi`, no cache) and `dependency-rules.test.ts` (no server-state library) do not cover ID-keyed caches shared across C7, C7a and C7b and updated by events. Same decision as `mfe-dashboard` §15 item 26 (TanStack Query in `mfe-admin`, ADR 0001 there) | mfe-tender, architecture review |
| 20 | **Live updates for Tender Admins.** Instance events reach only admins and the run's starter (WF-FE-Q7); C7 polls every 30 s while open until a per-subject or department tier exists | Stream Gateway, Execution |
| 21 | **Swagger and spec to reconcile** (Execution `1.0.0`): node override's `record_version` is the **task's** (spec C7b: the instance's), its `reason` is optional (spec: 1–500 required), and it answers `200` with the override record (spec WF-UX-5 lists it with the `202`s); `AssigneeMode` "all: every assigned user must complete" vs the spec's lead; Execution's `node_key` examples (`review_stage_1`) vs Definition's `<department id>/<node id>` | Workflow |
| 22 | **Deep links into this remote** for the dashboard's "Open in tender" (B1/B2) and notifications: agree the Stage, Deliverable and Section paths with `mfe-dashboard` (its §15 item 27) and the drafting remote. **Proposal from this remote (2026-12-04), for the other two to accept:** the Stage run is `/t/<slug>/tenders/<tenderId>/stages/<stageKey>` and its activity `…/stages/<stageKey>/activity` (both routed today, `src/app/routes/index.tsx`); `stageKey` is the Stage's `business_key`, which the dashboard has on the task's instance (`GET /instances/:id`). A Deliverable and a Section have no route here (the drafting remote owns them), so the dashboard links to drafting's own paths; neither `mfe-dashboard` nor drafting has recorded an answer yet. Links go through SDK `navigate('tenders', path)`, never a raw URL | mfe-tender, mfe-dashboard, drafting |
| 23 | **Completing tasks from Tender's screens.** Prep and review steps finished in Tender, and approvals through Tender's signing step (step-up), are completed by the Tender Service calling Execution (workflow spec §5.4, WF-UX-9). Which screen hosts this (C8 Deliverables, the drafting remote, a step panel) and which `result_json` keys a step needs (WF-FE-Q6) are open | Tender Service, product, mfe-tender |
| 24 | **BPMN viewer cost and CSP.** `bpmn-js`'s viewer is large: load it as a lazy chunk and re-measure `npm run budget`. **Checked 2026-12-01:** no CSP violation (`style-src 'self'`) in Chromium and WebKit; Firefox is verified in CI's Linux container only; the `total` bundle budget is 340 KB | mfe-tender |
| 25 | **C16 on IAM.** IAM's TAC-1/2/3 are Built (IAM spec C16): offset paging ≤ 500, levels `view` / `edit` / `approve` on the wire (today `View` / `Edit` / `Approve` codes), expiry optional (today defaulted to 90 days), revoke sends `record_version`, the picker lists active members only (`422` otherwise), `409` when they already have access. Restricting the tender stays a Tender route (v0.2 FE-Q6). **Built 2026-12-04, behind `TENDER_ACCESS_ADAPTER` (default `fixture`):** `TenderAccessPort`, the `iam-tender-acl` adapter (limit 500 with offset until `has_more` is false; members from P-4, active only, named by `users:batch`; revoke with `record_version`), gated by `manage:tender-access`, contract-tested against the pinned IAM Tender ACL Swagger. **Open with IAM:** TAC has no modify-expiry route (the live panel has none; the fixture keeps it), the expiry is sent as end of day UTC (an assumption), and the error codes come from IAM's LLD, not its Swagger. Going live also needs the composition root to pass the session tenant id | mfe-tender, IAM |
| 26 | **Plan limit on starting a workflow.** `tender_limit` (concurrent active tenders) is enforced by the Tender Service at workflow assignment and refused as `409 tender_limit_reached` (proposed, Commercial §9.4). mfe-tender passes it to the SDK's shared UpgradePrompt; alpha.11 has none | Tender Service, platform-reactcommon |
| 27 | **Tender count for billing.** Billing's F1 needs the tenant's concurrent active tenders against `tender_limit` (COM-FE-Q6); no Tender route exists, and "active" is undefined | Tender Service, Commercial |
| 28 | **Billing deep links.** A link from this remote to billing uses `navigate('billing', '<basePath>/billing')`; the app id and the return-URL forwarding (COM-FE-Q1, Q3) are web-shell's and mfe-billing's to settle | web-shell, mfe-billing |
| 29 | **The LLM screens run on fixtures.** R&G is pinned and its adapter contract-tested, but `LLM_ADAPTER` stays `fixture` until the call path (LLM-FE-Q1) is decided, and until then the AI controls need the `tenders.ai-preview` feature flag; a started run is shown as running for 6 h only (no live events); eligibility, per-field evidence and Tender's documents read (Q6, Q10, Q17) and live events (Q14) do not exist yet, so Deliverable eligibility, KTI evidence and the live run come from fixtures | Tender, R&G, mfe-tender |
| 30 | **C4 shows Ingestion's state from fixtures only.** Tender has no documents read carrying Ingestion's fields (LLM-FE-Q17), so the 15 s poll while a version is received or parsing, the refetch on focus, are not built (the R-6 proposed role is built, against the fixture); Retry processing, Set the document's role and Contact support act on the fixture only | Tender, mfe-tender |
