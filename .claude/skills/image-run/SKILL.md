---
name: image-run
description: Run mfe-tender end to end the way CI's image jobs do - production build, the Playwright suite in Chromium, Firefox and WebKit, the nginx image with the smoke script and the smoke suite - then sort each failure into a known cause or a real regression with the evidence, and clean up. This remote's counterpart of platform-reactcommon's /stack-run (there is no integrated stack here). Use when a change touches nginx, the Dockerfile, index.html, rsbuild.config.ts, routing, bootstrap or the theme, or before a release.
argument-hint: "[optional Playwright filter, e.g. --project=webkit -g logout]"
disable-model-invocation: true
---

# /image-run

Run the browser suite and the image checks, and report what failed and why. A few minutes; never cut it short with a fixed sleep. References: [`test/browser/README.md`](../../../test/browser/README.md), [`test/smoke/README.md`](../../../test/smoke/README.md), [`docs/runbook-image-scan.md`](../../../docs/runbook-image-scan.md).

## 0. Preconditions

```bash
docker info --format '{{.ServerVersion}}'            # Docker running (for steps 2-3)
gh auth status                                       # the image build reads GitHub Packages
export NODE_AUTH_TOKEN="$(gh auth token)"            # never echo it; the guard-secrets hook blocks printing it
npm ci
npx playwright install chromium firefox webkit       # once per @playwright/test version
lsof -iTCP:18080 -sTCP:LISTEN                        # nothing on 18080 (the smoke script's port)
```

## 1. Browser suite (production standalone build)

```bash
mkdir -p test-results
npm run build > test-results/build.log 2>&1; echo build_exit=$?
npm run test-browser -- $ARGUMENTS > test-results/browser.log 2>&1; echo browser_exit=$?
grep -E "passed|failed|flaky|skipped|did not run" test-results/browser.log | tail -6
```

Run the long commands with `run_in_background` and wait for the notification. `global-setup.ts` serves `dist/` with the document policy from `nginx/document-headers.conf`; there is no identity provider, so the page is anonymous.

## 2. Image and smoke script

```bash
docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -t mfe-tender-ci-test . > test-results/image.log 2>&1; echo image_exit=$?
IMAGE=mfe-tender-ci-test bash .github/scripts/smoke-tests.sh; echo smoke_exit=$?
```

The script checks the size (≤ 200 MB), `/healthz`, `/`, `/remoteEntry.js` (`__platform_mfe_tenders`), no `.map` files, then runs `test/smoke` against `127.0.0.1:18080`. To run the smoke suite alone against a running container: `SMOKE_BASE_URL=http://127.0.0.1:18080 npm run test-smoke`.

## 3. Sort each failure

Count the summary, not individual `✘` marks: a test that failed once and passed on retry is flaky. For each test in the final `failed` list:

1. Match its error against [`../ci-triage/known-causes.md`](../ci-triage/known-causes.md).
2. Otherwise collect the evidence before forming a theory:
   - the assertion and the trace: `npx playwright show-trace test-results/<test>/trace.zip`;
   - a CSP violation or blocked resource in the trace's console (the document policy allows only `'self'`);
   - for the image: `docker logs` of the container the smoke script started (rerun it with the trap disabled if needed), `curl -sI http://127.0.0.1:18080/<path>` for headers.
3. Re-run only that test in one engine to tell flaky from real: `npx playwright test --project=chromium -g "<title>"`.

A real regression gets a fix with a test (`/ci-triage` step 4 onwards); a new signature goes into `known-causes.md`.

## 4. Clean up

```bash
docker ps -q --filter ancestor=mfe-tender-ci-test | xargs -r docker rm -f
docker image rm mfe-tender-ci-test
```

Always, unless the user asked to keep the image to look at it. `dist/` and `test-results/` (with the logs) stay; both are git-ignored.

## 5. Report

The final counts per engine (passed, failed, flaky, skipped), the smoke result, the image size; each failure with its cause, evidence and owner (this remote, the SDK, web-shell, the base image); and that the container and image are removed.
