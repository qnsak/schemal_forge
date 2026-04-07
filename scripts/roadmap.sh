#!/bin/sh

set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
PHASE_FILE="$ROOT_DIR/docs/current-phase.env"

if [ ! -f "$PHASE_FILE" ]; then
  echo "Missing $PHASE_FILE" >&2
  exit 1
fi

. "$PHASE_FILE"

: "${CURRENT_PHASE_ID:?CURRENT_PHASE_ID is required}"

print_phase() {
  phase_id=$1
  phase_name=$2

  if [ "$CURRENT_PHASE_ID" -eq "$phase_id" ]; then
    echo "* Phase $phase_id - $phase_name [current]"
  elif [ "$CURRENT_PHASE_ID" -gt "$phase_id" ]; then
    echo "* Phase $phase_id - $phase_name [done]"
  else
    echo "* Phase $phase_id - $phase_name [pending]"
  fi
}

echo "SchemaForge Roadmap"
print_phase 0 "Project Setup"
print_phase 1 "First Vertical Slice"
print_phase 2 "Admin API"
print_phase 3 "Frontend Admin Workbench"
print_phase 4 "Enhanced Mock Features"
