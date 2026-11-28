#!/usr/bin/env bash
# Runs one command, streams its output to the console, and keeps the whole output
# in a log file. RHINO discards a failing child's output, so a CI step runs its suite
# through this wrapper, and the job shows and keeps the log when the step fails.
# Exits with the command's own status, or 2 on a usage error.
set -uo pipefail

usage() {
	printf '%s\n' 'usage: scripts/tee-output.sh <log-file> -- <command> [args...]' >&2
	exit 2
}

[[ $# -ge 3 && "$2" == -- ]] || usage

log_file=$1
shift 2

mkdir -p -- "$(dirname -- "$log_file")" || exit 1

"$@" 2>&1 | tee -- "$log_file"
exit "${PIPESTATUS[0]}"
