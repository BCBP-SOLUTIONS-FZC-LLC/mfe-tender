# Request Flows

The flows a change most often touches, in order. Diagrams in [`ARCHITECTURE.md`](../ARCHITECTURE.md): bootstrap, [remote load](../ARCHITECTURE.md#remote-load-flow-inside-web-shell), routing and [basename](../ARCHITECTURE.md#workspace-basename-resolution), [read](../ARCHITECTURE.md#read-flow), [write](../ARCHITECTURE.md#write-flow), [step-up](../ARCHITECTURE.md#step-up-flow), [telemetry](../ARCHITECTURE.md#telemetry-event-flow), data model, observability. There is no tenders API yet: "load" below is the fixture adapter behind the SDK's `useApi`.

## Embedded Mount (inside web-shell)

1. The shell reads `/remotes/manifest.json`, then `loadRemote('tenders', './App')`: `remoteEntry.js` (with `integrity`) defines `var __platform_mfe_tenders`; the shell calls `init(shareScope)` with its React, `react/jsx-runtime` and the SDK subpaths (`auth`, `config`, `http`, `i18n`, `logging`, `metrics`, `nav`, `problem`, `react`, `storage`), then `get('./App')`.
2. Importing the routes module registers the `tenders` catalogue (`infrastructure/configuration/messages.ts`) and the CSS.
3. The shell (web-shell `v0.5.0` or later) renders `<App />` with no props under its router at `/t/:slug/tenders/*` inside its `RemoteBoundary`. `react-router-dom` is not shared, so the remote's `useInRouterContext()` is false: `App` mounts its own `BrowserRouter` with `workspaceBasename(pathname)` and routes `/tenders/*`. The shell's router changing the URL does not re-render it (LLD §15 item 13).
4. `TenderServicesProvider` → `QueryClientProvider` → `WorkflowServicesProvider` hands presentation `composition.ts`'s fixture repository and metrics telemetry; `TenderLayout` wraps each page in `MFEErrorBoundary` (`resetKeys` = path).
5. Nothing here calls `initializeCore`, loads `runtime.json`, starts telemetry or signs in: the shell already did.

## Standalone Bootstrap (`app/bootstrap/main.tsx`)

1. Apply the stored theme (`showAppTheme(readStoredAppTheme())`), find `#app`.
2. `startStandalone()` (`app/bootstrap/standalone.ts`), in the SDK's alpha.6 order: if no config is set, `loadRuntimeConfig({ timeoutMs: 5000 })`; then `initializeCore({ serviceName: 'mfe-tender', domain: 'portal', environment: cfg.environment ?? (import.meta.env.DEV ? 'local' : 'prod'), buildVersion })`; then `setRuntimeConfig(cfg)` (the SDK refuses a config naming another environment than the identity). Any failure is a `warn` through the SDK logger, which writes it to the console while logging is off; the page still renders. It never rejects.
3. Render `<StrictMode><MFEErrorBoundary mfe="tenders"><App /></MFEErrorBoundary></StrictMode>`. `App` has no router around it, so it mounts `BrowserRouter` with `workspaceBasename(pathname)`; `/` and unknown paths go to `/tenders`.
4. The page is anonymous: the layout shows the signed-out banner (`shell.signedOut`), `UpdateOnly` / `DeleteOnly` hide writes, SDK storage refuses writes so any edit lasts only in memory until reload, and metrics have no owning domain and are dropped (logged once).

## Read (a page loads its rows)

`useTenderList()` / `useReadFixture(() => listX(repo))` → the SDK's `useApi(async () => load(), deps)` → `{ data, loading, error, reload }`. A superseded load is aborted by `useApi`. An `ApiError` (`isProblemError`) is logged once (`warn`, `tender data failed to load`) and the page shows `LoadFailed` with Retry (`reload`); any other throw reaches `MFEErrorBoundary`. List queries return copies. Patches are overlaid on the rows: `useTenderPatches()` = `useSyncExternalStore(repo.subscribePatches, repo.readPatches)`.

## Command (a user changes a tender)

1. The page calls a command (`reassignOwner(repo, id, raw)`) or a rule directly for a list edit (`planGapResolution(...)`).
2. The rule trims input and decides: `{ ok: false, failure }` → the page shows the catalogue message for the failure and `recordAction(<action>, 'failure')`; nothing is saved.
3. `{ ok: true, patch }` → `repo.savePatch(id, patch)` → `tender-edits.ts` merges it into the in-memory patches (a new object), writes `tender.patches` to `storage('tenders')` (signed out, storage refuses it and the change lasts until reload), notifies subscribers → every `useTenderPatches()` re-renders with the new snapshot. `recordAction(<action>, 'success')`.
4. List edits (`useEditableList(key, load)`) save the whole list with `repo.saveRows('<tenderId>.<key>', rows)` under `tender.lists`. A stored list wins over the fixture on the next load; the fixture is never written over it.
5. `tender-edits.ts` reads storage again whenever the tab becomes visible (`visibilitychange`) and notifies subscribers, so edits saved and clears made in another tab are picked up.

## Intake (C2)

Packages load through `useIntakePackages()`; a stored `intake.packages` list (`loadStoredIntake`) wins and marks the edits as kept. Classification and regime start from the selected package's own values (stored or loaded). Accept → `planIntakeAcceptance(items, id, classification, regime)` (`already-decided` unless `Pending`; `fields-required` without both values); Reject → `planIntakeRejection(items, id, reason)` (`already-decided`, `reason-required`). Each change is stored with `storeIntake`.

## Bid Decision (C6)

The advisory outcome and confidence show as given, else `—`; never pre-selected. Submit → step-up check (below) → `recordBidDecision(repo, id, { choice, rationale, actor: useActorName(), at })` → `planBidDecision` → `savePatch` with `bidDecision`, `bidRationale`, `bidDecidedBy`, `bidDecidedAt`; the page shows the recorded decision from the tender detail.

## Documents (C4)

Upload / Replace click a hidden file input → `sha256Hex(file)` (Web Crypto, `shared/utilities/files.ts`) → for an upload, R-6 (`LlmPort.proposeRole`, the first 1,000,000 characters of text) proposes a role a person confirms (none, a refusal or a failure adds it with the default role) → `planDocumentUpload` (new `v1`, `Queued`) or `planDocumentReplacement` (quarantined only, next version) → `useEditableList` saves the list; `document_upload` / `document_replace` recorded. Each version also shows Ingestion's state through `describeIngestion` (fixture data); Set role and Retry processing are `planDocumentRole` / `planDocumentRetry` (`document_set_role`, `document_retry`). A result that arrives after unmount is dropped. The bytes go nowhere (no upload API).

## Clarifications, Stages (C13, C7)

Raise → `planClarification({ question, department, id, today: todayCalendarDate() })`; Record response → `planClarificationResponse`; Accept → `planClarificationAcceptance` (needs a recorded response); Follow-up → `planClarificationFollowUp` (`round + 1`, source `Follow-up`). Start workflow → `planWorkflowStart` (`stage-closed` for a complete or abandoned stage). Each records its `clarification_*` / `stage_workflow_start` action.

## Stages: runs, activity, start preview (C7, C7a)

Read: `useStageRuns(tenderId)` → `loadStageRuns` → `WorkflowRunPort.listRuns` (cursor pages until none), then best effort: workflows and each version's steps (`WorkflowCatalogPort`), live runs' tasks and open tasks' assignees (`WorkflowRunPort`), names in batches of 200 (`PeoplePort.users`), pause or degraded events. A failed join leaves its field absent ("Details unavailable", "Unknown user"). The Stage page, the Stage run page and the activity page share that query; `loadStarted('stage_runs')` and `('stage_activity')` count them. Activity is `useRunActivity` (`useInfiniteQuery`, newest first, a cursor page at a time). Freshness: `RunEventSource` ticks (focus, online, 30 s while visible and online) or a live event passing `eventConcerns` invalidate `stageRunKeys.isRefreshable` keys. Start preview: `useActiveWorkflows`, `useVersionPlan`, `useLevelLabels`, `usePersonNames`, and `useDepartmentMembers` when a Change picker opens; `planStartOverrides` builds `override_map`; Start is `planWorkflowStart` (fixture, labelled not live). Links to the dashboard (B2), the designer (D2) and the sidebar use `navigate(appId, path)`.

## Step-up (bid decision, every access change)

The page reads `useStepUp()`. When `needed` (the login is older than the tenant's MFA window) the action is held and `recordStepUpRequired(<action>)` is counted: the bid decision (`RiskBidPage`) shows a banner whose button calls `stepUp.reauthenticate()`; on `AccessPage` the restriction, a new grant, an expiry change (`access_grant`) and a revoke call `stepUp.reauthenticate()` at once and show `access.stepUpRequired`. The SDK and the shell own the MFA redirect; unsent drafts (`useDraft`) are written to session storage just before it (`useBeforeAuthRedirect`) and restored once after.

## Logout (not this remote's)

Web-shell's user menu signs out (the SDK's global sign-out, which clears `storage('tenders')` with every app's storage). This remote draws no user menu or logout, accepts `onLogout` and ignores it, and never clears tokens or storage itself.

## Metrics

Every read through `useFixture` calls `telemetry.loadStarted(resource)` and finishes it once with `success` or `error`: `tender_management_tenders_loads_total{resource,outcome}` and `…_load_duration_seconds{resource,outcome}` (timed with `performance.now()` in the adapter). `recordAction` / `recordStepUpRequired` record `…_actions_total{action,outcome}` / `…_step_up_required_total{action}`. Each data point looks the instrument up through `getServiceMeter({ mfe: 'tenders' })`; the SDK adds `domain`, `service`, `environment` and exports through the shell's `/otel`. Without an owning domain in the shell's manifest (`ownerDomain: tender_management`) or standalone, registration throws and the points are dropped, logged once.
