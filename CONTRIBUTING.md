# Contributing

Changes land through a pull request. CI on `main` and `master` is the gate that publishes an image when workflows are present. This guide matches the local hook in `.githooks/pre-commit` and the same process as `mfe-dashboard`.

## Setup

Node **22**.

```bash
npm ci
npm run hooks:install
npm run test:ci
npm run build
```

`hooks:install` copies `.githooks/pre-commit` to `.git/hooks/pre-commit`. Run it again after that file changes. Git for Windows executes the hook with Bash. The hook does **not** run Vitest, Hadolint, Trivy, or the smoke script. Those stay in CI.

The hook rejects:

- a staged `.env` or `docker.local.env`
- HTML entities `&gt;`, `&lt;`, `&amp;` in `.github/workflows` or `.github/scripts`
- CRLF in `.github/scripts`, workflows, `Dockerfile`, `nginx/`, or `.githooks`
- a `FROM` line that is not `image:tag@sha256:…`
- a missing `.dockerignore`
- `npx tsc --noEmit` when `node_modules/typescript` is present

## What a change has to keep true

- Federation name stays `tenders`, the expose stays `./App`, and the shared React version stays aligned with web-shell (`rsbuild.config.ts`).
- `./App` keeps optional `userLabel` and `onLogout`. New required props are a breaking change ([VERSIONING.md](VERSIONING.md)).
- Route prefix stays `/t/:slug/tenders/*` unless VERSIONING and the shell are updated together.
- A new `PUBLIC_*` variable is documented in [README.md](README.md) and given a Dockerfile `ARG` default when the image needs it.
- Theme preference stays in the SDK storage namespace for this remote.
- nginx keeps `/healthz`, port 8080, and no-cache on `remoteEntry.js`.

## Tests

| Layer | Directory | Use it for |
|---|---|---|
| Unit | `src/tests/unit` | Theme helpers, presentational UI helpers, `main.tsx` |
| End to end | `src/tests/e2e` | Render `App` inside `MemoryRouter` (embedded) and without one (standalone `BrowserRouter`) |

`npm run test:ci` must stay at or above 95% statements, branches, functions, and lines. The check is `.github/scripts/coverage-gate.mjs`, not a Vitest threshold.

## Docs to touch

| You changed | Update |
|---|---|
| `src/`, dependencies, Dockerfile, nginx, Rsbuild or federation config, `index.html` | `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md) |
| A route, prop, or `PUBLIC_*` name | [README.md](README.md) and, if the contract moved, [VERSIONING.md](VERSIONING.md) |
| A pipeline job | [docs/pipeline/README.md](docs/pipeline/README.md) and the matching runbook |

## Branches and commits

`feat/…`, `fix/…`, `docs/…`, `chore/…`. Commit subjects say why.

## Releases

Maintainers tag `vX.Y.Z` after the changelog has `## [X.Y.Z] - YYYY-MM-DD`. Image tags drop the `v`. Details: [VERSIONING.md](VERSIONING.md) and [docs/runbook-release.md](docs/runbook-release.md).
