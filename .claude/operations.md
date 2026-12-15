# Operations

## Commands

| Command | What it does |
|---|---|
| `export NODE_AUTH_TOKEN=$(gh auth token)` | GitHub Packages token for `@bcbp-solutions-fzc-llc/*` (`read:packages`) |
| `npm ci` | Install from the lockfile |
| `npm run dev` | Dev server, port 5003 (`strictPort`), CORS open for the shell, no HMR/live reload: reload the shell by hand |
| `npm test` | Vitest once: unit, integration, e2e |
| `npm run test-unit` / `test-integration` / `test-e2e` | One suite. Integration builds the remote into a temp dir (a few seconds) |
| `npm run test:coverage` | With the v8 report |
| `npm run test:ci` | Coverage + the 95% gate + every `src/domain/` file >95%; what CI runs |
| `npm run metrics:inventory` | `test/unit/metrics` only |
| `npm run metrics-check` | The counters in `metrics.ts` against the SDK and `docs/observability.md` |
| `npm run lint` | ESLint (platform rules, React hooks, layer rules) |
| `npm run arch-lint` | dependency-cruiser over `src/` with `.dependency-cruiser.cjs`: component allow-list, named rules, no cycles |
| `npm run typecheck` | `tsc -p tsconfig.test.json` (sources and tests) |
| `npm run build` | `tsc` (src, then tests), empty `dist/`, both Rsbuild environments, remote manifest entry |
| `npm run budget` | Gzip budget over `dist/` (after a build) |
| `npm run preview` | Serve the production build on port 5003 |
| `npm run test-browser` | Playwright (Chromium, Firefox, WebKit) against `dist/`; build first |
| `npm run test-contract` / `contracts:check` / `contracts:pin` | The Workflow and IAM adapters against the pinned Swagger in `test/contract/swagger`; compare or re-pin it with `../docs` |
| `SMOKE_BASE_URL=http://localhost:18080 npm run test-smoke` | The smoke suite against a running image or deployment |
| `docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -t mfe-tender:dev .` | The image; run with `-p 18080:8080`, `GET /healthz` → `ok` |
| `IMAGE=mfe-tender:dev bash .github/scripts/smoke-tests.sh` | The CI smoke script against a local image |

Port 5003 may already be taken on this machine by another process; preview on another port rather than killing it.

## CI (`.github/workflows/`)

