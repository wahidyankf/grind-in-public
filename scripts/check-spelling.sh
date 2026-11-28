#!/usr/bin/env bash
# British spelling in repository-owned terms. The forbidden form is written as a
# pattern, so this file never contains the word it rejects.
set -euo pipefail

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"

pattern='behavio[r]'

set +e
rg -n -i -- "$pattern" apps specs scripts .husky
status=$?
set -e

case "$status" in
0)
	echo 'ERROR: repository-owned terms must use the British spelling behaviour' >&2
	exit 1
	;;
1) exit 0 ;;
*) exit "$status" ;;
esac
