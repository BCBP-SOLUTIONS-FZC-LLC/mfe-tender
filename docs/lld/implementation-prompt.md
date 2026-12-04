# Implementation Prompt: mfe-tender, Stages and workflows (Planned (WF))

Paste the prompt below into a fresh Claude Code session started in the `mfe-tender` checkout, with the sibling repos (`mfe-admin`, `mfe-dashboard`, `web-shell`) and the shared `docs/` folder beside it. It was written against [mfe-tender-lld.md](mfe-tender-lld.md) v1.6 and the Workflow Product and Screen Specification v0.1 (1 Dec 2026). If either changes, update this prompt with it.

Notes:
- It builds the **Planned (WF)** parts of the LLD in the spec's phase 1b: C7 read (the run per Stage, its status, progress, assignees and the progress graph) and C7a (instance activity). It also prepares the start preview, which works without starting anything.
- Gated behind explicit checks: starting a workflow through Tender, C7b admin interventions (phase 3), and the C16 move onto IAM's routes.
- It stops at known blockers (LLD §15 items 15–25) and asks instead of inventing.
- It ends by waiting for a go-ahead. Delete the last sentence to let the session start straight away.

---

````text
You are extending `mfe-tender`, the tenders Module Federation remote (container `tenders`, ownerDomain `tender_management`, v0.1.0) of the Tender Management SaaS platform. C7, Stages and workflows, now runs on fixtures with made-up workflow states. Your job is to move its Workflow part onto the Workflow Definition and Execution services and add C7a (instance activity), exactly as the LLD's **Planned (WF)** sections describe. Work from the design documents, not from memory.

## Source of truth (read first, in this order)
1. docs/lld/mfe-tender-lld.md (v1.6). Read §15 items 1, 13 and 15–25 first, then §6.5, §7.10–§7.14, §8, §10, §11, §13, §14, plus every row and paragraph marked "Planned (WF)".
2. /Users/balaji/BCBP/xpertpms/docs/workflow-product-screen-spec.md v0.1 (the workflow spec). It wins over the LLD on any Workflow matter. Read §2 (the model, statuses and the four vocabularies), §3 (WF-UX-1…15), §4.2, §5.3 (the Tender hand-off), §6 C7, C7a and C7b, §7 (shared components), §8, §9, §11 and §14.
3. The Workflow Swagger in /Users/balaji/BCBP/xpertpms/docs/workflow-swagger/:
   - workflow-definition-service.yaml: listWorkflows, getWorkflow, getVersion (bpmn_xml) and getVersionNodes, with the schemas WorkflowSummary, VersionNodes, PlanNode and PlanWait.
   - workflow-execution-service.yaml: listInstances, getInstance, listInstanceEvents, listTasks and getTask, with the schemas InstanceSummary, InstanceDetail, TaskSummary, WorkflowEvent, WorkflowEventType and ProblemDetails. For later, the C7b operations: pause, resume, cancel, terminate, force-forward, force-back, overrideNodeAssignee, completeOutsideWait and fireOutsideBoundary.
   - workflow-stream-gateway.yaml: the event contract only; this remote opens no stream.
   Every path already starts with /api/v1.
4. /Users/balaji/BCBP/xpertpms/docs/iam-product-screen-spec.md for P-9 (department members), P-12 (level labels), POST /users:batch, and C16 with TAC-1/2/3 (for the gated C16 work).
5. The repo's own rules: .claude/CLAUDE.md, .claude/architecture.md, wire-contracts.md, api-reference.md, request-flows.md, docs/adr/0001–0006 (ADR 0002 says server state goes through the SDK's useApi), ARCHITECTURE.md and docs/observability.md.
6. Sibling repos, as read-only references:
   - ../mfe-admin is the model for the API side. Copy its approach to adapters on the SDK ApiClient with route templates, its reader/mapper split with MappingError, its pinned-Swagger contract tests (test/contract, PIN.json), its problem reader, the user batcher, the interim identity components (ADR 0003: user chip, department label, member picker) and its use of SDK navigate.
   - ../mfe-dashboard/docs/lld (v1.23) and its implementation prompt. It shares open items with this repo (shared live-update client, server-state ADR, deep links), so keep the two consistent.
   - ../web-shell is the host. Look at its role map in src/domain/rules/permissions.ts, its remote routes, its SDK version and how navigate() remounts a remote.

