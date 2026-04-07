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
: "${CURRENT_PHASE_NAME:?CURRENT_PHASE_NAME is required}"
: "${CURRENT_PHASE_STATE:?CURRENT_PHASE_STATE is required}"
: "${CURRENT_PHASE_GOAL:?CURRENT_PHASE_GOAL is required}"
: "${CURRENT_FOCUS:?CURRENT_FOCUS is required}"
: "${NEXT_STEP:?NEXT_STEP is required}"

echo "SchemaForge Phase"
echo "Phase $CURRENT_PHASE_ID: $CURRENT_PHASE_NAME"
echo "State: $CURRENT_PHASE_STATE"
echo "Goal: $CURRENT_PHASE_GOAL"
echo "Focus: $CURRENT_FOCUS"
echo "Next: $NEXT_STEP"
