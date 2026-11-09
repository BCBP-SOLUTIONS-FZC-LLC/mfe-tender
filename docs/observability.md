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

| Tier | What this remote does |
|---|---|
| 1, `platform_*` | Nothing. The SDK records the browser's `platform_web_*` metrics (HTTP client, remote load, errors, web vitals) for every remote, labelled `mfe="tenders"`. They are still awaiting governance ratification, so today nothing is exported for them. |
| 2, `tender_management_*` | Nothing. The registry has no `tender_management_*` entry. A metric that other Tender Management services would emit with the same meaning goes to platform-gincommon's `registry.json` by registry PR before anyone uses it. |
| 3, `tender_management_tenders_*` | The metrics below, defined in [`src/infrastructure/telemetry/metrics.ts`](../src/infrastructure/telemetry/metrics.ts) with the SDK's `getServiceMeter`. |

## Metric inventory

| Metric | Type | Labels | Meaning |
|---|---|---|---|
| `tender_management_tenders_actions_total` | counter | `action`, `outcome` | A tender workflow action the user completed (`success`), or that a business rule refused (`failure`, for example a required reason left empty). |
| `tender_management_tenders_step_up_required_total` | counter | `action` | An approver action held back because the login was older than the tenant's MFA window (`useStepUp`). The action itself is not counted in `actions_total`. |

### Label vocabulary

| Label | Values | Cardinality |
|---|---|---|
| `action` on `actions_total` | `intake_accept`, `intake_reject`, `bid_decision`, `document_upload`, `clarification_draft`, `decision_record`, `gap_resolve`, `stage_override`, `deliverable_abandon`, `access_restrict`, `access_grant`, `access_revoke`, `tender_withdraw` | 13, fixed in code |
| `action` on `step_up_required_total` | `bid_decision`, `access_restrict` | 2, fixed in code |
| `outcome` | `success`, `failure` (the registry's `outcome` label; `error` is unused while actions run against fixtures) | fixed by the registry |

`action` and `outcome` take values from TypeScript unions (`TENDER_ACTIONS`, `ACTION_OUTCOMES`, `STEP_UP_ACTIONS`), so a call site cannot pass anything else. No label carries a user, tenant, tender or document identifier.

### Adding a metric

1. Use the decision tree first. A concept that other domains share is a Tier 1 `platform_*` metric, and one that other Tender Management services share is a Tier 2 `tender_management_*` metric. Both need a registry PR, and the remote never names them itself.
2. Otherwise, add it to `METRICS` in `src/infrastructure/telemetry/metrics.ts` as `tender_management_tenders_<metric>`. Counters end in `_total` and histograms in `_seconds`. Give it fixed label values, and add a `record…` function for call sites.
3. Add it to the table above. `src/tests/unit/metrics` fails until every declared metric is recorded and passes the rules.

## Example queries

```promql
# Actions per minute, by action and outcome
sum by (action, outcome) (rate(tender_management_tenders_actions_total{environment="prod"}[5m])) * 60

# Share of actions refused by a business rule
sum by (action) (rate(tender_management_tenders_actions_total{outcome="failure"}[1h]))
  / sum by (action) (rate(tender_management_tenders_actions_total[1h]))

# Approver actions waiting on MFA
sum by (action) (increase(tender_management_tenders_step_up_required_total[1d]))
```

## Dashboards, alerts, recording rules, SLOs, autoscaling

There are no dashboards, alert rules, recording rules, SLOs or HPA references for this remote.

- The two counters describe how people use the product. They do not describe its health, so no alert pages on them.
- The remote's availability and latency SLOs are the browser's Tier 1 metrics (remote load, HTTP client, errors). Their dashboard and rules are platform-reactcommon's `monitoring/` (`platform-web.json`, `platform-web.rules.yml`), split by `mfe="tenders"`.
- The image is static nginx, and nothing scales on a metric.

## Migration

There is nothing to migrate. The remote emitted no metrics before this inventory, so there are no legacy names, parallel emission or sunset period.

## CI enforcement

| Check | Where |
|---|---|
| Namespace, suffixes, required labels, prohibited labels, registry names and label vocabulary for every metric in `src/infrastructure/telemetry/metrics.ts` | `src/tests/unit/metrics/tender-metrics.test.tsx` (`npm test`). The SDK's `getServiceMeter` also throws `InvalidMetricError` at registration. |
| The same rules through the SDK's meters, plus literal names and the inventory table | `npm run metrics-check` ([`.github/scripts/metrics-check.mjs`](../.github/scripts/metrics-check.mjs)), in Validate / Quality |
| The same inventory through platform-gincommon's `metricslint check -strict` | [`.github/workflows/validate-metrics.yml`](../.github/workflows/validate-metrics.yml). It builds `metricslint` at the gincommon commit the installed SDK's registry copy came from. |

To produce the inventory locally:

```powershell
$env:METRICS_INVENTORY_FILE = "$env:TEMP\tender-metrics.prom"; npm run metrics:inventory
```

## Runbook: the metrics gate is red

- **`src/tests/unit/metrics` fails.** The assertion names the metric and the rule. Fix the definition in `src/infrastructure/telemetry/metrics.ts`. A shared-tier name (`platform_*`, or `tender_management_*` without the `tenders_` part) needs a registry PR, not a code change here.
- **`metricslint` fails but the tests pass.** The registry or the linter moved ahead of the SDK. Read the error, then either fix the definition or raise it with platform-reactcommon (`metrics:parity` should have caught the gap).
- **The gincommon checkout fails.** `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN` is missing, or lacks Contents:Read on platform-gincommon.
- **Production shows no tender metrics.** Check the manifest's `ownerDomain` (see [Identity](#identity)), then look for the remote's `tender metrics disabled` log, and check telemetry consent. Without the `telemetry` category, the SDK discards each interval.