| Job | Gate |
|---|---|
| `Validate / Test` | `npm ci`, `npm run test:coverage`, `coverage-gate.mjs` (95%, domain >95%), `npm run build`, `npm run budget` |
| `Validate / Quality` | `npm run lint -- --max-warnings 0`, `npm run arch-lint`, `npm run metrics-check`, `npm run typecheck`, workflow hygiene (HTML entities, CRLF), digest-pinned `FROM`, `.dockerignore`, `npm audit` (production) |
| `Validate / Dependencies` | OWASP Dependency-Check on `package-lock.json`, fails at CVSS 7 (needs `NVD_API_KEY`; suppressions in `config/dependency-check-suppressions.xml`) |
| `Validate / Metrics` | gincommon's `metricslint check -strict` on the inventory (needs `PLATFORM_REPOS_TOKEN` or `CI_REPO_READ_TOKEN`) |
| `Build image (cache)` | Hadolint, then a cached build |
| `Trivy CVE scan` | CRITICAL / HIGH / UNKNOWN with a fix fail; SARIF and CycloneDX SBOM. Alpine findings: the runtime stage's `apk upgrade` covers the pinned base's lag; reproduce on `linux/amd64` (`/ci-triage`) |
| `Smoke tests` | `test/smoke` against the image: SPA rule, root-absolute scripts, manifest integrity, the SDK-validated runtime file, document headers |
| `Browser tests` | `test/browser` in Chromium, Firefox and WebKit with axe, inside `mcr.microsoft.com/playwright:<v>-noble` (digest-pinned; a step fails if the image lacks this `@playwright/test`'s browsers); gates the image push |
| `PR summary` | One comment with the results |
| `changelog` (`changelog-check.yml`) | `CHANGELOG.md` touched when `src/`, deps, Dockerfile, `nginx/`, `rsbuild.config.ts`, `config/**`, `public/config/**` or `index.html` changed |

`Push image → GHCR` runs on `main` only. Markdown-only changes skip `ci.yml`. Map and runbooks: [`docs/pipeline/README.md`](../docs/pipeline/README.md), `docs/runbook-*.md`.

## Pull Requests

- Target `main`; squash merge; delete the branch after merge.
- Check a PR's state before pushing more commits to it: a commit pushed after the merge does not reach `main`.
- A merge without the required approval needs `--admin`: only with the user's explicit yes.

## Release

0. Preconditions: `main`'s CI green on the commit to tag, and VERSIONING § Before the first tag. The user runs `/release X.Y.Z` (it is user-invoked only); it does step 1 and a dry run of `release.yml`'s verify scripts. Never write the literal `## [X.Y.Z]` heading text anywhere else in `CHANGELOG.md`: `release-changelog.mjs` refuses a version whose heading already appears.
1. On a branch: move `[Unreleased]` into `## [X.Y.Z] - YYYY-MM-DD`, set `package.json` `version` (`npm version X.Y.Z --no-git-tag-version`), update VERSIONING's table, README Status and `CLAUDE.md` Status. PR, merge.
2. Tag the merge commit: `git tag -a vX.Y.Z -m vX.Y.Z <sha>` and push the tag (ask first). Watch `gh run list --workflow release.yml`.

`release.yml` verifies the tag is HEAD and the changelog section is non-empty, builds the image (tags without `v`; nothing environment-specific: each deployment mounts its own `runtime.json`), Trivy, provenance, Cosign signature, and a GitHub Release with `mfe-tender_<tag>_dist.tar.gz`. No deploy job. Detail: [`docs/runbook-release.md`](../docs/runbook-release.md).

## Dependabot

`.github/dependabot.yml`: npm, Docker and Actions updates, one PR each (it reads GitHub Packages through the Dependabot secret `PACKAGES_READ_TOKEN`). It ignores `@bcbp-solutions-fzc-llc/*`: upgrade those by hand (below).

When several are open, combine them (as PR #8 replaced #3–#7):

1. Branch `chore/dependency-updates` from `main`. Apply each Dependabot diff (`gh pr diff <n>`), then `npm outdated`: `npm update <names>` for in-range updates, `npm install --save-exact <name>@<v>` for exact pins (`@playwright/test`, `dependency-cruiser`). Not the platform packages.
2. `@playwright/test` and the browser job's container (`.github/workflows/ci.yml`, `mcr.microsoft.com/playwright:v<v>-noble@sha256:…`) move together: `docker buildx imagetools inspect mcr.microsoft.com/playwright:v<v>-noble` gives the digest; the job fails when they drift. `typescript` stays within `typescript-eslint`'s peer range (`npm view typescript-eslint peerDependencies`; today `<6.1.0`).
3. Gate: lint, arch-lint, metrics-check, typecheck, `test:ci`, build, budget; the browser suite in the Playwright container (`docker run … mcr.microsoft.com/playwright:v<v>-noble npx --no-install playwright test`; macOS WebKit can flake, LLD §15 #14); the image as `linux/amd64` with Hadolint, Trivy (`--platform linux/amd64`) and `smoke-tests.sh`.
4. Update every doc quoting an old version (`grep`), a CHANGELOG entry, open the PR, close the Dependabot PRs with "Superseded by #<n>".

## Upgrading the Platform Packages

1. Check web-shell's versions (`../web-shell/package.json`); the SDK dev dependency must equal web-shell's, and the shell deploys first.
2. `npm install @bcbp-solutions-fzc-llc/frontend-sdk@<v> --save-exact` (and `webpack-preset`, `eslint-plugin` together), then set the peer to `^<v>`.
3. `npm test`, `npm run lint`, `npm run arch-lint`, `npm run build`; `test/integration/remote-entry.test.tsx` checks the share keys against what the shell provides.
4. CHANGELOG line; update the version in README, ARCHITECTURE, VERSIONING and [`CLAUDE.md`](CLAUDE.md). Read the SDK's CHANGELOG section for the version and remove any local code it makes redundant (alpha.6 did: `formatDate` on calendar-date strings, console warnings while logging is off).

## Claude Code Settings and Hooks (`.claude/settings.json`)

`settings.json` is checked in (created at the maintainer's request; change it only when asked). It holds:

- **Allowed without asking:** `npm test` / `run test*` / `run lint` / `run arch-lint` / `run typecheck` / `run build`, `npx vitest`, `npx tsc`, `npx eslint`, read-only `git` and `gh pr|run view`, `gh pr checks`. Pushing, PRs, merges and tags still ask.
- **`hooks/post-edit.sh`** (PostToolUse, Edit/Write/MultiEdit): `eslint --fix` on an edited `.ts/.tsx/.js/.mjs/.cjs` (problems it cannot fix go back to Claude); after editing a `src/` file or `.dependency-cruiser.cjs`, runs `npm run arch-lint`; after editing a `docs/**/mermaid/*.mmd`, `ARCHITECTURE.md` or `docs/pipeline/README.md`, runs `test/unit/docs/diagrams.test.ts` and reports a mismatch.
- **`hooks/guard-generated.sh`** (PreToolUse, Edit/Write/MultiEdit/NotebookEdit): blocks edits to the sibling repositories (the rest of `XPertPMS`, `XPertSharedLib`; a `.md` directly in `frontend/` for a cross-team ask is allowed), build and test output (`dist/`, `coverage/`, `test-results/`, `playwright-report/`), `package-lock.json` (npm writes it), `.env` and `docker.local.env`.
- **`hooks/guard-release-tag.sh`** (PreToolUse, Bash): a `v*` tag only on a commit on `origin/main` whose `package.json` version equals the tag, whose CHANGELOG has `## [X.Y.Z] - date`, and whose `ci.yml` run passed; never `git push --tags` / `--follow-tags` / `--mirror`.
- **`hooks/guard-secrets.sh`** (PreToolUse, Bash): `gh auth token` only inside `$(…)`; no echo/printf of `NODE_AUTH_TOKEN`, `GITHUB_TOKEN`, `GH_TOKEN`, `PLATFORM_REPOS_TOKEN`, `CI_REPO_READ_TOKEN`, `PACKAGES_READ_TOKEN`; no `printenv` / `env`; no reading `.env` or `docker.local.env`.
- The guards and `skills/release/release-changelog.mjs` are tested by `test/unit/claude/hooks.test.ts` (needs `bash` and `jq`).
- **Skills:** `/ci-triage <run URL>` (with `fetch-failures.sh` and `known-causes.md`: add each new cause), `/release <X.Y.Z>`, `/release-status <X.Y.Z>`, `/image-run` (browser suite, image, smoke), `/new-workspace-page <key> <path> "<Title>"` (a workspace tab end to end), `/sync-from-dashboard <area>` (port from mfe-dashboard; run by hand only). **Agents:** `invariant-reviewer`, `contract-change-reviewer`, `docs-consistency-reviewer` (pass a diff file), `constitution-reviewer`, `a11y-reviewer`.
- Personal overrides go in `.claude/settings.local.json` (git-ignored).
