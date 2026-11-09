# Pipeline

How GitHub Actions builds, tests, and publishes `mfe-tender`. Workflows live in [`.github/workflows/`](../../.github/workflows). Scripts they call live in [`.github/scripts/`](../../.github/scripts).

Six workflow files. Markdown-only pushes and pull requests skip `ci.yml` (`paths-ignore: '**.md'`). A commit that also touches code still runs.

| Workflow | When | What it decides |
|---|---|---|
| [`ci.yml`](../../.github/workflows/ci.yml) | Pull request or push to `main` or `master`, or a manual run | Tests, browser, image, scan, smoke. Push to `main` also publishes and signs |
| [`validate-test.yml`](../../.github/workflows/validate-test.yml) | Called by `ci.yml` and `release.yml` | Vitest, the 95% coverage gate, `npm run build`, then the bundle budget |
| [`validate-quality.yml`](../../.github/workflows/validate-quality.yml) | Called by `ci.yml` and `release.yml` | ESLint with the platform rules, arch-lint, metrics-check, the typecheck, workflow hygiene, digest-pinned `FROM` lines, production `npm audit` |
| [`validate-metrics.yml`](../../.github/workflows/validate-metrics.yml) | Called by `ci.yml` and `release.yml`, or a manual run | `metricslint check -strict` from the pinned `platform-gincommon` accepts the metric inventory. See [observability](../observability.md) |
| [`changelog-check.yml`](../../.github/workflows/changelog-check.yml) | Pull request touching `src/`, the lockfile, the Dockerfile, nginx, the Rsbuild config, the runtime config, or `index.html` | `CHANGELOG.md` is in the diff |
| [`release.yml`](../../.github/workflows/release.yml) | Tag `vX.Y.Z` or `vX.Y.Z-*`, or a manual run with a tag input | Changelog section, image, SBOM, provenance, GitHub Release |

Dependabot opens pull requests for npm, Docker, and GitHub Actions (`.github/dependabot.yml`). The npm job uses the `github-packages` registry with the Dependabot secret `PACKAGES_READ_TOKEN` (without it every npm update fails with a 401 on `npm.pkg.github.com`) and ignores `@bcbp-solutions-fzc-llc/*`, which are upgraded by hand, all three together.

Node on every job is **26**. Every `npm ci` reads `@bcbp-solutions-fzc-llc/*` from GitHub Packages with `GITHUB_TOKEN` (`packages: read`). `FORCE_JAVASCRIPT_ACTIONS_TO_NODE24` is set so JavaScript actions run on the runner's current Node.

## Pull request and main

```mermaid
flowchart LR
    test["validate-test\nVitest and 95% gate\nnpm run build, size budget"]
    quality["validate-quality\nESLint, arch-lint, metrics, tsc,\npin, LF, npm audit"]
    metrics["validate-metrics\nmetricslint -strict"]
    build["build-image\nHadolint then Buildx cache"]
    trivy["trivy\nCRITICAL HIGH UNKNOWN"]
    smoke["smoke\nsize, /healthz, test/smoke"]
    browser["browser\nPlaywright, production build"]
    summary["pr-summary\npull requests only"]
    push["push\nmain and master only\nGHCR and Cosign"]

    test --> trivy
    build --> trivy
    test --> smoke
    build --> smoke
    test --> summary
    quality --> summary
    metrics --> summary
    build --> summary
    trivy --> summary
    smoke --> summary
    browser --> summary
    test --> push
    quality --> push
    metrics --> push
    trivy --> push
    smoke --> push
    browser --> push
```

Source: [`mermaid/ci-flow.mmd`](mermaid/ci-flow.mmd).

`build-image` does not wait for the test job. Trivy and smoke wait for both the test job and the image. A test failure still skips the scan and the smoke run. `browser` runs beside them and does not wait for the image. `validate-quality` and `validate-metrics` do not block the scan or the smoke run. They, and `browser`, block `push`. The summary comment is posted whatever the results (`if: always()`), failures included. web-shell's dashboard-contract job still loads this remote inside the host; that suite stays there.

