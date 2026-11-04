# Changelog

All notable changes to this remote are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html) as described in [VERSIONING.md](VERSIONING.md).

Nothing is tagged yet. `package.json` `version` is `0.0.0`. Everything that is true of the tree today is listed under `[Unreleased]`. The first Git tag will move those notes into a dated `## [X.Y.Z]` section.

## [Unreleased]

### Added

- Module Federation remote `app3` exposing `./App` (`remoteEntry.js`) with shared singletons `react` `^19.3.0`, `react-dom` `^19.3.0`, and `react-router-dom` `^7.18.4`.
- Tender screens C1–C8 and tracking screens C12–C17 under `/t/:slug/tenders/*`, with mock fixtures in `src/mocks/tenders.ts`. Drafting C9–C11 remains out of scope.
- Host contract: optional `userLabel` and `onLogout`. Without `onLogout`, logout navigates to `VITE_APP1_URL` (default `http://localhost:5001`).
- Standalone routing on port **5003**: `/` and unknown paths redirect to `/t/demo/tenders`. Inside the shell's router the same pages are relative under `/t/:slug/tenders/*`.
- Theme stored in `localStorage` under `bcbp.appTheme` and `bcbp.themeMode` (Aura light/dark plus daisyUI themes).
- Unprivileged nginx config on port **8080** (`GET /healthz` returns `ok`, `remoteEntry.js` and `mf-manifest.json` are not cached).
- Tests under `test/unit` and `test/e2e`. `npm run test:ci` runs Vitest plus the 95% gate (`.github/scripts/coverage-gate.mjs`).
- Pre-commit hook (`.githooks/pre-commit`, installed with `npm run hooks:install`).
- Operator docs: this changelog, [README.md](README.md), [VERSIONING.md](VERSIONING.md), [CONTRIBUTING.md](CONTRIBUTING.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [docs/](docs/README.md).

### Known gaps

- Tender data is mocked in the browser. There is no backend and no auth in this repo. The shell owns sign-in.
- Full GitHub Actions workflows may still need to be copied from `mfe-dashboard` and retargeted to `mfe-tender` / `app3` before CI publishes images.
- Host loads this remote via web-shell `VITE_APP3_URL` / `app3` on `/t/:slug/tenders/*` (sidebar Tenders under Dashboard).
- Statement/branch coverage is still below the 95% gate on some workspace screens; `npm test` passes while `npm run test:ci` may fail until more branches are exercised.
- Pre-v1: the contract in [VERSIONING.md](VERSIONING.md) is descriptive until the first tag.

### Current architecture notes

- Image (planned): `ghcr.io/bcbp-solutions-fzc-llc/mfe-tender`, `linux/amd64`, listen 8080, `USER 101`.
- The shell loads this remote. This remote does not load other remotes.
