#!/usr/bin/env bash
# PostToolUse (Edit|Write|MultiEdit): keep an edited file in the shape CI expects.
#   *.ts / *.tsx / *.js / *.mjs / *.cjs          `eslint --fix`; what it cannot fix goes back to Claude (exit 2)
#   src/** / .dependency-cruiser.cjs             `npm run arch-lint` (component map, named rules, cycles)
#   docs/**/mermaid/*.mmd, ARCHITECTURE.md,       test/unit/docs/diagrams.test.ts (fence = source)
#   docs/pipeline/README.md
set -uo pipefail

f=$(jq -r '.tool_input.file_path // empty')
[ -n "$f" ] || exit 0
root="${CLAUDE_PROJECT_DIR:-$PWD}"
case "$f" in "$root"/*) ;; *) exit 0 ;; esac
rel=${f#"$root"/}
[ -f "$f" ] || exit 0

status=0

case "$rel" in
  node_modules/* | dist/* | coverage/* | test-results/*) exit 0 ;;
  docs/architecture/mermaid/*.mmd | docs/pipeline/mermaid/*.mmd | ARCHITECTURE.md | docs/pipeline/README.md)
    if ! out=$(cd "$root" && npx vitest run test/unit/docs/diagrams.test.ts 2>&1); then
      echo "A mermaid fence and its .mmd source differ after editing $rel; update the other side:" >&2
      echo "$out" | grep -E 'embeds|is not embedded|names a source|Expected|Received|^\s+[-+] ' >&2
      exit 2
    fi
    exit 0 ;;
  *.ts | *.tsx | *.js | *.mjs | *.cjs)
    if ! out=$(cd "$root" && npx eslint --fix --no-warn-ignored "$rel" 2>&1); then
      echo "ESLint problems left in $rel after --fix:" >&2
      echo "$out" >&2
      status=2
    fi ;;
esac

case "$rel" in
  src/* | .dependency-cruiser.cjs)
    if ! out=$(cd "$root" && npm run -s arch-lint 2>&1); then
      echo "Architecture lint fails after editing $rel (declare the dependency in .dependency-cruiser.cjs, or remove it):" >&2
      echo "$out" >&2
      status=2
    fi ;;
esac

exit $status