Where the LLD, the workflow spec, the Swagger and a sibling repo disagree, say so and ask; do not silently pick one. LLD §15 item 21 already lists the known disagreements. Once code exists, the code wins over the LLD: when you diverge, update the LLD and its revision history in the same change.

## Scope
Build in this order (spec phase 1b):
- The domain (LLD §3 "Planned (WF) additions", §6.5):
  - entities/stage-run.ts: the engine fields, with InstanceStatus and TaskStatus as upper-case codes.
  - rules/stage-runs.ts: runForStage, stageProgress, instanceStatusLabel, pauseReason, failedBranches, planStartOverrides, allowedInterventions and encodeWaitKey. Test every rule both ways, and keep every src/domain file above 95% coverage.
  - Replace StageWorkflow's Workflow fields. Retire the Running/Complete/Pending/Waiting codes and their catalogue keys; translate the engine codes with one literal t() call per code, and show an unknown code as sent.
- Ports: WorkflowCatalogPort, WorkflowRunPort, StageStartPort, PeoplePort and RunEventSource.
- Adapters in infrastructure/api:
  - Definition: workflows, version, nodes.
  - Execution: instances, events, tasks.
  - IAM: P-9, P-12 and users:batch.
  - A Workflow problem adapter that reads `code ?? errorCode`, `invalid_params ?? validationErrors` and `trace_id ?? traceId`.
  - Contract tests against vendored, SHA-256-pinned copies of the three Workflow YAMLs and the IAM files used.
  Wire them in app/providers/composition.ts, which stays the only wiring point; each port can switch between fixture and API independently. Fixtures still back the standalone page and the tests.
