---
name: ci-triage
description: Diagnose a failed GitHub Actions run of mfe-tender (CI, Validate / Test, Quality, Metrics, the image jobs, Changelog check, release) from its run or job URL - fetch the failed jobs' logs and artifacts, match them against the repository's known failure causes, reproduce locally, and propose the smallest fix with a test. Use when the user reports a failed run or a red check.
argument-hint: "<run URL | job URL | run id>"
---

# /ci-triage

Find why `$ARGUMENTS` failed, prove it, and fix it at the cause.

## 1. Collect

```bash
bash .claude/skills/ci-triage/fetch-failures.sh "$ARGUMENTS" "<scratchpad>/ci-triage"
```

It prints the run (workflow, event, branch, commit), every job's result with its failed steps, each failed job's error lines and Vitest/Playwright summaries, and downloads the artifacts (`coverage-report-<sha>`, `sbom-<sha>`, `metrics-inventory-<sha>`, the Playwright report). The full logs are in the out dir.

Establish first:
- **Which run is it?** Branch and commit: a run on `main` may predate a fix still on a branch.
- **Is it new?** Find the last green run of the same workflow and job, and diff what changed: code, runner image, Node, the platform packages, tool versions.
- **Which job owns it?** `ci.yml` calls `validate-test.yml`, `validate-quality.yml`, `validate-metrics.yml` and `validate-dependencies.yml`; `release.yml` calls the same four at the tag. The job map is in [`docs/pipeline/README.md`](../../../docs/pipeline/README.md) and `.claude/operations.md`.
- **Real failures vs expected ones:** in Playwright output a test that failed once and passed on retry is flaky, not failed; read the summary counts.

## 2. Match

Compare the signature with [`known-causes.md`](known-causes.md). A match is a strong lead, not proof. The runbooks have the job-by-job detail: `docs/runbook-coverage-gate.md`, `docs/runbook-image-scan.md`, `docs/runbook-release.md`.

## 3. Reproduce before fixing

Reproduce the failure locally in the same conditions, then show the fix removes it:

| Job | Local command |
|---|---|
| Validate / Test | `npm ci && npm run test:ci && npm run build && npm run -s budget` |
| Validate / Quality | `npm run lint -- --max-warnings 0 && npm run arch-lint && npm run metrics-check && npm run typecheck` |
| Browser tests | `npm run build && npm run test-browser` (add `--project=webkit`, `--repeat-each=5` for a flake) |
| Smoke tests | `docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -t mfe-tender-ci-test . && IMAGE=mfe-tender-ci-test bash .github/scripts/smoke-tests.sh` |

Slowness: run Vitest with `--maxWorkers=2` and coverage on. Never print `NODE_AUTH_TOKEN` (the `guard-secrets.sh` hook blocks it).

When it cannot be reproduced, say so and state what the evidence does and does not show; do not present a guess as the cause.

## 4. Fix

- The smallest change at the cause, with a test that fails without it (for a flaky test: show the old version fails under the reproduced condition and the new one passes).
- Test-only fixes stay test-only; a change to `src/` or the build gets a CHANGELOG entry under `[Unreleased]`.
- Never lower the coverage gate, add `exit-code: 0`, or skip a test to make a job green.
- Add the new signature (with the run URL) to `known-causes.md`.
- Fix on the failing PR's branch, or a new branch from `main` for a `main` failure; push and open the PR only with the user's go-ahead.