| Job | Gate |
|---|---|
| `validate-test` | `npm ci`, `npm run test:coverage`, [`.github/scripts/coverage-gate.mjs`](../../.github/scripts/coverage-gate.mjs) at 95% for statements, branches, functions, and lines, upload `coverage/`, then `npm run build` (`tsc` and Rsbuild) and `npm run budget` ([`.github/scripts/bundle-budget.mjs`](../../.github/scripts/bundle-budget.mjs): entry 230 KB, JS+CSS 270 KB, largest file 85 KB gzip, images 160 KB). See [the coverage runbook](../runbook-coverage-gate.md) |
| `validate-quality` | `npm run lint -- --max-warnings 0`, `npm run arch-lint`, `npm run metrics-check` and `npm run typecheck`. No HTML entities in workflows or scripts. LF in `.github/scripts`, `.github/workflows`, `Dockerfile`, and `nginx/`. Every `FROM` is `image:tag@sha256:…`. `.dockerignore` exists. `npm audit --omit=dev --audit-level=high` |
| `validate-metrics` | Renders the inventory and runs platform-gincommon's `metricslint check -strict`. See [observability](../observability.md) |
| `build-image` | Hadolint on `Dockerfile`, then a `linux/amd64` build tagged `mfe-tender-ci-test` and stored in the Actions cache. Build arg: `PUBLIC_APP1_URL` from the repository variable, otherwise `http://localhost:5001` |
| `trivy` | Reloads that cached image. Fails on unfixed **CRITICAL**, **HIGH**, or **UNKNOWN**. SARIF is uploaded and does not fail the job by itself. CycloneDX SBOM is an artifact named `sbom-<sha>`. Allowlist file: [`.trivyignore`](../../.trivyignore). See [the image runbook](../runbook-image-scan.md) |
| `smoke` | Same cached image. [`.github/scripts/smoke-tests.sh`](../../.github/scripts/smoke-tests.sh): at most 200 MB, `/healthz`, `/` and `/remoteEntry.js` answer, no source maps in the image, then `npm run test-smoke` ([test/smoke](../../test/smoke/README.md)) |
| `browser` | Production standalone build in Chromium, Firefox and WebKit ([test/browser](../../test/browser/README.md)). Playwright's `v1.64.1-noble` image, the same digest as web-shell. Gates `push`. The host's contract suite stays in web-shell |
| `pr-summary` | [`.github/scripts/pr-summary.js`](../../.github/scripts/pr-summary.js) posts one comment. The coverage cell uses the `pct` output of `validate-test` |
| `push` | Push events on `main` or `master` only. Publishes `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender` with the branch tag and `sha-<short>`, `provenance` and `sbom` on the build, then Cosign keyless sign and verify. The verify identity is `refs/heads/main` or `refs/heads/master` |

Concurrency group `ci-<workflow>-<ref>` cancels an older run on the same ref.

## Release

```mermaid
flowchart LR
    test["validate-test"]
    quality["validate-quality"]
    metrics["validate-metrics"]
    build["build\ntag matches HEAD\nchangelog section\ndist tarball and source maps"]
    docker["docker\npush by digest, Trivy, SBOM,\nprovenance, Cosign, then tags"]
    publish["publish\nGitHub Release"]

    test --> build
    quality --> build
    metrics --> build
    build --> docker
    build --> publish
    docker --> publish
```

Source: [`mermaid/release-flow.mmd`](mermaid/release-flow.mmd).

`verify-release-tag.sh` requires `RELEASE_TAG` to equal `git describe --tags --exact-match`. `extract-release-notes.sh` prints the body under `## [X.Y.Z]` and fails when that section is empty. The image tags drop the leading `v` (`{{version}}`). `latest` is applied only when the tag has no `-`. Release Trivy is **CRITICAL** and **HIGH** (it does not include `UNKNOWN`). The GitHub Release asset is `mfe-tender_<tag>_dist.tar.gz` plus checksums, the remote manifest entry, the SBOM and the provenance file. Source maps stay a workflow artifact (`sourcemaps-<tag>`, 90 days) and are not attached to the release. Publish waits for the image job. There is no deploy job.

Checkout uses `secrets.CI_REPO_READ_TOKEN` when set, otherwise `github.token`.

## Local equivalents

| CI step | Local command |
|---|---|
| Quality gate | `npm run lint -- --max-warnings 0`, `npm run arch-lint`, `npm run metrics-check`, `npm run typecheck` |
| Coverage gate | `npm run test:ci` |
| Production build and budget | `npm run build`, then `npm run budget` |
| Browser suite | `npm run build`, then `npm run test-browser` |
| Image smoke suite | `SMOKE_BASE_URL=http://127.0.0.1:18080 npm run test-smoke` against a running image |
| Pre-commit checks | `npm run hooks:install`, then commit |
| Image | `docker build -t mfe-tender:dev .` |

The hook does not replace `npm run test:ci`.
