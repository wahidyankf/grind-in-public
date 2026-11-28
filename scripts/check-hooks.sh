#!/usr/bin/env bash
# Hook health: Git must run the hooks husky installed, and each hook file must be
# executable. Prints nothing on success; prints one line naming the defect otherwise.
set -euo pipefail

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"

fail() {
	printf 'check-hooks: %s\n' "$1" >&2
	exit 1
}

hooks_dir=.husky/_
hooks_path=$(git config --get core.hooksPath || true)
if [[ "$hooks_path" != "$hooks_dir" ]]; then
	fail "core.hooksPath is '${hooks_path:-unset}', not $hooks_dir"
fi

for hook in pre-commit commit-msg pre-push; do
	[[ -e "$hooks_dir/$hook" ]] || fail "$hooks_dir/$hook is missing"
done

while IFS= read -r path; do
	name=${path#.husky/}
	# Only files directly in .husky are hooks; README.md documents them and is not run.
	[[ "$name" == */* || "$name" == README.md ]] && continue
	[[ -x "$path" ]] || fail "$path is not executable"
done < <(git ls-files -- .husky)