- C7 read (LLD §6.5, §7.11):
  - The Stage list stays a fixture until Tender's route exists (§15 item 15). Join it with `GET /instances?subject_id=<tenderId>`, follow cursor pages until next_cursor is absent, and match business_key to the Stage key.
  - Show the live run and its "Earlier runs".
  - Status chip, workflow name and version, progress (completed tasks against the version's nodes), current steps and assignees.
  - Paused reason from the INSTANCE_PAUSED initiator. A "Needs attention" banner for DEGRADED, built from failed_branches.
  - "Details unavailable" and "Unknown user" when a join fails; never show a UUID.
- Progress graph (LLD §7.11):
  - A read-only bpmn-js viewer (never the modeler), loaded as a lazy chunk, with overlays for current, done, sent back, skipped and stopped steps.
  - A step click opens the dashboard's B2 through navigate('dashboard', '/t/<slug>/dashboard?task=<id>').
  - Keep StageProgressGraph for the tender overview.
  - Prove the viewer under the document CSP in Chromium, Firefox and WebKit, and re-measure `npm run budget`, before relying on it (§15 item 24).
- C7a instance activity, on the new routes `stages/:stageKey` and `stages/:stageKey/activity` (LLD §4.4, §7.12):
  - A keyset list, newest first; a short page is not the end.
  - A null actor reads "System"; an unknown event type reads "Other activity".
  - A 403 reads "You don't have access".
  - Each page calls useRouteTemplate.
- The start preview, without starting anything (LLD §6.5, §7.10):
  - The workflow picker from `GET /workflows?status=active`, across all pages. Invalid workflows show "Needs attention" with a link to D2 (navigate('workflows', …)) and cannot be picked.
  - The steps and outside waits from getVersionNodes.
  - A per-step Change picker (P-9 for department.iam_department_id, filtered to role_level) that builds override_map.
  - Remove the hard-coded workflow names and the mock "Preview Steps" message.
- Freshness (LLD §7.14): RunEventSource re-reads on focus and every 30 s while a Stages page is visible, held while offline, and filters events client-side by subject_id and workflow_instance_id. Leave room to plug in the shared live-update client later.
- Cross-remote links (LLD §4.4, §15 item 13): Dashboard, B2, D2 and mfe-admin all go through SDK navigate(appId, …), never a plain anchor and never this remote's own router.
- Metrics: extend docs/observability.md first, then the code (for example `stage_runs` and `stage_activity` load resources), keeping the tender_management_tenders_* contract and the monitoring checks green.

Do NOT build:
- Any call to `POST /instances`. Until Tender's start route exists, "Start workflow" stays the fixture action (planWorkflowStart) and must be visibly labelled as not yet live.
- Your own EventSource or SSE ticket minting.
- Any D-screen (designer), B1/B2 (mfe-dashboard), E-screen (mfe-admin) or anything in web-shell.
- Task completion from Tender screens (§15 item 23: product and Tender Service first).
- Notifications.

Gated, so ask me before starting:
- Start through Tender (StageStartPort with a real adapter), once the Tender route is agreed (§15 item 15).
- C7b admin interventions (LLD §7.13), once `manage:workflow-runs` is in web-shell's map and item 21 is settled. Retire planStageOverride's free-text override at that point.
- C16 onto IAM's TAC-1/2/3 with `manage:tender-access` (§15 items 16, 25). That changes the wire codes, expiry and revoke.
- Dropping this remote's own frame (§15 item 17).

## Blockers to check before writing feature code (stop and report if unmet)
1. Platform packages (§15 item 17): this repo is on 1.0.0-alpha.6; web-shell 0.5.0 and mfe-admin are on 1.0.0-alpha.10. Propose the upgrade as its own first change. Move the SDK, webpack-preset and eslint-plugin together, never newer than web-shell's, with a CHANGELOG entry and a note that it needs a matching web-shell deploy. Confirm createApiClient/useApiClient and navigate behave as mfe-admin relies on them.
2. Server state (§15 item 19): ADR 0002 and dependency-rules.test.ts (no HTTP client, no server-state library) do not cover ID-keyed caches shared by C7, C7a and later C7b. Present both options with trade-offs:
   (a) a cache behind the ports, keeping useApi;
   (b) TanStack Query, as mfe-admin's ADR 0001 does.
   Choose the same as mfe-dashboard if it has already decided. Wait for my choice, then write the ADR and update the rules test deliberately, never by loosening it quietly.
3. Permissions (§15 item 16): `read:workflows`, `start:workflows` and `manage:workflow-runs` are not in web-shell's map. useHasPermission on a missing key denies, which would hide C7 for everyone. Do not hard-code roles or grant around it. Report it, and draft (without applying) the web-shell change for me to raise. Decide with me whether C7 read is gated on `read:tender` until then.
4. Stage keys: the Stage key that Tender will send as business_key is not defined in any route yet (§15 item 15). Confirm what the fixture StageWorkflow.id should stand for, and ask before choosing.
5. Swagger versus spec (§15 item 21): before any C7b design work, report the node-override differences with the exact Swagger lines: the task's record_version, an optional reason and a 200 answer. Also report the AssigneeMode wording and the node_key format.
6. bpmn-js (§15 item 24): check its licence, its size as a lazy chunk, and whether it sets inline styles that the document CSP (`style-src 'self'`) blocks. If it fails the CSP, stop and report the options; do not loosen the CSP.
7. ApiClient limits (mfe-admin §15 #18): `/users:batch` may be sent as `users%3Abatch`. Reuse mfe-admin's workaround or finding.

## Architecture rules (unchanged; enforce with the existing tooling)
- The 13-component map in .dependency-cruiser.cjs, `npm run arch-lint`, and test/unit/architecture/{layers,arch-lint,layer-rules}.test.ts. A new folder joins a component in the same change; extend the rules rather than loosen them.
- Every Workflow and IAM call is an infrastructure adapter on the SDK ApiClient with route templates. Never send identity, roles, departments or plan headers (WF-UX-1). Every ID is joined before it is shown (WF-UX-2).
- Every mutation sends the record_version you read and one Idempotency-Key per user intent, reused only on automatic retry.
  - On 409, re-read; never retry blindly.
  - A 202 shows the old state, so show "Submitting…" until the change lands.
  - A 503 means nothing changed.
  - Retry only on 429 or 503, and only for reads or keyed calls.
- Keep four vocabularies apart: version, instance, task and Stage state. Stage state stays Tender's words. Engine codes stay upper case in the domain and are mapped to labels in presentation.
- Use the SDK only through public subpaths. No console, no raw storage, no role literals, no dangerouslySetInnerHTML, no tokens, no new Date('YYYY-MM-DD'). Engine times are UTC instants rendered with formatDate; calendar days keep calendarDate.
- i18n: every new string goes in locales/en/stages.json (prefix `stages.`) or a new screen file with its own prefix. catalog.test and tender-text.test must pass.
- Accessibility: the preview and the activity list are keyboard-usable, and status chips are not colour-only. Extend axe in test/browser to cover the new views in light and dark.

## Build order (one small, reviewable change each, with tests)
0. The alpha.10 upgrade, plus the ADR for server state, once I have chosen (blockers 1 and 2).
1. Domain entities and rules for stage runs, with both-path tests. Keep the fixture C7 working by mapping its rows through the new types.
2. Ports, adapters, mappers and the Workflow problem adapter, plus test/contract with the pinned Swagger copies and a contracts check script (copy mfe-admin's approach).
3. C7 read on the API: runs per Stage, status and paused/degraded reasons, progress, assignees, earlier runs and join-failure states.
4. The progress graph viewer as a lazy chunk, with overlays, the step click to B2, and the CSP and budget checks.
5. The C7a route and page.
6. The start preview (picker, steps, waits, Change pickers, override_map), with Start still the fixture action.
7. The freshness adapter (focus plus a 30 s poll), and cross-remote links through navigate.
8. Hardening: e2e against a fake Definition, Execution and IAM (a DEGRADED run, a paused run with an initiator, a 403 on activity, a join failure); the three-engine browser suite with axe; bundle budget; metrics and monitoring checks; docs (LLD revision, ARCHITECTURE.md flows, README catalogue, CHANGELOG [Unreleased] in the repo's format).

## Working rules
- After each step, run `npm run lint`, `npm run arch-lint`, `npm run typecheck`, `npm run test:ci` (95% gate, every src/domain file above 95%) and `npm run budget`, plus `npm run test-browser` after a build when the UI changed.
- Do not invent routes or fields. If something is not in the workflow spec, the IAM spec or the Swagger, stop and list it against the spec's WF-FE-Q or IAM-FE-Q numbers.
- Do not resolve LLD open items yourself. Record the dependency and carry on where you can.
- Never commit secrets. Do not commit, push or open PRs unless I ask.
- Keep the LLD accurate. When something is built, turn its "Planned (WF)" marks into the as-built text and add a revision-history row.

## Definition of done for this milestone
- Inside web-shell, with the API ports switched on against a fake Definition, Execution and IAM:
  - C7 shows each Stage's live run with engine-correct status, reasons, progress and assignees, plus its earlier runs.
  - The progress graph renders under the CSP and a step click opens B2.
  - C7a lists the run's events.
  - The start preview shows the steps, outside waits and eligible-person pickers without starting anything.
- The fixture standalone page still works.
- Lint, arch-lint, typecheck, the coverage gate, contract tests, the bundle budget, the browser and axe suites in three engines and the image smoke test are green.
- A short report lists what remains blocked: the Tender start, Stage list and Stage key routes; the permissions in web-shell's map; the shared components and live-update client; item 21; C16 on IAM; the task-completion host; and the deep links agreed with mfe-dashboard.

Start by reading the documents, then reply with:
1. which of blockers 1–7 you confirmed, could not confirm, or found resolved;
2. the two server-state options with your recommendation;
3. a step-0 to step-2 plan listing the exact files you will create or change;
4. any contradictions between the LLD, the workflow spec, the Swagger and the sibling repos.

Wait for my go-ahead before writing code.
````
