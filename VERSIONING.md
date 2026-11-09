# Versioning and releases

This repository is a **deployed micro-frontend remote**, not an npm library other apps install — `package.json` is `"private": true` and its `name` (`mfe-tender`) is the package identity, not something another app `npm install`s. What gets versioned here is the **container image** (`ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`) and the **static bundle** attached to the GitHub Release, plus the runtime contract the shell (`app1`) and operators depend on. Versions are published with **Git tags** and described in [CHANGELOG.md](./CHANGELOG.md).

This document follows the same SemVer / image-tag / maintainer-process layout as `mfe-dashboard` and `iam-org-membership`. There is no Helm chart in this repo.

## Semantic versioning (SemVer)

We use [SemVer 2.0.0](https://semver.org/): `MAJOR.MINOR.PATCH` (e.g. `v1.2.3`).

| Bump | When you change | Examples |
|------|-----------------|----------|
| **MAJOR** | Breaking change in the runtime contract (§ below) | Renaming the federation container (`app3`) or `remoteEntry.js`, removing `./App` or changing its props so the shell cannot mount it, dropping a shared singleton or raising `requiredVersion` so the shell cannot load it, removing `/healthz` or `/`, removing `VITE_APP1_URL`, changing the image listen port, removing `/t/:slug/tenders` route prefix without a migration |
| **MINOR** | New backward-compatible capability | A new optional prop on `./App`, a new workspace route that does not remove an existing one, a new optional `VITE_*` build arg |
| **PATCH** | Backward-compatible fix | Screen, theme, or navigation bug fix, visual fix that does not change the federation contract, dependency bump with no observable behavior change, documentation-only correction |

### What counts as the runtime contract

| In scope (SemVer applies) | Out of scope (may change without MAJOR) |
|---------------------------|------------------------------------------|
| Federation container `name` (`app3`), `filename` (`remoteEntry.js`), and `exposes['./App']` in `module-federation.config.ts` | Internal file layout under `src/`, component names that are not the exposed `./App`, CSS class names |
| Props `./App` accepts: optional `userLabel` (string) and optional `onLogout` (function) | Mock tender and intake rows. They are fixture data, not an API |
| Shared singletons and their `requiredVersion`: `react` `^19.3.0`, `react-dom` `^19.3.0`, `react-router-dom` `^7.18.4` | Patch-level upgrades inside those ranges |
| When the shell already provides a router: index (list), `intake`, and `:tenderId/*` workspace routes under `/t/:slug/tenders/*`. When opened alone: `/` and unknown paths redirect to `/t/demo/tenders` | Copy, badge labels, and theme class names |
| Build-time env `VITE_APP1_URL` (default `http://localhost:5001`): where logout sends the browser when the shell did not pass `onLogout` | The default itself. A production image must set the repository variable |
| Image listen port **8080**, `GET /healthz` (plain `ok`), `GET /` (document with `id="app"`), `GET /remoteEntry.js` and `GET /mf-manifest.json` (no-cache), hashed files under `/assets/` | nginx config comments, cache headers on files other than the ones named here |
| `package.json` `version` once a tag exists — it must match the Git tag without the `v` | The npm package name. It is not published |

`VITE_*` values are compiled into the browser bundle. They are public. Do not put secrets in them.

### Guarantees

- **Pre-`v1.0.0` (current status):** per [SemVer §4](https://semver.org/#spec-item-4), anything may change at any time while the major version is `0`.
- **MAJOR (once `v1` ships):** breaking changes to the runtime contract ship as `v2.0.0` with migration notes in the CHANGELOG.
- **MINOR:** safe to roll the image forward without changing the shell's import of `app3/App` or the shared React versions, unless you opt into a new capability.
- **PATCH:** drop-in image replacement.

## Supported releases

| Version | Status | Image tag | Notes |
|---------|--------|-----------|-------|
| *(none tagged)* | **Unreleased** | — | [CHANGELOG.md](CHANGELOG.md) lives entirely under `[Unreleased]`. `package.json` `version` is `0.0.0` |
| `< v0.1.0` | — | — | No tagged Git releases |

## Consume a release

Do not add this repository as an npm dependency. The shell loads `remoteEntry.js` from the origin you configure as `VITE_APP3_URL` in **web-shell**. You can also unpack the static tarball from the GitHub Release behind any static host that preserves the paths above.

### Pull and verify the image

Once a tag exists:

```bash
docker pull ghcr.io/bcbp-solutions-fzc-llc/mfe-tender:0.1.0
```

Cosign verify identities (when release workflows are wired) follow the same pattern as `mfe-dashboard`, with repository `mfe-tender` and `@refs/heads/(main|master)$` or `@refs/tags/.*$`.

### Image tag table

`docker/metadata-action` uses `type=semver,pattern={{version}}`, which **strips** the leading `v` from the Git tag.

| Git tag | Image tags |
|---------|------------|
| `v1.2.3` | `1.2.3`, `1.2`, `1`, `latest` |
| `v1.2.3-rc.1` | `1.2.3-rc.1` only (`latest` is omitted when the tag contains `-`) |
| push to `main` / `master` | branch name and `sha-<short>` (not a release) |

## Cut a release

1. `npm run test:ci` and `npm run build` pass locally.
2. Add `## [X.Y.Z] - YYYY-MM-DD` to [CHANGELOG.md](CHANGELOG.md) and move the `[Unreleased]` notes into it.
3. Set `package.json` `version` to `X.Y.Z` (no `v`).
4. Tag the commit: `git tag -a vX.Y.Z -m "vX.Y.Z"` and push the tag.
5. Set the GitHub Actions variable `VITE_APP1_URL` to the shell origin before the production build.

The workflow publishes the image, a CycloneDX SBOM, provenance, and `mfe-tender_vX.Y.Z_dist.tar.gz` plus checksums when CI is present. It does not deploy a cluster.

## Related

- [README.md](README.md) — run it locally and read the contract
- [ARCHITECTURE.md](ARCHITECTURE.md) — how the remote is put together
- [docs/pipeline/README.md](docs/pipeline/README.md) — job order
- [docs/runbook-release.md](docs/runbook-release.md) — a tag that did not publish
