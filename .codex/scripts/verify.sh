#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-quick}"

run() {
  echo "> $*"
  "$@"
}

case "$MODE" in
  quick)
    run npm --prefix web run build
    ;;
  full)
    run npm --prefix web run build
    run make api-test
    ;;
  *)
    echo "Usage: $0 [quick|full]" >&2
    exit 1
    ;;
esac

echo "Verification completed: $MODE"
