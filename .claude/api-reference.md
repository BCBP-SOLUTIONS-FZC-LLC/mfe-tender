# API Reference

This remote publishes no npm package. Its SemVer surface is the **runtime contract** in [`VERSIONING.md`](../VERSIONING.md) (§ *What counts as the runtime contract*): a change there needs a CHANGELOG entry and, once `v1.0.0` ships, a MAJOR bump when it breaks. Inside the repo, the surfaces below are what other layers and the tests call; change one and its callers and tests move in the same PR. Layers as in [`architecture.md`](architecture.md).

## `./App` (the federation expose)

`src/App.tsx` re-exports `src/app/routes/index.tsx`; the shell preset exposes that file as `./App` from the container `__platform_mfe_tenders`.

| Export | Type | Behaviour |
|---|---|---|
| `default` (`App`) | `(props: TenderAppProps) => JSX.Element` | Inside a router (the shell's): renders the routes directly. Alone: its own `BrowserRouter` with `basename = workspaceBasename(location.pathname)`, `/tenders/*` → the routes, anything else → `/tenders` |
| `TenderAppProps` | `{ userLabel?: string; onLogout?: () => void }` | Both optional (contract), accepted and ignored: web-shell's frame shows the user and signs out |
| `workspaceBasename(pathname)` | `(string) => string` | `'<auth.workspacePathPrefix><slug>'` from the runtime config and `slugFromPath`, or `''` with no config or outside a workspace |


## Routes (under `/t/:slug/tenders` in the shell, `/tenders` standalone)

| Path | Page | Route template (`useRouteTemplate`) |
|---|---|---|
| `` (index) | `TenderListPage` (C1) | `/t/:slug/tenders` |
| `intake` | `IntakeInboxPage` (C2) | `/t/:slug/tenders/intake` |
| `:tenderId` | `TenderWorkspaceLayout` → `TenderOverviewPage` (C3) | `/t/:slug/tenders/:tenderId` |
| `:tenderId/documents`, `key-information`, `risk`, `stages` (and `stages/:stageKey` → `StageRunPage`, `stages/:stageKey/activity` → `StageActivityPage`), `deliverables`, `gaps`, `clarifications`, `decisions`, `submission`, `access`, `activity` | `presentation/pages/tender/*Page` | `/t/:slug/tenders/:tenderId/<path>` |

## Domain

**`TenderRepository`** (`domain/repositories/tender-repository.ts`), the port the fixture adapter implements and an HTTP adapter will:

| Method | Contract |
|---|---|
| `listTenders()`, `getTender(id)`, `listIntake()` | Rows; `getTender` → `null` when unknown |
| `clarifications()`, `documents()`, `ktiFields()`, `grants()`, `stages()`, `deliverables()`, `decisions()`, `gaps()`, `risks()`, `submission()`, `activity()` | The open tender's registers |
| `savePatch(id, patch)`, `readPatches()`, `subscribePatches(listener)` | Per-tender edits. `readPatches()` returns the **same object until the next write** (`useSyncExternalStore` relies on it); `subscribePatches` returns the unsubscribe |
| `readRows<T>(key)`, `saveRows<T>(key, rows)` | An edited list for the signed-in workspace; `undefined` when nothing is stored |

**Rules** (`domain/rules/tender-rules.ts`, pure): `planWorkflowAssignment`, `planOwnerReassignment`, `planOutcome`, `planWithdrawal`, `planRestriction`, `planIntakeAcceptance`, `planIntakeRejection` (a decided package is refused: `already-decided`), `planAccessGrant`, `planGrantExpiry` (expiry from today: `expiry-invalid`), `planDecision`, `planGapResolution`, `planClarification`, `planClarificationResponse`, `planClarificationAcceptance`, `planClarificationFollowUp`, `planStageOverride`, `planWorkflowStart(stage, workflow, { runId, now, by })` (patches `runs`; the fixture start) (`stage-closed`), `planDocumentUpload`, `planDocumentReplacement` (`not-quarantined`), `planDeliverableAbandon`, `planBidDecision` (the decider is the signed-in approver; returns the tender patch), `planKtiValue`, `planKtiOutcome`, `planKtiNotApplicable`, `planKtiReextract`. A refusable one returns `{ ok: true, …, patch }` or `{ ok: false, failure }` (`<field>-required`, `already-decided`, `expiry-invalid`, `stage-closed`, `not-quarantined`); text input is trimmed. Rules take "today" and "now" as input; they never read the clock.

**Telemetry port** (`domain/events/tender-events.ts`): `TenderTelemetry { recordAction(action, outcome); recordStepUpRequired(action); loadStarted(resource) → (outcome) => void }` over the closed sets `TENDER_ACTIONS` (23 actions), `ACTION_OUTCOMES` (`success`, `failure`), `STEP_UP_ACTIONS` (`bid_decision`, `access_restrict`, `access_grant`, `access_revoke`), `LOAD_RESOURCES` (`tender_list`, `tender_detail`, `intake`, `workspace_register`, `stage_runs`, `stage_activity`, `llm_preflight`, `llm_grants`) and `LOAD_OUTCOMES` (`success`, `error`). A new value is a metric label value: add it here and in `docs/observability.md`.

## Application (`application/use-cases/tender.ts`, the barrel pages import)

| Kind | Exports | Contract |
|---|---|---|
| Queries | `listTenders`, `getTender`, `listIntake`, `listClarifications`, `listDocuments`, `listKtiFields`, `listGrants`, `listStages`, `listDeliverables`, `listDecisions`, `listGaps`, `listRisks`, `getSubmission`, `listActivity`, `loadStoredIntake`, `storeIntake` | Take the repository first. List queries return **copies** (stages and deliverables copy their nested lists), so a page edit cannot change a fixture row. Intake rows are stored under `intake.packages` |
| Commands | `assignWorkflow`, `reassignOwner`, `recordOutcome`, `withdrawTender`, `restrictTender`, `recordBidDecision` | Run the rule; save its patch only when it accepts; return the decision either way |
| Re-exported rules | the `plan*` functions pages call directly for list edits | — |

## Presentation hooks

| Hook | File | Gives |
|---|---|---|
| `useTenderRepository()`, `useTenderTelemetry()`, `useTenderPatches()`, `useLlm()` | `features/tender/services.tsx` | The injected adapters (`useLlm()` is the `LlmPort`: R-4, R-6, R-7, W-1, P-1, P-3; fixture by default) (`TenderServicesProvider`, mounted by `app/routes`) |
| `useAiDrafting()`, `ReadGrantDiagnosisOnly` | `features/tender/useTenderAccess.tsx` | `use:ai-drafting` (with the read-only reason) and `read:collection-grants` for the AI access diagnosis |
| `useTenderList()`, `useTenderDetail(id)`, `useIntakePackages()`, `useReadFixture(load)`, `useEditableList(key, load)` | `features/tender/useTenderData.ts` | Loads through the SDK's `useApi`: `loading`, `failed`, `error`, `reload`; an `ApiError` is logged once and shown, anything else goes to the error boundary. `useEditableList` persists edits per tender with `saveRows` |
| `UpdateOnly`, `DeleteOnly` | `features/tender/useTenderAccess.tsx` | Children only with `update:tender` / `delete:tender` (SDK `Can`) and not `useReadOnly()` |
| `useDismiss(open, close, { panelRef, trigger, menu })` | `shared/hooks/useDismiss.ts` | A popup's outside press and Escape (focus back on `trigger`); with `menu`, focus on the checked or first item and the arrow keys, Home and End |
| `todayCalendarDate()`, `addCalendarDays(iso, n)`, `calendarDate(iso)`, `sha256Hex(file)` | `shared/utilities/dates.ts`, `files.ts` | The local `YYYY-MM-DD` today (never `toISOString()`), day arithmetic, a local `Date` for a calendar day; a file's SHA-256 as hex (Web Crypto) |
| `useDraft(key, initial)`, `useActorName()` | `shared/hooks/` | `useState` for a form field that survives an SDK redirect (sign-in, step-up, reload): written to session storage per tender just before it (`useBeforeAuthRedirect`) and removed once restored; the signed-in user's display name |

## Test fixtures (`test/fixtures/`)

| Export | Use |
|---|---|
| `startPlatform(o?)`, `TENDER_ADMIN`, `VIEWER`, `loadShellManifest(ownerDomain?)` | A fresh SDK test runtime (signed in, admin grants by default, catalogue registered); a shell manifest so metrics have an owning domain |
| `serviceUnavailable()` | A 503 `ProblemError` from the SDK registry |
| `renderAt(path, Wrapper?)`, `overrides`, `withOverrides(real)` | `App` under `/t/demo/tenders/*`; mock `app/providers/composition` with `withOverrides` and set `overrides.repo.<method>` |
| `renderPage(page, { repository, tender, telemetry, wrapper })`, `fakeRepository(over)`, `recordingTelemetry()`, `tenderDetail(id, over)` | One workspace page with a fake repository and recording telemetry under the workspace outlet context |
| `buildRemote(env?)` | The `remote` environment built into a temp dir (`read`, `files`, `remove`) |

## Workflow reads (steps 2–7; fixtures until Tender's routes exist)

| Piece | Where | What |
|---|---|---|
| Entities | `domain/entities/stage-run.ts`, `workflow.ts` | `StageRun`, `RunTask`, `RunEvent`, `VersionNode`, `VersionWait`, `RunPerson`, `InstanceStatus`, `TaskStatus`, `WorkflowSummary`, `DepartmentMember`, `LevelLabel`, `PersonName` (engine codes upper case) |
| Rules | `domain/rules/stage-runs.ts` (re-exported by `application/use-cases/tender.ts`) | `runForStage`, `stageProgress`, `instanceStatusLabel`, `pauseReason`, `failedBranches`, `planStartOverrides`, `allowedInterventions`, `encodeWaitKey`, `stepStates`, `openTaskOn`, `activityKind`, `eventConcerns` |
| Ports | `domain/repositories/workflow-ports.ts` | `WorkflowCatalogPort`, `WorkflowRunPort`, `StageStartPort` (fixture only), `PeoplePort`, `RunEventSource` |
| Adapters | `infrastructure/api/` | `createWorkflowCatalogAdapter`, `createWorkflowRunAdapter`, `createPeopleAdapter`, `createPollingEventSource`, `fixture-workflow`, `workflow-mappers` (`MappingError`), `readWorkflowProblem` |
| Use cases | `application/queries/` | `loadStageRuns`, `loadActivityPage`, `stageRunKeys`, `readFailure`, `isRetryableRead` |
| Composition | `app/providers/composition.ts` | `createWorkflowServices`, `WORKFLOW_ADAPTERS`, `lazyApiClient`; `routes` mounts `QueryClientProvider` and `WorkflowServicesProvider` |
| Hooks | `presentation/features/workflow/` | `useWorkflowServices`, `useStageRuns`, `useStageRunView`, `useRunActivity`, `useVersionBpmn`, `useActiveWorkflows`, `useVersionPlan`, `useDepartmentMembers`, `useLevelLabels`, `usePersonNames` |
| Pages | `presentation/pages/tender/` | `StageRunPage` (C7), `StageActivityPage` (C7a), `RunGraphPanel`, `StartPreviewPanel`; `components/RunProgressGraph` (bpmn-js, lazy) |
