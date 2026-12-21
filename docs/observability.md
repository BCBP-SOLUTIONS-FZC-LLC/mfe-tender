# Observability

How `mfe-tender` follows the Enterprise Platform Observability Standard. The SDK implements the standard for every browser app; its reference is platform-reactcommon's `docs/observability/README.md`, and the registry it validates against is `docs/observability/metric-registry.md` there.

## Identity

Inside web-shell, the remote's own metrics carry:

| Label | Value | Set by |
|---|---|---|
| `domain` | `tender_management` | web-shell's remote manifest, `ownerDomain` of the `tenders` entry |
| `service` | `tenders` | the remote's name (`APP_ID`) |
| `environment` | `local`, `dev`, `test`, `staging` or `prod` | the shell's page identity |

The SDK injects these three. Instrumentation code cannot pass, omit or misspell them, and a data point that tries is dropped.

Every environment's `/remotes/manifest.json` must list `tenders` with `"ownerDomain": "tender_management"`. Under any other domain the SDK refuses this remote's metrics: the names no longer match `<domain>_<service>_`. The points are dropped, and the remote logs `tender metrics disabled` once. The standalone page has no manifest, so it records no metrics.

## Tiers

Each metric was put through the standard's decision tree: (1) would services in other domains emit it with the same meaning? (2) would other Tender Management services? Neither holds for anything below, so all of it is Tier 3.

| Tier | What this remote does |
|---|---|
| 1, `platform_*` | Nothing of its own. The SDK records the browser's `platform_web_*` metrics (HTTP client, remote load, errors, web vitals) for every remote, labelled `mfe="tenders"`. They await governance ratification (platform-reactcommon's `monitoring/registry/platform-web.proposal.json`), so today nothing is exported for them. |
| 2, `tender_management_*` | Nothing. The registry has no `tender_management_*` entry, and services do not invent shared metrics. A concept other Tender Management services would emit with the same meaning goes to platform-gincommon's `registry.json` by registry PR, with its semantic definition, labels, allowed values and aggregation, before anyone uses it. |
| 3, `tender_management_tenders_*` | The metrics below, defined in [`src/infrastructure/telemetry/metrics.ts`](../src/infrastructure/telemetry/metrics.ts) with the SDK's `getServiceMeter`. |

Why the load metrics are not Tier 1: `platform_web_http_client_duration_seconds` will cover this remote's API calls once a tenders API exists, but a *screen load* (one or more reads, then the rows a page shows) is this remote's concept, and today it is served by the fixture adapter with no HTTP at all.

## Metric inventory

