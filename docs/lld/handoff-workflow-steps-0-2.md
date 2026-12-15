# Handoff: Workflow work in mfe-tender, steps 0–2 (2026-12-01)

Branch `chore/platform-alpha-10` (not committed). Based on [mfe-tender-lld.md](mfe-tender-lld.md) v1.8 and [implementation-prompt.md](implementation-prompt.md). Owners are the teams the LLD §15 names.

## Done

| Step | What | Where | Proof |
|---|---|---|---|
| 0 | Platform packages `1.0.0-alpha.10` (web-shell `v0.5.0`'s version) | `package.json`, lockfile, docs, CHANGELOG | typecheck, lint, arch-lint, `test:ci` |
| 0 | ADR 0007: TanStack Query allowed in `presentation` and `app` only; SWR, axios, ky still banned | `docs/adr/0007-…`, `.dependency-cruiser.cjs`, `dependency-rules.test.ts`, `arch-lint.test.ts` | arch-lint, tests |
| 1 | Stage run domain: `entities/stage-run.ts`, `rules/stage-runs.ts`; `StageWorkflow.runs`; old Running/Complete/Pending/Waiting codes retired; fixture Stages page shows status, progress, assignees, pause reason, "Needs attention", earlier runs | `src/domain`, `StagesPage.tsx`, `stages.json`, fixtures | `test/unit/domain/stage-runs.test.ts`; domain files above 95% |
| 2 | Five ports (`workflow-ports.ts`); Definition, Execution and IAM adapters; mappers; problem reader; polling event source; fixture adapters; `createWorkflowServices` (all fixtures) | `src/infrastructure/api/`, `src/app/providers/composition.ts` | `test/contract/` against SHA-256-pinned Swagger, `test/unit/infrastructure/workflow-adapters.test.ts` |

Last full run: 493 tests, 98.9% statements, bundle budget green, `contracts:check` green. **Not run:** `npm run test-browser` (Playwright, axe) and the image smoke test.

## Not done (the build order continues)

| Step | Work | Owner |
|---|---|---|
| 3 | **Done 2026-12-01** (LLD v1.9): TanStack Query, `loadStageRuns`, `useStageRuns`, provider, Stages page shows joined runs; off until `WORKFLOW_ADAPTERS.runs` is `api` | mfe-tender |
| 4 | **Done 2026-12-01** (LLD v1.10): lazy bpmn-js graph, step click to B2 via `navigate`, no CSP violation in Chromium and WebKit; **Firefox not run locally**; budget `total` raised to 340 KB | mfe-tender |
| 5 | **Done 2026-12-01** (LLD v1.11): `StageRunPage`, `StageActivityPage`, `stage_runs` / `stage_activity` load resources | mfe-tender |
| 6 | **Done 2026-12-02** (LLD v1.12): `StartPreviewPanel`; Start still the fixture action, labelled not live; D2 link path assumed | mfe-tender |
| 7 | **Done 2026-12-02** (LLD v1.13): freshness through `useStageRuns`, event filter, all cross-remote links through `navigate`; item 13 (two routers) still open | mfe-tender, web-shell |
| 8 | **Done 2026-12-02** (LLD v1.13 text): e2e over the real adapters against a fake backend, lazy chunk through the container, axe on every new view, three-engine browser suite (Firefox in the Linux container), image build and smoke, four review agents and their fixes | mfe-tender |

## Decisions and facts to know

- **Stage key:** `StageWorkflow.id` stands for the `business_key` Tender will send. The real key is not defined by any route yet.
- **C7 read is gated on `read:tender`** until the Workflow permissions reach web-shell's map.
- **New shared module:** `frontend-sdk/http` is now a consumed subpath. The preset shares it; the shell must provide it. This is a runtime-contract change (run `contract-change-reviewer` before the PR).
- **No workflow spec file exists** at `docs/workflow-product-screen-spec.md`. Work used the Swagger and LLD. Anything the spec decides (WF-UX numbers, §5.3 hand-off) is unconfirmed.
- **Inferred, not in the Swagger:** `failedBranches` uses node keys of `INSTANCE_DEGRADED` events; pause initiator (system or admin) is inferred from whether `INSTANCE_PAUSED` has an actor.
- **Allowlisted** in the role-name test: `fixture-workflow.ts`, `workflow-mappers.ts`, `entities/workflow.ts` (IAM level codes are data).

## Open items and owners

| Item (LLD §15) | What is needed | Owner |
|---|---|---|
| 15 | Tender Service routes: Stage list, Stage → workflow binding, `POST /tenders/:id/workflows` (start, concurrent cap), Tender Admin interventions, `GET /tenders:batch`. Blocks the real start and the real Stage list | Tender Service, Workflow, product |
| 16 | Add `read:workflows`, `start:workflows`, `manage:workflow-runs` to web-shell `src/domain/rules/permissions.ts` (draft the change; not applied) | web-shell, mfe-tender |
| 17 | Deploy this remote with web-shell `v0.5.0` or later; frame ownership | mfe-tender, web-shell |
| 18 | Shared Workflow and identity components (live-update client, join loader, chips, picker, BPMN viewer, problems panel, problem adapter) | platform-reactcommon, web-shell |
| 19 | Decided: TanStack Query (ADR 0007) | mfe-tender (done) |
| 20 | Live updates for Tender Admins; polling every 30 s meanwhile | Stream Gateway, Execution |
| 21 | Swagger vs spec: task vs instance `record_version`, optional `reason`, `200` vs `202`, `AssigneeMode` wording, `node_key` format. Needed before C7b | Workflow |
| 22 | Deep links into this remote for B1/B2 and notifications | mfe-tender, mfe-dashboard, drafting |
| 23 | Completing tasks from Tender screens (host screen, `result_json` keys) | Tender Service, product, mfe-tender |
| 24 | bpmn-js licence, lazy-chunk size, CSP check | mfe-tender |
| 25 | C16 onto IAM TAC-1/2/3 with `manage:tender-access` | mfe-tender, IAM |

Gated, ask before starting: start through Tender (needs 15), C7b interventions (needs 16 and 21), C16 on IAM (25), dropping this remote's own frame (17).

## How to resume

```bash
export NODE_AUTH_TOKEN=$(gh auth token)
git checkout chore/platform-alpha-10
npm ci
npm run typecheck && npm run lint && npm run arch-lint && npm run test:ci && npm run budget
npm run test-contract            # Swagger contract tests
npm run contracts:check          # sources in ../docs vs the pin
```

Before a PR: add the changelog entries (already under `[Unreleased]`), run `invariant-reviewer`, `constitution-reviewer`, `contract-change-reviewer` and `docs-consistency-reviewer`, and run `npm run test-browser` after a build. Suggested split: step 0 as its own PR (it needs the matching web-shell deploy), steps 1–2 as a second.


## Final report (2026-12-02)

**State:** steps 0–8 are built and uncommitted on `chore/platform-alpha-10`. Gates: typecheck, lint, arch-lint, `test:ci` (558 tests, 58 files, 97.75 / 95.86 / 98.53 / 98.15, domain above 95%), build, budget (318.3 of 340 KB), metrics-check, `contracts:check`, image build and smoke (24 passed, 1 skipped). Browser suite: 48 of 51 pass in Chromium, Firefox and WebKit; the 3 failures are one case, the dark-theme contrast on `.text-amber-700` (`components/ui.tsx`, a deadline colour that depends on today's date), which also fails on the base commit. Not run: Trivy and Hadolint.

**What remains blocked or open, with owners**

| Item | Why | Owner |
|---|---|---|
| Tender start, Stage list and Stage key routes (LLD §15 item 15) | Proposed; `WORKFLOW_ADAPTERS` stays all `fixture`, Start is a fixture action | Tender Service, Workflow, product |
| `read:workflows`, `start:workflows`, `manage:workflow-runs` in web-shell's map (item 16) | Absent; C7 read is gated by `read:tender` | web-shell, mfe-tender |
| Shared Workflow components and live-update client (items 18, 20) | No home; a 30 s poll stands in (`RunEventSource` is the seam) | platform-reactcommon, Stream Gateway, Execution |
| Swagger vs spec (item 21) | Blocks C7b admin interventions | Workflow |
| Deep links into this remote, completing tasks from Tender screens, C16 on IAM (items 22, 23, 25) | Open | mfe-tender, mfe-dashboard, Tender Service, IAM |
| Two routers, one URL (item 13) | `navigate` fixes outgoing links only | web-shell, mfe-tender |
| Plan limit `tender_limit_reached`, the Tender count for billing, billing deep links (items 26–28, `commercial-tender-asks.md`) | Commercial spec v0.2; no Tender route or SDK UpgradePrompt yet | Tender Service, platform-reactcommon, web-shell, mfe-billing |
| Sidebar User management target | Still `/dashboard/user-management` (dashboard app); mfe-admin serves `/admin/users` (app `admin`). Product call | product, mfe-tender |
| D2 path | `<workspace>/workflows/<id>` under app `workflows` is assumed from `mfe-workflow-designer`'s routes | mfe-workflow-designer, mfe-tender |

**Traps to clear before flipping any adapter to `api`** (found in review, dormant today)
1. `createWorkflowServices` takes `tenantId` as `() => undefined` by default and nothing supplies it, so the IAM reads would throw `MissingWorkspaceError`. Wire the session context's tenant id first.
2. With the runs on the API, the Stages tab shows the joined runs and the fixture Start would change nothing visible, while the Stage run page reads the repository's Stage list, not the edited rows. Hide the fixture Start when `joinRuns` is true, and make `useStageRunView` read the same rows.
3. The reference reads behind the start preview and the graph are not counted loads (documented in `docs/observability.md`).

**Before the PRs:** commit in two PRs (step 0 needs the matching web-shell `v0.5.0` deploy; steps 1–8 follow). `docs/lld/implementation-prompt.md` and this handoff are untracked working files; decide whether to keep them.

## Aligned with web-shell `v0.6.0` and its tests (2026-12-15)

| Item | Change |
|---|---|
| Platform packages | `1.0.0-alpha.11` (web-shell's); typecheck, lint, arch-lint and `test:ci` pass (coverage 97.63 / 95.61 / 98.42 / 98.05) |
| Tenders sub-menu ask | Met by web-shell: closed ([ask](web-shell-tenders-submenu-ask.md)) |
| LLD item 16 (Workflow permissions) | Done in web-shell's map. Still open: `read:workflows` is not granted to `member` | 
| Plan & Billing | web-shell now mounts `billing`; Commercial items 26–28 unchanged |
| To watch | web-shell no longer sets `data-theme="dark"` (it is `light` in every theme, the palette is in `html[data-palette]`); this remote's dark styles should be checked against the shell's themes 2–5 |
