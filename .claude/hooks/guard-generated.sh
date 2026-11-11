#!/usr/bin/env bash
# PreToolUse (Edit|Write|MultiEdit|NotebookEdit): block hand edits to generated or local-only files, and to
# the sibling repositories this one reads but never modifies (.claude/CLAUDE.md, "Critical Rules"). Exit 2
# blocks the tool call and shows the reason to Claude. Tested by test/unit/claude/hooks.test.ts.
set -euo pipefail

f=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty')
[ -n "$f" ] || exit 0
root="${CLAUDE_PROJECT_DIR:-$PWD}"

block() {
  echo "Blocked: $1" >&2
  exit 2
}

# Sibling repositories: everything else under XPertPMS (../web-shell, ../mfe-dashboard, IAM, …) and the
# shared libraries (XPertSharedLib: platform-reactcommon). Derived from the path alone (the directories need
# not exist); never "/", which would match everything. A cross-team ask is a .md directly in the frontend/
# folder, for the user to share: that one file pattern is allowed.
frontend=$(dirname "$root")
xpert=$(dirname "$frontend")
shared="$(dirname "$xpert")/XPertSharedLib"
under() { [ "$1" != "/" ] && [ "$1" != "//XPertSharedLib" ] && case "$f" in "$1"/*) return 0 ;; esac; return 1; }
case "$f" in
  "$root"/*) ;;
  "$frontend"/*.md)
    case "${f#"$frontend"/}" in */*) block "$f is in a sibling repository, which this repository only reads. Change it in that repository (its own PR), or write the ask as a .md directly in $frontend/ for the user to share." ;; esac ;;
  *)
    if under "$xpert" || under "$shared"; then
      block "$f is in a sibling repository, which this repository only reads. Change it in that repository (its own PR), or write the ask as a .md directly in $frontend/ for the user to share."
    fi ;;
esac

rel=${f#"$root"/}
case "$rel" in
  dist/* | coverage/* | test-results/* | playwright-report/* | node_modules/*)
    block "$rel is build or test output. Change the source and rebuild (npm run build, npm run test:ci, npm run test-browser)." ;;
  package-lock.json)
    block "package-lock.json is written by npm. Change package.json and run \`npm install\` (export NODE_AUTH_TOKEN=\$(gh auth token) first); platform packages move together, pinned exactly to web-shell's version." ;;
  .env | docker.local.env | */.env)
    block "$rel is the developer's local, untracked config. Ask the user to edit it; never write credentials to a file." ;;
esac
exit 0