| Metric | Type | Labels | Meaning |
|---|---|---|---|
| `tender_management_tenders_loads_total` | counter | `resource`, `outcome` | A screen data load that finished: `success`, or `error` for an API, network or timeout fault (anything the loader throws). The availability SLI. |
| `tender_management_tenders_load_duration_seconds` | histogram | `resource`, `outcome` | Time from starting a screen data load to its result. Buckets: the SDK's `request_duration` preset (1 ms to 10 s). The latency SLI. |
| `tender_management_tenders_actions_total` | counter | `action`, `outcome` | A tender workflow action the user completed (`success`), or that a business rule refused (`failure`, for example a required reason left empty). |
| `tender_management_tenders_step_up_required_total` | counter | `action` | An approver action held back because the login was older than the tenant's MFA window (`useStepUp`). The action itself is not counted in `actions_total`. |
| `tender_management_tenders_llm_calls_total` | counter | `operation`, `outcome` | A call to LLM Retrieval & Generation that finished: `error` for a system or transport fault (5xx, timeout, network), else `success` (a 403, 409, 422 or 429 is R&G's answer; the user-facing refusal is counted in `actions_total`). The availability SLI of the AI features. |
| `tender_management_tenders_llm_call_duration_seconds` | histogram | `operation`, `outcome` | Time from starting an R&G call to its result. Buckets: the SDK's `request_duration` preset. Re-extract (R-4) can take up to 100 s. |

### Label vocabulary

| Label | Values | Cardinality |
|---|---|---|
| `resource` on `loads_total`, `load_duration_seconds` | `tender_list` (C1), `tender_detail` (the workspace's tender), `intake` (C2), `workspace_register` (a workspace page's rows: documents, risks, stages, …), `stage_runs` (C7: a tender's workflow runs and their joins), `stage_activity` (C7a: one page of a run's activity), `llm_preflight` (C8: R-7's required-input check), `llm_grants` (C16: P-1 then P-3) | 8, fixed in code |
| `outcome` on `loads_total`, `load_duration_seconds` | `success`, `error` (the registry's `outcome`: `error` is a system or transport fault) | 2 of the registry's 3 |
| `action` on `actions_total` | `intake_accept`, `intake_reject`, `bid_decision`, `document_upload`, `document_replace`, `document_set_role`, `document_retry`, `kti_reextract`, `kti_accept_suggestion`, `generation_start`, `clarification_draft`, `clarification_respond`, `clarification_accept`, `clarification_follow_up`, `decision_record`, `gap_resolve`, `stage_override`, `stage_workflow_start`, `deliverable_abandon`, `access_restrict`, `access_grant`, `access_revoke`, `tender_withdraw` | 23, fixed in code |
| `action` on `step_up_required_total` | `bid_decision`, `access_restrict`, `access_grant` (a new grant or a changed expiry), `access_revoke` | 4, fixed in code |
| `operation` on `llm_calls_total`, `llm_call_duration_seconds` | `propose_role` (R-6), `re_extract` (R-4), `required_input_check` (R-7), `start_generation` (W-1), `collection_for_tender` (P-1), `collection_grants` (P-3) | 6, fixed in code |
| `outcome` on `llm_calls_total`, `llm_call_duration_seconds` | `success`, `error` | 2 of the registry's 3 |
| `outcome` on `actions_total` | `success`, `failure` (the registry's `outcome`; `error` is unused while actions run against fixtures) | 2 of the registry's 3 |

Every value comes from a TypeScript union in `src/domain/events/tender-events.ts` (`LOAD_RESOURCES`, `LOAD_OUTCOMES`, `TENDER_ACTIONS`, `ACTION_OUTCOMES`, `STEP_UP_ACTIONS`), so a call site cannot pass anything else. No label carries a user, tenant, tender, document, request or session identifier. Largest series count: `load_duration_seconds` with 6 × 2 × 19 buckets per environment.

### What is not a counted load

`loads_total` counts a screen's primary data: the tender list, a tender, the intake inbox, a workspace register, a tender's workflow runs (`stage_runs`) and a run's activity (`stage_activity`). The reference reads behind the start preview and the progress graph (active workflows, a version's steps and BPMN, department members, level labels, names) are best effort: a failure shows its own message on the page ("The workflow's steps could not be loaded", "The progress graph could not be drawn") and is not counted. Add a resource value here and in `LOAD_RESOURCES` if an SLO ever needs them.

### How loads are measured

Every tender page reads through one loader (`useFixture` in `src/presentation/features/tender/useTenderData.ts`, on the SDK's `useApi`). It calls the `TenderTelemetry` port's `loadStarted(resource)` before the read and the returned function once with `success` or `error`; the infrastructure adapter (`loadStarted` in `metrics.ts`) times it with `performance.now()` and records the counter and the histogram under the same labels. A load the SDK supersedes (the inputs changed) is never finished, so it is not counted. The two Workflow loads, `stage_runs` (`useStageRuns`) and `stage_activity` (`useRunActivity`), call the same `loadStarted` from inside their TanStack Query functions, so a retry or a refresh is a new load.

### Logs and traces

Everything this remote logs, measures or traces goes through the platform SDK: logs through `getLogger` (`/logging`), metrics through `getServiceMeter` (`/metrics`), traces by the SDK's HTTP client, which opens the request span and injects `traceparent` for its own origin only. This remote opens no span of its own: web-shell does not share the SDK's `/tracing` subpath, so importing it fails to load (the ask is `docs/lld/web-shell-share-tracing-ask.md`). There is no `console`, OpenTelemetry, Prometheus or web-vitals client in `src/`; `test/unit/sdk/telemetry-through-sdk.test.ts` and the ESLint `no-console` rule enforce it.

| Signal | Where | What |
|---|---|---|
| Log `warn` | `observeLlm` (`src/infrastructure/telemetry/observed-llm.ts`) | `R&G call failed`: operation, adapter, status, `errorCode`, `traceId`, for a 5xx, timeout or network fault. A refusal is `info` (`R&G call refused`). An abort (Cancel, leaving the page) is not logged. |
| Log `warn` | `useFixture` | `tender data failed to load`: the SDK's problem type and request id. |
| Log `warn` | `metrics.ts` | `tender metrics disabled`, once (no owning domain). |
| Span | the SDK HTTP client | One request span per R&G call, with `traceparent` injected; the log line above carries the response's trace id. |

Never on a span, a log or a label: document text, tender content, user text, tokens or identity headers. Only the operation, status, error code and trace id. The SDK scrubs sensitive keys again before it sends.

### Adding a metric

1. Use the decision tree first. A concept that other domains share is a Tier 1 `platform_*` metric, and one that other Tender Management services share is a Tier 2 `tender_management_*` metric. Both need a registry PR, and the remote never names them itself.
2. Otherwise, add it to `METRICS` in `src/infrastructure/telemetry/metrics.ts` as `tender_management_tenders_<metric>`. Counters end in `_total` and histograms in `_seconds`. Give each label a closed value set in `src/domain/events/tender-events.ts`, and add a `record…` function for call sites.
3. Add it to the inventory and the vocabulary above, to `VOCAB` in `test/unit/monitoring/monitoring.test.ts`, and to the dashboard. `test/unit/metrics` and `test/unit/monitoring` fail until every declared metric is recorded, documented and shown.

## SLIs and SLOs

Defined in [`monitoring/slo/tenders.slo.yml`](../monitoring/slo/tenders.slo.yml) (Sloth `prometheus/v1`), enforced by the burn-rate alerts below.

| SLO | SLI | Objective | Window |
|---|---|---|---|
| Load availability | `loads_total{outcome="success"}` / all `loads_total` | 99.5% | 28 days |
| Load latency | successful loads within 2 s (`load_duration_seconds_bucket{outcome="success",le="2"}`) / successful loads | 95% | 28 days |
| AI call availability | `llm_calls_total{outcome="success"}` / all `llm_calls_total` (a 403, 409, 422 or 429 is an answer, so `success`) | 99% | 28 days |

Browser metrics depend on telemetry consent, so the SLIs are ratios over consenting users, not counts of all traffic: alert on ratios, never on volume. The objectives are starting points while the screens run on fixtures (a fixture load almost never fails and takes milliseconds); revisit them when a tenders API is behind the loader. Product usage (`actions_total`, `step_up_required_total`) has no SLO: it describes behaviour, not health.

## Dashboards, recording rules, alerts, HPA

| Artifact | File | Checked by |
|---|---|---|
| Recording and alert rules | [`monitoring/prometheus/tenders.rules.yml`](../monitoring/prometheus/tenders.rules.yml) | `npm run rules-check` (promtool `check rules` and the unit tests in `tenders.rules.test.yml`), `test/unit/monitoring` |
| SLO definitions | [`monitoring/slo/tenders.slo.yml`](../monitoring/slo/tenders.slo.yml) | `test/unit/monitoring` (queries, objectives = alert thresholds) |
| Grafana dashboard (`uid` `mfe-tender`) | [`monitoring/grafana/tenders.json`](../monitoring/grafana/tenders.json) | `npm run dashboards-check` (promtool on every panel query), `test/unit/monitoring` |

Recording rules (`tender_management_tenders:<metric>:<operation>`, every aggregation keeps `domain`, `service`, `environment`):

| Rule | What |
|---|---|
| `:load_error_ratio:rate5m`, `rate30m`, `rate1h`, `rate6h` | Availability SLI over the burn-rate windows |
| `:loads:rate1h` | Traffic guard for the alerts |
| `:loads_by_resource:rate5m` | Loads per second by resource and outcome |
| `:load_slow_ratio:rate1h` | Latency SLI: share of successful loads over 2 s |
| `:load_duration_seconds:p95_15m` | p95 of successful loads by resource |
| `:actions:rate5m`, `:action_failure_ratio:rate1h`, `:step_up_required:increase1d` | Usage |

Alerts (multi-window burn rates on the 0.5% error budget; each needs at least one load a minute over the hour):

| Alert | Fires when | Severity |
|---|---|---|
| `TenderLoadErrorBudgetBurnFast` | error ratio > 7.2% (14.4×) over both 1h and 5m, for 2m | critical (page) |
| `TenderLoadErrorBudgetBurnSlow` | error ratio > 3% (6×) over both 6h and 30m, for 15m | warning (ticket) |
| `TenderLoadsSlow` | over 10% of successful loads slower than 2 s over 1h, for 15m | warning (ticket) |

The platform's Prometheus loads the rule file and Grafana provisions the dashboard from this repository; this repository does not deploy them. Browser health for every remote (remote load, HTTP client, errors, web vitals) is platform-reactcommon's `monitoring/` (`platform-web.json`, `platform-web.rules.yml`), filtered by `mfe="tenders"`.

**HPA:** not applicable. The image is static nginx and the remote's code runs in the browser; nothing scales on these metrics.

## Example queries

```promql
# Load availability per environment over the last day
1 - sum by (environment) (increase(tender_management_tenders_loads_total{outcome="error"}[1d]))
  / sum by (environment) (increase(tender_management_tenders_loads_total[1d]))

# p95 load time of the tender list
histogram_quantile(0.95, sum by (le) (rate(tender_management_tenders_load_duration_seconds_bucket{resource="tender_list",outcome="success"}[15m])))

# Actions per minute, by action and outcome
sum by (action, outcome) (rate(tender_management_tenders_actions_total{environment="prod"}[5m])) * 60

# Share of actions refused by a business rule
sum by (action) (rate(tender_management_tenders_actions_total{outcome="failure"}[1h]))
  / sum by (action) (rate(tender_management_tenders_actions_total[1h]))
```

## Migration

There is nothing to migrate. Every metric here was introduced under the standard (the action and step-up counters with the first inventory, the load counter and histogram on 2026-11-11); none replaces a legacy name, so there is no parallel emission or sunset period. Renaming or removing one later follows the standard's process: emit old and new in parallel, move the dashboard, alerts, recording rules and SLOs, deprecate, then remove after the agreed sunset, with a CHANGELOG entry at each step.

## CI enforcement

| Standard requirement | Where |
|---|---|
| Namespace classification (Tier 3 prefix `<domain>_<service>_`; no `platform_*`, registry or legacy name), naming, `_total` / `_seconds` suffixes, required labels, prohibited labels, label vocabulary | `test/unit/metrics/metrics.test.tsx` (`npm test`), on the SDK's rendered inventory. The SDK's `getServiceMeter` also throws `InvalidMetricError` at registration |
| The same rules through the SDK's meters, metrics created outside the SDK, literal names and labels, and the inventory table above | `npm run metrics-check` ([`.github/scripts/metrics-check.mjs`](../.github/scripts/metrics-check.mjs)), in Validate / Quality |
| Shared-registry compliance through platform-gincommon's `metricslint check -strict` | [`.github/workflows/validate-metrics.yml`](../.github/workflows/validate-metrics.yml). It builds `metricslint` at the gincommon commit the installed SDK's registry copy came from |
| Rules, SLOs and dashboard use only this remote's metrics, labels and values; every metric is shown; alerts have runbooks; SLO objectives = alert thresholds | `test/unit/monitoring/monitoring.test.ts` (`npm test`) |
| Rule syntax and alert behaviour; dashboard PromQL syntax | `npm run rules-check`, `npm run dashboards-check` (promtool in `prom/prometheus`, pinned by digest), in Validate / Quality |

To produce the inventory locally:

```powershell
$env:METRICS_INVENTORY_FILE = "$env:TEMP\tender-metrics.prom"; npm run metrics:inventory
```

## Runbooks

### TenderLoadErrorBudgetBurnFast

Tender screens fail to load at more than 14.4 times the rate the 99.5% SLO allows, over both the last hour and 5 minutes. At this rate the month's budget is gone in about two days.

1. Dashboard `mfe-tender`, *Load error ratio by resource*: one resource or all? One resource points at that read (a register, the list, intake); all of them at the data source or the shell.
2. Logs: the remote's `warn` `tender data failed to load` lines in the same window carry the SDK's problem type and request id (`{ error }`).
3. Browser health: platform-reactcommon's `platform-web` dashboard, `mfe="tenders"`: a remote-load or HTTP-client failure there explains a load error here.
4. A deploy in the window (new image or a new manifest `integrity`)? Roll the shell's manifest entry back to the previous version.

### TenderLoadErrorBudgetBurnSlow

The same failure at 6 times the allowed rate over 6 hours and 30 minutes: not an outage, but the budget will not last the month. Follow the fast-burn steps without paging; look for one resource or one environment, and open a fix or a ticket for the data source's owner.

### TenderLoadsSlow

Over 10% of successful loads took more than 2 s for an hour. Check *Load time p95 by resource* for the screen, then the shell's Core Web Vitals and, once a tenders API exists, its server latency (`platform_http_request_duration_seconds`) for the same window. Slow devices and networks raise browser-side times without a server change: compare environments before acting.

### TenderAiCallErrorBudgetBurnFast

R&G calls are failing with 5xx, timeouts or network faults fast enough to exhaust the 28-day budget (over 14.4% in both the last hour and the last 5 minutes). Only the AI controls are affected (Re-extract, Generate and its pre-flight, the role proposal at upload, the access diagnosis); every other screen works.

1. Find the operation: the dashboard's *R&G call error ratio by operation*, or `tender_management_tenders:llm_calls_by_operation:rate5m`.
2. Read the remote's `R&G call failed` warnings in the same window: `status`, `errorCode` (for example `RETRIEVAL_FAILED`, `SCOPE_STORE_UNAVAILABLE`, `INFERENCE_UNAVAILABLE`) and the `traceId`, which finds R&G's side of the call.
3. A timeout on `re_extract` alone is usually the 100 s wait, not a fault of the remote: check R&G's own dashboard for inference latency.
4. To stop users hitting it while it is fixed, turn the `tenders.ai-preview` flag off, or leave `LLM_ADAPTER` on the fixture, which hides the AI controls. Nothing else in the remote depends on R&G.
5. A fault only on one environment after a deploy: check the shell's `/remotes/manifest.json` and the gateway route to R&G.

### TenderAiCallErrorBudgetBurnSlow

The same, slower: over 6% of R&G calls failed in both the last 6 hours and the last 30 minutes. Follow the fast-burn steps; there is time to find the operation and the `errorCode` before the budget is spent. A steady `QUOTA_EXHAUSTED` is not this alert (it is an answer, counted as `success`): see the actions' refused share on the dashboard.

### The metrics gate is red

- **`test/unit/metrics` fails.** The assertion names the metric and the rule. Fix the definition in `src/infrastructure/telemetry/metrics.ts`. A shared-tier name (`platform_*`, or `tender_management_*` without the `tenders_` part) needs a registry PR, not a code change here.
- **`test/unit/monitoring` fails.** A rule, SLO or panel names a metric, label or value the remote does not define (fix the query), a metric is missing from the dashboard, an alert lacks its runbook heading here, or an SLO objective and its alert threshold disagree.
- **`rules-check` or `dashboards-check` fails.** promtool's message names the rule or panel. For an alert unit test, compare `exp` and `got`; change the rule or the test only with the reason in the PR.
- **`metricslint` fails but the tests pass.** The registry or the linter moved ahead of the SDK. Read the error, then either fix the definition or raise it with platform-reactcommon.
- **The gincommon checkout fails.** `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN` is missing, or lacks Contents:Read on platform-gincommon.

### Production shows no tender metrics

Check the manifest's `ownerDomain` (see [Identity](#identity)), then look for the remote's `tender metrics disabled` log, and check telemetry consent: without the `telemetry` category, the SDK discards each interval.
