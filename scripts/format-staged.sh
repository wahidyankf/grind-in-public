#!/usr/bin/env bash
# Format only the paths the gate selected. A deleted path has no bytes to format, and a path outside the oxfmt set is
# left untouched. A path the oxfmt configuration ignores is skipped too: oxfmt has no target for it and would exit 2,
# so the unmatched-pattern flag lets it pass. That flag only relaxes unmatched patterns; a file oxfmt does take still
# fails the gate when it cannot be formatted.
# RHINO supplies the locked node_modules/.bin on PATH, so the bare name resolves to the locked oxfmt in
# any checkout, including a replay snapshot with no node_modules. pnpm dlx is not used because it can fetch an
# unlocked version.
set -euo pipefail

for file in "$@"; do
	[[ -e "$file" || -L "$file" ]] || continue
	case "$file" in
	*.js | *.cjs | *.mjs | *.jsx | *.ts | *.cts | *.mts | *.tsx | *.json | *.jsonc | *.css | *.scss | *.md | *.mdx | *.yaml | *.yml)
		oxfmt --write --no-error-on-unmatched-pattern "$file"
		;;
	*) ;;
	esac
done
