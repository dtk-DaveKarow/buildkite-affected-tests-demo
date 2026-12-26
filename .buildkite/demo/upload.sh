#!/usr/bin/env bash
# Generates steps and adds them to the running build.
#   start  one-machine arms go straight to a test step; split arms add a planning step
#   split  asks Nx for the package list and adds one step per group
set -euo pipefail
mode="${1:?start or split}"
if [ "$mode" = split ]; then bash .buildkite/demo/setup.sh --filter .; fi
node .buildkite/demo/plan.mjs "$mode" > "pipeline-$mode.json"
cat "pipeline-$mode.json"
buildkite-agent artifact upload "pipeline-$mode.json"
buildkite-agent pipeline upload "pipeline-$mode.json"
