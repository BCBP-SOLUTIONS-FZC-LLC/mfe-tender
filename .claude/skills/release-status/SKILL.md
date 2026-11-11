---
name: release-status
description: After a release has published, update every document that states mfe-tender's latest version or release status (README, VERSIONING, ARCHITECTURE, CHANGELOG notes, .claude/CLAUDE.md, .claude/operations.md), find references to [Unreleased] for changes that have now shipped, and open the docs-only PR.
argument-hint: "<version without v, e.g. 0.1.0>"
disable-model-invocation: true
---

# /release-status

Record that `v$ARGUMENTS` is released. Run it after `/release` step 6, once `release.yml` has published and `gh release view v$ARGUMENTS` shows the assets.

## 0. Preconditions

```bash
gh release view v$ARGUMENTS --json isPrerelease,assets -q '.assets[].name'   # the dist tarball, remote-manifest-entry.json, checksums, SBOM, provenance
git switch main && git pull --ff-only
jq -r .version package.json                                                   # exactly $ARGUMENTS
git switch -c docs/release-status-v$ARGUMENTS
```

Read the version's CHANGELOG section first: the summary you write below comes from it (what changed in the runtime contract, whether anything is breaking, the SDK pin).

## 1. The places that state the release status

Find them; don't trust this list to be complete:

```bash
git grep -n -E "Nothing is tagged|nothing is tagged|0\.0\.0|Not deployed|not deployed|\*\*Unreleased\*\*|latest (release|is)|Status:\*\*|Status \(|no \`?0\.1\.0" -- README.md VERSIONING.md ARCHITECTURE.md CONTRIBUTING.md CHANGELOG.md docs .claude
```

| File | What to change |
|---|---|
| `README.md` | Header **Status** (the released version, its date, still not deployed unless an operator says so); *Runtime* line if the SDK pin changed |
| `VERSIONING.md` | *Supported releases* (a row for `v$ARGUMENTS`: status, image tag, notes; drop the "*(none)*" row); *Guarantees* (still pre-`v1`?); *Pull and verify the image* (`0.1.0` example → the real tag); *Static bundle* example names |
| `ARCHITECTURE.md` | Any "nothing is tagged" / release wording |
| `CHANGELOG.md` | The intro paragraph ("Nothing is tagged yet …"), and *Current architecture notes* under `[Unreleased]` if they state the release status |
| `.claude/CLAUDE.md` | **Status** (released version and date, what it contained; remove "nothing is tagged") |
| `.claude/operations.md` | *Release* section if it still describes the first release as untested |

Dates are the CHANGELOG's (UTC), the same as the release section.

## 2. Shipped changes still called `[Unreleased]`

```bash
git grep -n "\[Unreleased\]" -- '*.md' ':!CHANGELOG.md'
```

Each hit that describes a change now in the released section becomes that version (`` CHANGELOG `$ARGUMENTS` ``). Keep the generic ones ("add an entry under `[Unreleased]`").

## 3. Check and open the PR

```bash
npx vitest run test/unit/docs     # diagrams still match
git add -A && git commit -m "docs: release status is v$ARGUMENTS"
git push -u origin HEAD
gh pr create --base main --title "docs: release status is v$ARGUMENTS" --body "…"
```

The body says what was released (the tag's commit, the image digest and tags, the Release assets) and what this changes. It is Markdown-only, so `ci.yml` skips it and it gets no required checks: say so; it merges only with the user's override. After the merge, delete the branch. Ask before pushing.
