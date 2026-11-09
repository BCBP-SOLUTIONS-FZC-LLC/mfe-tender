# Versioning and releases

This repository is a **deployed micro-frontend remote**, not an npm library other apps install — `package.json` is `"private": true` and its `name` (`mfe-tender`) is only an identifier, not something another package can `npm install`. What gets versioned here is the **container image** (`ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`) and the **static bundle** attached to the GitHub Release, plus the runtime contract web-shell and operators depend on. Versions are published with **Git tags** and described in [CHANGELOG.md](./CHANGELOG.md).

This document follows the same SemVer / image-tag / maintainer-process layout as [web-shell's VERSIONING.md](https://github.com/BCBP-SOLUTIONS-FZC-LLC/web-shell/blob/main/VERSIONING.md). There is no Helm chart in this repo, so publishing a tag does not roll a cluster.

## Semantic versioning (SemVer)

We use [SemVer 2.0.0](https://semver.org/): `MAJOR.MINOR.PATCH` (e.g. `v1.2.3`).

| Bump | When you change | Examples |
|------|-----------------|----------|
| **MAJOR** | Breaking change in the runtime contract (§ below) | Renaming the remote (`tenders`) or the container global (`__platform_mfe_tenders`), removing `./App` or making `userLabel` / `onLogout` required, moving to an SDK version the current shell cannot load, removing `/t/:slug/tenders` or the standalone redirect to `/tenders`, removing `/healthz`, `/` or `/remoteEntry.js`, changing the image listen port |
| **MINOR** | New backward-compatible capability | A new optional prop on `./App`, a new route that does not remove an existing one, a new optional `PUBLIC_*` build arg, an SDK pin the shell that loads this remote already satisfies |
| **PATCH** | Backward-compatible fix | A screen, theme or navigation bug fix, a visual fix that does not change the federation contract, a dependency bump with no observable behavior change, a documentation-only correction |

### What counts as the runtime contract

This remote has no package for another app to import from npm. Its public contract is what web-shell, a browser, and an operator can rely on after the image is deployed.

| In scope (SemVer applies) | Out of scope (may change without MAJOR) |
|---------------------------|------------------------------------------|
| Remote name `tenders`, container `__platform_mfe_tenders`, expose `./App` from `src/App.tsx`, file `remoteEntry.js` | Internal file layout under `src/`, component names, CSS class names |
| Optional props `userLabel` (string) and `onLogout` (function). Without `onLogout`, logout uses `auth.signInUrl`, else `PUBLIC_APP1_URL` | Fixture rows in `src/mocks/tenders.ts`. They are sample data, not an API |
| Shared strict singletons from `@bcbp-solutions-fzc-llc/webpack-preset`: `react`, `react-dom`, `@opentelemetry/api`, and the SDK subpaths. This remote takes them from the shell | `react-router-dom`. It is bundled here and is not shared. Patch-level upgrades inside the preset's ranges |
| Routes under `/t/:slug/tenders/*` when the shell has already mounted a router, and the standalone rule that `/` and unknown paths go to `/tenders` | Catalogue wording, theme class names, and which fixture a screen shows |
| The SDK pin (`@bcbp-solutions-fzc-llc/frontend-sdk`, `webpack-preset`, `eslint-plugin`, one exact version). A remote does not load in a shell whose share scope is older than that pin | Moving the three packages together to a version the shell already provides |
| `/config/runtime.json` for the standalone page (the SDK schema). Build args `PUBLIC_APP1_URL`, `PLATFORM_ENVIRONMENT` and `BUILD_VERSION` | The default `public/config/runtime.json` the image ships. Each standalone deployment mounts its own. Inside the shell, the shell's file is the one that applies |
| `remote-manifest-entry.json`: `tenders.entry`, `version`, `integrity` (sha384 of `remoteEntry.js`) | `ownerDomain` in that file. This build writes `portal`. The shell's manifest sets `tender_management` so the counters register |
| Image listen port **8080**, `GET /healthz` (plain `ok`), `GET /` (document with `id="app"`), `GET /remoteEntry.js` (no-cache, CORS), hashed files under `/assets/` (immutable) | nginx comments, and cache headers on files other than the ones named here |
| `package.json` `version` once a tag exists — it must match the Git tag without the `v` | The npm package name `mfe-tender`. It is not published |

`/config/runtime.json` and every `PUBLIC_*` value are served to the browser. They are public. Do not put secrets in them.

### Guarantees

- **Pre-`v1.0.0` (current status):** per [SemVer §4](https://semver.org/#spec-item-4), anything may change at any time while the major version is `0`. Nothing is tagged. `package.json` `version` is `0.0.0`. The table above still says what would be more disruptive than what within `v0.x`. A host should not assume `v0.x` compatibility across a MINOR bump the way it could once `v1.0.0` ships.
- **MAJOR (once `v1` ships):** breaking changes to the runtime contract ship as `v2.0.0` with migration notes in the CHANGELOG.
- **MINOR:** safe to roll the image forward without changing the shell's import of `tenders` `./App`, unless you opt into a new capability. The shell still has to serve a manifest entry whose `integrity` matches the new `remoteEntry.js`.
- **PATCH:** drop-in image replacement, with that same manifest update. Upgrade recommended for security fixes. Every image is CVE-scanned (see below).

## Supported releases

| Version | Status | Image tag | Notes |
|---------|--------|-----------|-------|
| *(none)* | **Unreleased** | — | [CHANGELOG.md](CHANGELOG.md) is entirely under `[Unreleased]`. `package.json` `version` is `0.0.0`. SDK `@bcbp-solutions-fzc-llc/*` `1.0.0-alpha.5`. No support window: nothing is tagged, and pre-1.0 would not promise compatibility across a minor bump |

Once a `v1.0.0` ships, this section will name the current tag, its rollback, and how long a superseded major line receives security-only fixes.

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

Copy `remote-manifest-entry.json` from the release into the shell's manifest. Make `entry` absolute, keep `integrity`, and set `ownerDomain` to `tender_management`. The file this build writes records `portal`, which does not register the counters.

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

One image is promoted through environments for everything that lives in `/config/runtime.json`. `PUBLIC_APP1_URL` is different: it is compiled in, and a release refuses to build unless the repository variable is an `https://` origin. A standalone deployment can still override logout with `auth.signInUrl` in a mounted `runtime.json`. `PLATFORM_ENVIRONMENT` (default `prod`) is only the standalone page's `initializeCore` fallback. Inside the shell, the shell's runtime file and manifest are what apply.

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

## Maintainer release process

`.github/workflows/release.yml` implements validate → build (CHANGELOG gate) → docker (CVE scan, SBOM, sign) → publish. `ci.yml`'s push to `main` (image to GHCR, Cosign, branch and SHA tags) keeps running independently of tagging.

There is no cluster deploy gate. Publishing a tag does not deploy the remote. An operator rolls the new image and updates the shell's manifest after the GitHub Release exists.

When cutting a tagged release:

1. **Merge** all changes for the release to `main`.

2. **Update `CHANGELOG.md`:** move the `[Unreleased]` sections into a new `## [X.Y.Z] - YYYY-MM-DD` section, including `### Known gaps` and `### Current architecture notes` when `[Unreleased]` would otherwise be empty. `release.yml`'s `build` job runs `.github/scripts/verify-changelog-entry.sh`, which fails the release if `## [X.Y.Z]` is missing. Cut the section before tagging.

3. **Bump `package.json` `version`** to `X.Y.Z` (no `v` prefix). Nothing copies the Git tag into `package.json` automatically.

4. **Set the repository variable `PUBLIC_APP1_URL`** to the sign-in origin (`https://…`). The release build fails when it is missing or not `https://`. `main` builds fall back to `http://localhost:5001`.

5. **Run the local gate** before tagging:

   ```bash
   npm run lint          # ESLint with the platform rules
   npm run arch-lint     # component boundaries (.dependency-cruiser.cjs)
   npm run typecheck     # sources and tests
   npm run metrics-check # the two counters against the SDK
   npm run test:ci       # unit and e2e, then the 95% coverage gate
   npm run build         # tsc and the production bundle
   ```

   `npm run test:ci` runs `.github/scripts/coverage-gate.mjs`. The threshold is **95%** for statements, branches, functions, and lines. It is not lowered for this repo.

6. **Create and push an annotated tag.** This triggers `release.yml`:

   ```bash
   git tag -a v0.1.0 -m "v0.1.0"
   git push origin v0.1.0
   ```

   Or run the workflow manually (`workflow_dispatch`) with the existing tag name.

7. **The release workflow** (`.github/workflows/release.yml`) runs:
   - `validate-test` / `validate-quality` / `validate-metrics` — the same reusable gates `ci.yml` uses, checked out at the tag. Test runs the suite, the 95% coverage gate, `npm run build` and the bundle budget. Quality runs ESLint, arch-lint, metrics-check and the typecheck, and checks workflow hygiene, digest-pinned `FROM` lines, and `npm audit` for production dependencies. Metrics runs gincommon's `metricslint check -strict`.
   - `build` — verifies the tag matches HEAD (`verify-release-tag.sh`), requires `PUBLIC_APP1_URL` to be `https://`, verifies the CHANGELOG section (`verify-changelog-entry.sh`), and packs `dist/` without source maps as `mfe-tender_<tag>_dist.tar.gz` plus the manifest entry (`prepare-release-asset.sh`). Source maps are uploaded as `sourcemaps-<tag>` and are not attached to the Release. The bundle's `BUILD_VERSION` is the tag with the `v` removed.
   - `docker` — builds the `linux/amd64` image and pushes it **by digest only**. The image's `BUILD_VERSION` build arg is the Git tag, including the `v`. The job fails the release on unfixed CRITICAL or HIGH CVEs, writes a CycloneDX SBOM and SLSA provenance, signs with Cosign, verifies the signature, and only then adds the semver tags and `latest` (`.github/scripts/tag-signed-image.sh` checks every tag resolves to the signed digest). A failure before that leaves an untagged digest: no version tag or `latest` moves.
   - `publish` — creates the GitHub Release from the CHANGELOG section and attaches the tarball, the manifest entry, checksums, the SBOM and the provenance. It runs only after `build` and `docker` succeed. A tag that contains `-` is marked a pre-release.

8. **Notify the shell's operators** when the SDK pin, the expose, the props, or the routes changed. They update `/remotes/manifest.json`: absolute `entry`, the new `integrity`, `ownerDomain: tender_management`. On an SDK upgrade the shell deploys first.

### Pre-release tags (optional)

| Tag pattern | Meaning |
|-------------|---------|
| `v1.1.0-rc.1` | Release candidate. Image tag `1.1.0-rc.1`. Not for production unless approved |
| `v1.1.0-beta.1` | Early integration testing. Image tag `1.1.0-beta.1` |

Both match the `v[0-9]*.[0-9]*.[0-9]*-*` tag trigger and produce a signed, scanned image. They do not move `latest`, `MAJOR`, or `MAJOR.MINOR`.

## Compatibility matrix

| mfe-tender | Node | React | Platform SDK | Shell |
|------------|------|-------|--------------|-------|
| Unreleased (`main`) | 26 (image builder `node:26-bookworm`, CI `node-version: 26`) | `^19.3.0` in this repo. When the shell loads the remote, React comes from the shell's share scope | `@bcbp-solutions-fzc-llc/*` `1.0.0-alpha.5`, all three on one version | A web-shell whose shared SDK satisfies `^1.0.0-alpha.5` and is not older than this pin. Container `__platform_mfe_tenders`, expose `./App`. The shell does not mount `/tenders` until that route exists there |

Keycloak is not a dependency of this image. Sign-in stays in the shell. The standalone page reads `auth.signInUrl` from `/config/runtime.json` when a deployment sets it, and otherwise navigates to the baked-in `PUBLIC_APP1_URL`. The runtime process is nginx and the static files.

## Related files

| File | Purpose |
|------|---------|
| [CHANGELOG.md](./CHANGELOG.md) | What is true of the tree. Nothing is tagged, so it is all under `[Unreleased]` |
| [README.md](./README.md) | What the remote is, and how to run it |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Layers, bootstrap, routing, storage, the image, the threat notes |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | How to extend the remote, and the pull request checklist |
| [docs/pipeline/README.md](./docs/pipeline/README.md) | Job order for CI and release |
| [docs/runbook-release.md](./docs/runbook-release.md) | A tag that does not publish |
| [.github/workflows/ci.yml](./.github/workflows/ci.yml) | Pull-request and `main` pipeline: test, image build, Trivy, smoke, browser, Cosign on push |
| [.github/workflows/release.yml](./.github/workflows/release.yml) | Tag-triggered release: validate → build → docker → publish |
| [.github/workflows/validate-test.yml](./.github/workflows/validate-test.yml) | Unit, e2e, 95% coverage gate, production build, bundle budget |
| [.github/workflows/validate-metrics.yml](./.github/workflows/validate-metrics.yml) | `metricslint check -strict` on the inventory |
| [.github/scripts/coverage-gate.mjs](./.github/scripts/coverage-gate.mjs) | Fails the build when coverage is under 95% |
| [rsbuild.config.ts](./rsbuild.config.ts) | Remote and standalone builds, shared singletons, build constants |
| [public/config/runtime.json](./public/config/runtime.json) | Runtime config the image ships (client `tender-web`, no `environment`) |
| [Dockerfile](./Dockerfile) | Digest-pinned Node builder and nginx runtime |
| [package.json](./package.json) | Package version. Must match the Git tag without the `v` when one is cut |
