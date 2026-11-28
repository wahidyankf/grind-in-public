#!/usr/bin/env bash
# Format only the paths the gate selected. A deleted path has no bytes to format,
# and a path outside the Prettier set is left untouched.
# RHINO supplies the locked node_modules/.bin on PATH, so the bare name resolves to the locked prettier in
# any checkout, including a replay snapshot with no node_modules. npx is not used because it can fetch an
# unlocked version.
set -euo pipefail

for file in "$@"; do
	[[ -e "$file" || -L "$file" ]] || continue
	case "$file" in
	*.js | *.cjs | *.mjs | *.jsx | *.ts | *.cts | *.mts | *.tsx | *.json | *.jsonc | *.css | *.scss | *.md | *.mdx | *.yaml | *.yml | *.html)
		prettier --write "$file"
		;;
	*) ;;
	esac
done
