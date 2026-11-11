#!/usr/bin/env bash
# PreToolUse (Bash): a release tag goes only on a commit that is on origin/main, whose package.json version
# equals the tag, whose CHANGELOG.md has the tag's section, and whose ci.yml run has passed (release.yml's
# verify-release-tag.sh and verify-changelog-entry.sh would fail the run later; this refuses it before the
# tag exists). Pushing every tag (--tags, --follow-tags, --mirror) is refused: push a release tag by name.
# Deleting a tag and listing tags are allowed. Exit 2 blocks the command and shows the reason to Claude.
# `gh` must be logged in (the CI check fails closed). Tested by test/unit/claude/hooks.test.ts.
set -uo pipefail

cmd=$(jq -r '.tool_input.command // empty')
[ -n "$cmd" ] || exit 0
root="${CLAUDE_PROJECT_DIR:-$PWD}"
SEMVER='v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?'

block() {
  echo "Blocked: $1" >&2
  exit 2
}

# A release tag named on its own (after a space, or as refs/tags/…), never inside a branch name (release/v1…).
tag_in() { grep -oE "(^|[[:space:]])(refs/tags/)?${SEMVER}([[:space:]]|$)" <<<"$1" | head -1 | tr -d '[:space:]' | sed 's#^refs/tags/##'; }

check() { # tag, commit-ish
  local tag=$1 rev=$2 version=${1#v} sha got out
  sha=$(git -C "$root" rev-parse --verify -q "${rev}^{commit}") || block "$tag: '$rev' is not a commit in this repository"
  got=$(git -C "$root" show "$sha:package.json" 2>/dev/null | jq -r '.version // empty')
  [ "$got" = "$version" ] || block "$tag on ${sha:0:7}: package.json version is ${got:-missing}, not $version. Tag the release PR's merge commit, after it merges (/release, VERSIONING.md)."
  # grep reads all of it (no -q): with pipefail, grep -q exiting at the first match makes git show die of
  # SIGPIPE (141) on a CHANGELOG longer than one pipe buffer, and the check would refuse a present section.
  git -C "$root" show "$sha:CHANGELOG.md" 2>/dev/null | grep -F "## [$version] - " >/dev/null ||
    block "$tag on ${sha:0:7}: CHANGELOG.md has no '## [$version] - YYYY-MM-DD' section (verify-changelog-entry.sh would fail the release)."
  git -C "$root" merge-base --is-ancestor "$sha" origin/main 2>/dev/null ||
    block "$tag on ${sha:0:7}: the commit is not on origin/main. Merge the release PR first, then git fetch."
  out=$(cd "$root" && gh run list --workflow ci.yml --commit "$sha" --limit 1 --json status,conclusion -q '.[0] | "\(.status) \(.conclusion)"' 2>&1) ||
    block "$tag: could not check main's CI on ${sha:0:7} with gh ($out)"
  [ "$out" = "completed success" ] || block "$tag: main's CI on ${sha:0:7} has not passed (${out:-no run}). Wait for it, or fix main first."
}

while IFS= read -r seg; do
  case "$seg" in
    *"git tag"*)
      rest=${seg#*git tag}
      [[ "$rest" =~ (^|[[:space:]])(-d|--delete|-l|--list|-v|--verify|-n[0-9]*)([[:space:]]|$) ]] && continue
      tag=$(tag_in "$rest")
      [ -n "$tag" ] || continue
      commit=$(grep -oE '(^|[[:space:]])[0-9a-f]{7,40}([[:space:]]|$)' <<<"$rest" | tail -1 | tr -d '[:space:]')
      check "$tag" "${commit:-HEAD}"
      ;;
    *"git push"*)
      rest=${seg#*git push}
      [[ "$rest" =~ (^|[[:space:]])(--tags|--follow-tags|--mirror)([[:space:]]|$) ]] && block "push a release tag by name (git push origin vX.Y.Z), never every tag"
      [[ "$rest" =~ (--delete|[[:space:]]:refs/tags/|[[:space:]]:v[0-9]) ]] && continue
      tag=$(tag_in "$rest")
      [ -n "$tag" ] || continue
      git -C "$root" rev-parse --verify -q "refs/tags/$tag" >/dev/null || continue # git itself will refuse it
      check "$tag" "refs/tags/$tag"
      ;;
  esac
done < <(sed -E 's/(&&|\|\||;|\|)/\n/g' <<<"$cmd")
exit 0
