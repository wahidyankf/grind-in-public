#!/usr/bin/env bash
# Probes format-staged.sh against a scratch repository whose oxfmt configuration ignores one path. The ignored path
# must pass untouched, a formatted path must be formatted, and a file oxfmt takes but cannot parse must fail the run.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
script="$root/scripts/format-staged.sh"
scratch=$(mktemp -d "${TMPDIR:-/tmp}/format-staged-test.XXXXXX")
trap 'rm -rf "$scratch"' EXIT

cd "$scratch"
printf '%s\n' '{ "ignorePatterns": ["ignored/**"] }' > .oxfmtrc.json
mkdir -p ignored src
printf 'const  kept =1\n' > ignored/a.ts
printf 'const  formatted =1\n' > src/b.ts
printf 'const = ;\n' > src/broken.ts

export PATH="$root/node_modules/.bin:$PATH"

bash "$script" ignored/a.ts src/b.ts
[[ "$(cat ignored/a.ts)" == 'const  kept =1' ]] || { echo "ignored path was changed" >&2; exit 1; }
[[ "$(cat src/b.ts)" == 'const formatted = 1;' ]] || { echo "formatted path was not formatted" >&2; exit 1; }

# CI checks these types with oxfmt --check, so the hook must format them too.
printf 'a{color:red}\n' >src/style.css
printf 'key:   1\n' >src/config.yaml
bash "$script" src/style.css src/config.yaml
if ! oxfmt --check src/style.css src/config.yaml >/dev/null 2>&1; then
	echo "CSS or YAML was left unformatted, so CI would reject the commit" >&2
	exit 1
fi

if bash "$script" src/broken.ts > /dev/null 2>&1; then
	echo "a file oxfmt takes but cannot parse passed the gate" >&2
	exit 1
fi

echo "format-staged: ignored paths skipped, formatted paths written, unparsable paths refused"
