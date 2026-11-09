# Runbook: coverage gate

`validate-test` fails when any of statements, branches, functions, or lines on `src/**/*.{ts,tsx}` is under **95%**. The script is [`.github/scripts/coverage-gate.mjs`](../.github/scripts/coverage-gate.mjs). It reads `coverage/coverage-summary.json`. Vitest itself does not enforce the number.

## Reproduce

```bash
npm ci
npm run test:ci
```

`COVERAGE_THRESHOLD` overrides the number for a local experiment. CI does not set it.

## What usually dropped it

- A new branch in a page or layout without an assertion in `src/tests/e2e`.
- `vitest.config.ts` must stay separate from `rsbuild.config.ts`. The test runner does not load the federation plugin.

## Fix

Add or adjust a test, then re-run `npm run test:ci`. Do not lower the threshold in CI to make the job green.
