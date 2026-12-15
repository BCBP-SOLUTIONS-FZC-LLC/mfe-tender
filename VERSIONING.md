# Versioning and releases

This repository is a **deployed micro-frontend remote**, not an npm library other apps install — `package.json` is `"private": true` and its `name` (`mfe-tender`) is only an identifier, not something another package can `npm install`. What gets versioned here is the **container image** (`ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`) and the **static bundle** attached to the GitHub Release, plus the runtime contract web-shell and operators depend on. Versions are published with **Git tags** and described in [CHANGELOG.md](./CHANGELOG.md).

This document follows the same SemVer / image-tag / maintainer-process layout as [web-shell's VERSIONING.md](https://github.com/BCBP-SOLUTIONS-FZC-LLC/web-shell/blob/main/VERSIONING.md) and iam-org-membership's. There is no Helm chart in this repo, so publishing a tag does not roll a cluster: § [Deploy alongside web-shell](#deploy-alongside-web-shell) is the operator's procedure instead.

## Semantic versioning (SemVer)

We use [SemVer 2.0.0](https://semver.org/): `MAJOR.MINOR.PATCH` (e.g. `v1.2.3`).

| Bump | When you change | Examples |
|------|-----------------|----------|
| **MAJOR** | Breaking change in the runtime contract (§ below) | Renaming the remote (`tenders`) or the container global (`__platform_mfe_tenders`), removing `./App` or making `userLabel` / `onLogout` required, moving to an SDK version the current shell cannot load, removing `/t/:slug/tenders` or a workspace tab path, removing `/healthz`, `/` or `/remoteEntry.js`, changing the image listen port, renaming a metric or removing a label value dashboards and alerts key on, requiring a permission web-shell's role map does not grant, changing the shape of a stored key (`tender.patches`, `tender.lists`) so a user's saved edits no longer load |
| **MINOR** | New backward-compatible capability | A new optional prop on `./App`, a new screen or tab that does not remove an existing one, a new optional key the page reads from `/config/runtime.json`, an SDK pin the shell that loads this remote already satisfies, a new metric or a new value in a closed label set (a new action), a new optional field in a stored patch, a new approver action behind step-up |
| **PATCH** | Backward-compatible fix | A screen, theme or navigation bug fix (e.g. a decision that was counted but not saved), a visual or accessibility fix that does not change the federation contract, a dependency bump with no observable behavior change (including the image's `apk upgrade` picking up Alpine fixes), a documentation-only correction |

### What counts as the runtime contract

This remote has no package for another app to import from npm. Its public contract is what web-shell, a browser, and an operator can rely on after the image is deployed.

| In scope (SemVer applies) | Out of scope (may change without MAJOR) |
|---------------------------|------------------------------------------|
| Remote name `tenders`, container `__platform_mfe_tenders`, expose `./App` from `src/App.tsx`, file `remoteEntry.js` | Internal file layout under `src/`, component names, CSS class names, the arch-lint component map |
| Optional props `userLabel` (string) and `onLogout` (function), accepted and ignored: web-shell's frame owns the user menu and sign-out | Fixture rows in `src/infrastructure/api/tender-fixtures.ts`. They are sample data, not an API |
| Share keys consumed from the shell as strict singletons (`import: false`, no fallback): `react`, `react/jsx-runtime` (`^19.0.0`) and the SDK subpaths `auth`, `config`, `http`, `i18n`, `logging`, `metrics`, `nav`, `problem`, `react`, `storage` (`^1.0.0-alpha.11`) | `react-router-dom`. It is bundled here and is not shared. Patch-level upgrades inside the preset's ranges |
| The SDK pin (`@bcbp-solutions-fzc-llc/frontend-sdk`, `webpack-preset`, `eslint-plugin`, one exact version, web-shell's). A remote does not load in a shell whose share scope is older than that pin | Moving the three packages together to a version the shell already provides |
| Routes: `/t/:slug/tenders` (C1), `…/intake` (C2), `…/:tenderId` and its tabs `documents`, `key-information`, `risk`, `stages` (with `stages/:stageKey` (C7) and `stages/:stageKey/activity` (C7a) under it), `deliverables`, `gaps`, `clarifications`, `decisions`, `submission`, `access`, `activity`, served by the remote's own `BrowserRouter` under the workspace basename; standalone `/` and unknown paths go to `/tenders` | Catalogue wording, theme class names, which fixture a screen shows, and the order of tabs |
| Permissions the UI checks: `read:tender`, `update:tender`, `delete:tender` (never role names), and step-up (`useStepUp`) on the bid decision and every access change | Which controls sit behind which gate, as long as no new permission is required |
| Browser storage keys in `storage('tenders')`: `tender.patches` (`{ [tenderId]: TenderPatch }`), `tender.lists` (`intake.packages`, `<tenderId>.<list>`), `appTheme`, `themeMode`; session `draft.…` | Adding an optional field to a patch or a row; the in-memory cache and when it re-reads storage |
| Metric names and labels (`docs/observability.md`): `tender_management_tenders_loads_total{resource,outcome}`, `…_load_duration_seconds{resource,outcome}`, `…_actions_total{action,outcome}`, `…_step_up_required_total{action}`, and their closed value sets in `src/domain/events/tender-events.ts`. The rules, SLOs and dashboard in `monitoring/` key off them | Histogram buckets (the SDK's `request_duration`), log message wording, the dashboard's layout |
| `/config/runtime.json` for the standalone page (the SDK schema), including its `environment` and `auth.signInUrl`. Build arg `BUILD_VERSION` | The default `public/config/runtime.json` the image ships. Each standalone deployment mounts its own. Inside the shell, the shell's file is the one that applies |
| `remote-manifest-entry.json`: `tenders.entry`, `version`, `integrity` (sha384 of `remoteEntry.js`), `ownerDomain` `tender_management` | Formatting of that file |
| Image listen port **8080**, uid **101**, `GET /healthz` (plain `ok`), `GET /` (document with `id="app"`), `GET /remoteEntry.js` (no-cache, CORS, CORP), hashed files and `/assets/` (immutable, CORS, CORP), the SPA rule (dotfiles, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` and missing static files are 404; app routes get `index.html`), the document CSP | nginx comments; cache headers on files not named here; the Alpine package set inside the runtime image |
| `package.json` `version` once a tag exists — it must match the Git tag without the `v` (`release.yml` does not check it: the maintainer does) | The npm package name `mfe-tender`. It is not published |

Business-rule failure codes (`already-decided`, `expiry-invalid` …) are internal: a page turns each into catalogue text. They are not part of the contract, but a new refusal of something users could do before is a behaviour change worth a MINOR note in the CHANGELOG.

`/config/runtime.json` and `remote-manifest-entry.json` are served to the browser. They are public. Do not put secrets in them.

### Guarantees

- **Pre-`v1.0.0` (current status):** per [SemVer §4](https://semver.org/#spec-item-4), anything may change at any time while the major version is `0`. The first release is `0.1.0` (`package.json` `0.1.0`; the `v0.1.0` tag is pushed after the release pull request merges); `main`'s images are also published from `ci.yml`. The table above still says what would be more disruptive than what within `v0.x`. A host should not assume `v0.x` compatibility across a MINOR bump the way it could once `v1.0.0` ships.
- **MAJOR (once `v1` ships):** breaking changes to the runtime contract ship as `v2.0.0` with migration notes in the CHANGELOG.
- **MINOR:** safe to roll the image forward without changing the shell's import of `tenders` `./App`, unless you opt into a new capability. The shell still has to serve a manifest entry whose `integrity` matches the new `remoteEntry.js`.
- **PATCH:** drop-in image replacement, with that same manifest update. Upgrade recommended for security fixes. Every image is CVE-scanned (see below).

## Supported releases

| Version | Status | Image tag | Notes |
|---------|--------|-----------|-------|
| `v0.1.0` | **Current** (tag pending: pushed after the release pull request merges) | `0.1.0`, `0.1`, `0`, `latest` (from `release.yml`) | The first release: the full remote (C1–C8, C12–C17), the domain rules, the four Tier 3 metrics, the nginx image. Platform packages `1.0.0-alpha.10`. Host: web-shell `v0.5.0` or later. Not deployed to any environment yet. Rollback: none (first release) |
| `main` | Unreleased | `main`, `sha-<short>` (Cosign-signed by `ci.yml`) | What `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md) lists since `0.1.0` |

No support window has started: `v0.1.0` is pre-`v1`, and nothing is running in an environment yet. Once a `v1.0.0` ships, this section will name the current tag, its rollback, and how long a superseded major line receives security-only fixes (the platform convention: security fixes only, for a period the platform team sets).

### Before the first tag

Nothing in the code blocks `v0.1.0`: `main`'s CI on `a444a93` passed every job, including the signed image push. What a first release still needs, outside the tag itself:

| Item | Why | Owner |
|---|---|---|
| `main`'s CI green on the commit being tagged | `release.yml` re-runs the same gates at the tag | mfe-tender |
| The `## [0.1.0] - <date>` CHANGELOG section and `package.json` `0.1.0` | `verify-changelog-entry.sh` fails without the section; nothing copies the version | mfe-tender (`/release 0.1.0`) |
| Repository secret `NVD_API_KEY` | `validate-dependencies` (OWASP Dependency-Check) fails without it | Repository admins |
| Repository secrets: `CI_REPO_READ_TOKEN` or `PLATFORM_REPOS_TOKEN` | `validate-metrics` checks out platform-gincommon for `metricslint` | Repository admins |
| A host to deploy with: web-shell `v0.5.0` or later | Earlier shells have no tenders route | web-shell (released) |
| Per-environment manifest entry and `/remotes/tenders/` ingress | Without them the shell cannot load the remote; without `ownerDomain` the metrics stay silent | Platform deployment (LLD §15 item 2) |

## Consume a release

Do not add this repository as an npm dependency. Run the **image** (or serve the static bundle from the GitHub Release). web-shell loads `remoteEntry.js` from the `tenders` entry in `/remotes/manifest.json`.

### Pull and verify the image

No release tag exists yet, so there is no `0.1.0` to pull. When one is published (`release.yml`):

```bash
# Git tag v0.1.0 publishes the image as 0.1.0 (the v prefix is not part of the image tag)
docker pull ghcr.io/bcbp-solutions-fzc-llc/mfe-tender:0.1.0
```

Images are also pushed from every push to `main` (`ci.yml`, tagged by commit; see CI below). Every image pushed from `ci.yml` is signed keylessly via Sigstore/Cosign (no long-lived key). Verify before deploying:

```bash
# main-branch builds (signed by ci.yml's push job)
cosign verify \
  --certificate-identity-regexp "^https://github\.com/BCBP-SOLUTIONS-FZC-LLC/mfe-tender/.github/workflows/.*@refs/heads/(main|master)$" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  ghcr.io/bcbp-solutions-fzc-llc/mfe-tender@<digest>
```

Tagged releases, published by `.github/workflows/release.yml`, use `@refs/tags/` in the identity regexp:

```bash
# tagged releases (signed by release.yml's docker job)
cosign verify \
  --certificate-identity-regexp "^https://github\.com/BCBP-SOLUTIONS-FZC-LLC/mfe-tender/.github/workflows/.*@refs/tags/.*$" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  ghcr.io/bcbp-solutions-fzc-llc/mfe-tender@<digest>
```

The container listens on port **8080** as uid **101**. `GET /healthz` returns `ok`.

Copy `remote-manifest-entry.json` from the release into the shell's manifest. Make `entry` absolute, keep `integrity`, and set `ownerDomain` to `tender_management`. The file this build writes already records `tender_management`; keep it. The full procedure is [Deploy alongside web-shell](#deploy-alongside-web-shell).

### Image tag scheme

The Git tag keeps the `v` (`v1.2.3`). `release.yml`'s `docker/metadata-action` step uses `{{version}}`, which strips that prefix, so the image tags are:

| Tag pattern | Produced for | Example (Git tag `v1.2.3`) |
|-------------|--------------|----------------------------|
| `MAJOR.MINOR.PATCH` | Every release | `1.2.3` |
| `MAJOR.MINOR` | Stable releases | `1.2` |
| `MAJOR` | Stable releases | `1` |
| `latest` | Stable releases only (no pre-release suffix) | `latest` |

A pre-release Git tag such as `v1.2.3-rc.1` publishes `1.2.3-rc.1` only. It does not move `1.2`, `1`, or `latest`.

Separately, `ci.yml` pushes the image on every push to `main` or `master` with the branch name (`main` or `master`) and `sha-<short>` tags. Pin production by a **release tag or digest**, not `latest` or an untagged `main` build.

| Pin style | Use when |
|-----------|----------|
| `MAJOR.MINOR.PATCH` (for example `1.2.3`) | Production; exact reproducibility (recommended) |
| `MAJOR.MINOR` | Accept PATCH updates automatically |
| `MAJOR` | Accept MINOR and PATCH updates automatically — not recommended before `v1.0.0` |
| `latest` / `main` | Local or dev experiments only; never production |

One image is promoted through every environment: nothing environment-specific is compiled in. Each standalone deployment mounts its own `/config/runtime.json`, which names its `environment` (the page identity; without one, `prod`) and `auth.signInUrl` (logout; without one, the page root). Inside the shell, the shell's runtime file and manifest are what apply.

### Static bundle

The GitHub Release attaches:

| Asset | What it is |
|---|---|
| `mfe-tender_<tag>_dist.tar.gz` | The Rsbuild `dist/` tree, without source maps. `<tag>` is the Git tag, so `v0.1.0` produces `mfe-tender_v0.1.0_dist.tar.gz` |
| `mfe-tender_<tag>_remote-manifest-entry.json` | `entry`, `version`, `ownerDomain`, `integrity` for this build |
| `checksums.txt` | sha256 of the tarball and the manifest entry |
| `sbom.cyclonedx.json` | CycloneDX SBOM of the image |
| `provenance.slsa.json` | SLSA provenance |

Use the image for deployment. The tarball is for hosts that serve the files themselves. `GET /healthz` is added by this repo's nginx config and is not inside the tarball. Source maps are the workflow artifact `sourcemaps-<tag>` (`sourcemaps_mfe-tender_<tag>.tar.gz`, 90 days). They are not on the Release, and the image deletes them.

### Deploy alongside web-shell

There is no Helm chart and no deploy job: an operator rolls the image and the shell's manifest together. In order:

1. **Pick the release.** Pin the image by its version tag or digest (`ghcr.io/bcbp-solutions-fzc-llc/mfe-tender:0.1.0`), and verify its signature (above).
2. **Check the pairing.** The environment's web-shell is `v0.5.0` or later and on the same platform packages (`1.0.0-alpha.11`). On an SDK upgrade, the shell deploys first.
3. **Serve the remote same-origin.** Run the image behind the shell's origin under `/remotes/tenders/` (ingress until CloudFront), because the shell's CSP is `script-src 'self'`. `GET /healthz` is the probe.
4. **Update the manifest.** Put the release's `remote-manifest-entry.json` `tenders` object into `/remotes/manifest.json`, with `entry` made absolute (`https://<shell-host>/remotes/tenders/remoteEntry.js`), its `integrity`, and `ownerDomain: tender_management`. The manifest and the image change together: an `integrity` that does not match the served `remoteEntry.js` is refused.
5. **Check it.** Run the smoke suite against the image's own origin (its service URL, not the shell's `/remotes/tenders/` path: the suite keeps only the origin of `SMOKE_BASE_URL`): `SMOKE_BASE_URL=https://<image-host> SMOKE_MODE=live ENVIRONMENT=<target> npm run test-smoke`. Then open `/t/<slug>/tenders` in the shell and confirm a tender loads.
6. **Roll back** by restoring the previous image and its own manifest entry together (each `integrity` belongs to one build). `remoteEntry.js` and the document are `no-cache`, so the change takes effect on the next load.

A standalone deployment (the image's own `/`) also mounts its `/config/runtime.json` naming its `environment` and `auth.signInUrl`.

## Maintainer release process

`.github/workflows/release.yml` implements validate → build (CHANGELOG gate) → docker (CVE scan, SBOM, sign) → publish. `ci.yml`'s push to `main` (image to GHCR, Cosign, branch and SHA tags) keeps running independently of tagging.

There is no cluster deploy gate. Publishing a tag does not deploy the remote. An operator rolls the new image and updates the shell's manifest after the GitHub Release exists.

When cutting a tagged release:

1. **Merge** all changes for the release to `main`, and confirm `main`'s CI run on that commit is green (every job: Test, Quality, Metrics, image, Trivy, Smoke, Browser). Check [Before the first tag](#before-the-first-tag).

2. **Update `CHANGELOG.md`:** move the `[Unreleased]` sections into a new `## [X.Y.Z] - YYYY-MM-DD` section, including `### Known gaps` and `### Current architecture notes` when `[Unreleased]` would otherwise be empty. `release.yml`'s `build` job runs `.github/scripts/verify-changelog-entry.sh`, which fails the release if `## [X.Y.Z]` is missing. Cut the section before tagging.

3. **Bump `package.json` `version`** to `X.Y.Z` (no `v` prefix). Nothing copies the Git tag into `package.json`, and `release.yml` does not compare them. The `/release X.Y.Z` Claude Code skill (run by a maintainer) does steps 2–3 and 5 on a release branch, dry-runs `release.yml`'s own verify scripts, and opens the release PR; the tag is still yours to push.

4. **Check each standalone deployment's `/config/runtime.json`** names its `environment` and `auth.signInUrl` (`SMOKE_MODE=live` with `ENVIRONMENT` set fails one that does not). Nothing environment-specific is in the image.

5. **Run the local gate** before tagging:

   ```bash
   npm run lint          # ESLint with the platform rules
   npm run arch-lint     # component boundaries (.dependency-cruiser.cjs)
   npm run typecheck     # sources and tests
   npm run metrics-check # the metrics against the SDK
   npm run test:ci       # unit and e2e, then the 95% coverage gate
   npm run build         # tsc and the production bundle
   ```

   `npm run test:ci` runs `.github/scripts/coverage-gate.mjs`. The threshold is **95%** for statements, branches, functions, and lines, plus every `src/domain/` file above 95%. It is not lowered for this repo.

   The browser suite and the image checks run in CI on the same commit; to reproduce them locally, run them the way CI does: `npm run test-browser` inside `mcr.microsoft.com/playwright:<version>-noble`, and the image built and scanned with `--platform linux/amd64` (an arm64 build on a Mac can still show an Alpine fix its mirror has not published).

6. **Create and push an annotated tag.** This triggers `release.yml`:

   ```bash
   git tag -a v0.1.0 -m "v0.1.0"
   git push origin v0.1.0
   ```

   Or run the workflow manually (`workflow_dispatch`) with the existing tag name.

7. **The release workflow** (`.github/workflows/release.yml`) runs:
   - `validate-test` / `validate-quality` / `validate-metrics` / `validate-dependencies` — the same reusable gates `ci.yml` uses, checked out at the tag. Test runs the suite, the 95% coverage gate, `npm run build` and the bundle budget. Quality runs ESLint, arch-lint, metrics-check and the typecheck, and checks workflow hygiene, digest-pinned `FROM` lines, and `npm audit` for production dependencies. Metrics runs gincommon's `metricslint check -strict`.
   - `build` — verifies the tag matches HEAD (`verify-release-tag.sh`), verifies the CHANGELOG section (`verify-changelog-entry.sh`), and packs `dist/` without source maps as `mfe-tender_<tag>_dist.tar.gz` plus the manifest entry (`prepare-release-asset.sh`). Source maps are uploaded as `sourcemaps-<tag>` and are not attached to the Release. The bundle's `BUILD_VERSION` is the tag with the `v` removed.
   - `docker` — builds the `linux/amd64` image and pushes it **by digest only**. The image's `BUILD_VERSION` build arg is the Git tag, including the `v`. The job fails the release on unfixed CRITICAL or HIGH CVEs, writes a CycloneDX SBOM and SLSA provenance, signs with Cosign, verifies the signature, and only then adds the semver tags and `latest` (`.github/scripts/tag-signed-image.sh` checks every tag resolves to the signed digest). A failure before that leaves an untagged digest: no version tag or `latest` moves.
   - `publish` — creates the GitHub Release from the CHANGELOG section and attaches the tarball, the manifest entry, checksums, the SBOM and the provenance. It runs only after `build` and `docker` succeed. A tag that contains `-` is marked a pre-release.

8. **Notify** web-shell's operators (every release: the manifest's `integrity` changes) and, when they changed, the owners of what the contract names: the platform observability team for a metric or label value (`monitoring/` rules and dashboard), IAM and web-shell for a new permission, operators for an nginx path. They update `/remotes/manifest.json`: absolute `entry`, the new `integrity`, `ownerDomain: tender_management`. On an SDK upgrade the shell deploys first.

### Pre-release tags (optional)

| Tag pattern | Meaning |
|-------------|---------|
| `v1.1.0-rc.1` | Release candidate. Image tag `1.1.0-rc.1`. Not for production unless approved |
| `v1.1.0-beta.1` | Early integration testing. Image tag `1.1.0-beta.1` |

Both match the `v[0-9]*.[0-9]*.[0-9]*-*` tag trigger and produce a signed, scanned image. They do not move `latest`, `MAJOR`, or `MAJOR.MINOR`.

## Compatibility matrix

| mfe-tender | Node | React / Router | Platform packages | Build and tooling | Host (web-shell) |
|---|---|---|---|---|---|
| Unreleased (`main`) | 26 (`.nvmrc`, image builder `node:26-bookworm`, CI `node-version: 26`); `engines` `>=22` | React `^19.3.0` (from the shell's share scope when embedded); `react-router-dom` `^7.18.4`, bundled | `@bcbp-solutions-fzc-llc/frontend-sdk`, `webpack-preset`, `eslint-plugin` `1.0.0-alpha.11` exact; SDK peer `^1.0.0-alpha.11` | Rsbuild 2, TypeScript `~6.0.2` (`typescript-eslint` supports `<6.1.0`), Playwright 1.65 (CI browser image pinned by digest to the same version), runtime `nginxinc/nginx-unprivileged:1.31-alpine` + `apk upgrade` | `v0.4.0` or later (SDK `1.0.0-alpha.11`) — the first release that mounts `/t/:slug/tenders/*`; `v0.3.0` and earlier have no tenders route |

None of these packages is re-exported: a host depends on the federation contract, not on any npm package here. Keycloak is not a dependency of this image; sign-in stays in the shell. The standalone page reads `auth.signInUrl` from `/config/runtime.json` when a deployment sets it, and otherwise reloads its root. The runtime process is nginx and the static files.

## Related files

| File | Purpose |
|------|---------|
| [CHANGELOG.md](./CHANGELOG.md) | `0.1.0` (the first release) and what has changed since under `[Unreleased]`, with the known gaps |
| [docs/lld/mfe-tender-lld.md](./docs/lld/mfe-tender-lld.md) | The runtime contract in full (§4), SDK usage, rules, failure handling (§11), release (§12.5), open items (§15) |
| [docs/observability.md](./docs/observability.md), [monitoring/](./monitoring) | The metric contract (names, labels, closed values) and the rules, SLOs and dashboard that key off it |
| [docs/runbook-image-scan.md](./docs/runbook-image-scan.md) | A red Hadolint, digest-pin, Trivy or smoke job |
| [.claude/skills/release/SKILL.md](./.claude/skills/release/SKILL.md) | `/release X.Y.Z`: the release branch, CHANGELOG section, version bump and PR, then the tag steps |
| [test/smoke/README.md](./test/smoke/README.md) | The deploy check (`SMOKE_MODE=live`) |
| [README.md](./README.md) | What the remote is, and how to run it |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Layers, bootstrap, routing, storage, the image, the threat notes |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | How to extend the remote, and the pull request checklist |
| [docs/pipeline/README.md](./docs/pipeline/README.md) | Job order for CI and release |
| [docs/runbook-release.md](./docs/runbook-release.md) | A tag that does not publish |
| [.github/workflows/ci.yml](./.github/workflows/ci.yml) | Pull-request and `main` pipeline: test, image build, Trivy, smoke, browser, Cosign on push |
| [.github/workflows/release.yml](./.github/workflows/release.yml) | Tag-triggered release: validate → build → docker → publish |
| [.github/workflows/validate-test.yml](./.github/workflows/validate-test.yml) | Unit, e2e, 95% coverage gate, production build, bundle budget |
| [.github/workflows/validate-dependencies.yml](./.github/workflows/validate-dependencies.yml) | OWASP Dependency-Check on `package-lock.json`, CVSS 7 |
| [.github/workflows/validate-metrics.yml](./.github/workflows/validate-metrics.yml) | `metricslint check -strict` on the inventory |
| [.github/scripts/coverage-gate.mjs](./.github/scripts/coverage-gate.mjs) | Fails the build when coverage is under 95% |
| [rsbuild.config.ts](./rsbuild.config.ts) | Remote and standalone builds, shared singletons, build constants |
| [public/config/runtime.json](./public/config/runtime.json) | Runtime config the image ships (client `tender-web`, no `environment`) |
| [Dockerfile](./Dockerfile) | Digest-pinned Node builder and nginx runtime |
| [package.json](./package.json) | Package version. Must match the Git tag without the `v` when one is cut |
