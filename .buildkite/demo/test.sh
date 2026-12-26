#!/usr/bin/env bash
set -euo pipefail
bash .buildkite/demo/setup.sh --filter . --filter "./packages/**"
status=0
node .buildkite/demo/test.mjs || status=$?
buildkite-agent artifact upload "metrics/*.json"
exit "$status"
