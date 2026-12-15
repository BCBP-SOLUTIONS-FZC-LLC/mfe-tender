---
name: release
description: Prepare a tagged release of mfe-tender (vX.Y.Z or vX.Y.Z-rc.N) - release branch, the CHANGELOG section, package.json version, the local gate, a dry run of release.yml's own verify scripts, the PR - then the tag steps for the user and watching release.yml to the GitHub Release.
argument-hint: "<version without v, e.g. 0.1.0>"
disable-model-invocation: true
---

# /release

Release `$ARGUMENTS` as [`VERSIONING.md`](../../../VERSIONING.md) § *Maintainer release process* describes. Nothing has been tagged yet (`package.json` is `0.0.0`), so the first run of this skill is also the first test of the process: write down anything that goes wrong in this file.

## 0. Preconditions

- `main` has everything for the release and its **CI on the head commit is green** (`gh run list --workflow ci.yml --branch main --limit 1`).
- `$ARGUMENTS` is the right bump for what `[Unreleased]` holds (VERSIONING's SemVer table; pre-`v1` anything may change, but say which runtime-contract items changed). A pre-release is `X.Y.Z-rc.N` or `-beta.N`.
- Each standalone deployment's `/config/runtime.json` names its `environment` and `auth.signInUrl`: nothing environment-specific is in the image (`docs/runbook-release.md`).
- The SDK pin equals the shell's that will load this release (`../web-shell/package.json`); the shell deploys first on an SDK move.
- No open PR is still meant for this release.

## 1. Branch and version

```bash
git switch main && git pull --ff-only
git switch -c release/v$ARGUMENTS
npm version $ARGUMENTS --no-git-tag-version      # package.json and package-lock.json
jq -r .version package.json                       # exactly $ARGUMENTS
```

## 2. CHANGELOG

```bash
node .claude/skills/release/release-changelog.mjs $ARGUMENTS          # date defaults to today (UTC)
```

It moves everything under `## [Unreleased]` into `## [$ARGUMENTS] - YYYY-MM-DD` and leaves a new `[Unreleased]` holding a copy of *Known gaps* and *Current architecture notes*. It refuses an empty `[Unreleased]`. Read the section once: a breaking contract change says so and says how the shell or an operator adapts.

Then update the places that state the release status in the same PR: VERSIONING *Supported releases* and *Guarantees* (still pre-`v1`?), README **Status**, `.claude/CLAUDE.md` **Status** (say "tagging pending" until step 5 is done; `/release-status` finishes it).

## 3. Verify, as release.yml will

```bash
npm ci
npm run lint && npm run arch-lint && npm run typecheck && npm run metrics-check
npm run test:ci && npm run build && npm run -s budget
RELEASE_TAG=v$ARGUMENTS bash .github/scripts/verify-changelog-entry.sh
```

All must pass before the PR. (`verify-release-tag.sh` needs the tag at HEAD, so it runs only in the workflow.)

## 4. The release PR

Commit as `chore(release): v$ARGUMENTS` (body: the version bump, the CHANGELOG step, the checks). Push the branch and open the PR into `main` with the tag steps (below) in its description. Wait for CI and the `changelog` check; the user merges it.

## 5. The tag (the user)

Pushing the tag publishes. The `guard-release-tag.sh` hook refuses a tag whose commit is not on `origin/main`, whose `package.json` is not `$ARGUMENTS`, whose CHANGELOG lacks the section, or whose `ci.yml` run is not green. Before tagging, **`main`'s CI on the release merge commit must be green**. Then (ask first):

```bash
git switch main && git pull --ff-only
git tag -a v$ARGUMENTS -m "v$ARGUMENTS"
git push origin v$ARGUMENTS
```

## 6. Watch `release.yml`

`gh run list --workflow release.yml --limit 1`, then follow the run to the end. Expected: `validate-test`, `validate-quality`, `validate-metrics`, `validate-dependencies` → `build` (`✔ tag verified`, `✔ changelog entry found`, the tarball) → `docker` (Trivy CRITICAL/HIGH, SBOM, provenance, Cosign sign and verify, then the semver tags) → `publish`. On failure use `/ci-triage <run URL>` and [`docs/runbook-release.md`](../../../docs/runbook-release.md). A workflow bug is fixed on `main` and ships as the next patch; never move a published tag.

Then `gh release view v$ARGUMENTS`: `mfe-tender_v$ARGUMENTS_dist.tar.gz`, the manifest entry, checksums, the SBOM and provenance; a pre-release for a tag with `-`.

## 7. After

Run `/release-status $ARGUMENTS`, delete the merged release branch, and tell the shell's operators what to change in `/remotes/manifest.json` (absolute `entry`, the new `integrity` from the release's `remote-manifest-entry.json`, `ownerDomain: tender_management`), and whether the SDK pin, the expose, the props or the routes changed.

## Notes from past runs

- **v0.1.0 (2026-11-11), the first run.** Step 3's `npm run test:ci` failed: `test/unit/claude/hooks.test.ts` ("accepts the real CHANGELOG.md") always cut `0.1.0` from the real file, so it broke as soon as that section existed. It now cuts the next patch after the newest released section. Also check, in step 2, that the status lines outside the four named here say the release is prepared: ARCHITECTURE's intro and status, the LLD's Version row and §15 #3, README's `BUILD_VERSION` row and manifest example, the new `[Unreleased]` copy of *Known gaps* (Pre-v1, Deployment). Never write the literal heading text `## [<version>]` for the version being cut anywhere else in `CHANGELOG.md`: `release-changelog.mjs` refuses it.
- **v0.1.0, step 4.** `guard-release-tag.sh` blocked `gh pr create`: the PR body's tag instructions (`git tag -a v…`) are parsed as a real tag command, so write the body to a file and pass `--body-file <path>`. Doing so also exposed a hook bug: under `set -o pipefail`, `git show …:CHANGELOG.md | grep -qF` died of SIGPIPE (141) once the CHANGELOG was longer than a pipe buffer, so the hook reported the `0.1.0` section missing and would have refused the real tag. It now reads all of grep's input; a test in `test/unit/claude/hooks.test.ts` fails without the fix.
