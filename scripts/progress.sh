#!/bin/sh

set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
PHASE_FILE="$ROOT_DIR/docs/current-phase.env"
PROGRESS_FILE="$ROOT_DIR/docs/progress.md"

if [ ! -f "$PHASE_FILE" ]; then
  echo "Missing $PHASE_FILE" >&2
  exit 1
fi

if [ ! -f "$PROGRESS_FILE" ]; then
  echo "Missing $PROGRESS_FILE" >&2
  exit 1
fi

. "$PHASE_FILE"

: "${CURRENT_PHASE_ID:?CURRENT_PHASE_ID is required}"
: "${CURRENT_PHASE_NAME:?CURRENT_PHASE_NAME is required}"
: "${CURRENT_PHASE_STATE:?CURRENT_PHASE_STATE is required}"

echo "SchemaForge Progress"
echo "Phase $CURRENT_PHASE_ID: $CURRENT_PHASE_NAME"
echo "State: $CURRENT_PHASE_STATE"
echo
cat "$PROGRESS_FILE"
