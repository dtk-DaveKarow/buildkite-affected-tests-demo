#!/usr/bin/env bash
# Check branch only: uploads the plain path rule instead of asking Nx.
set -euo pipefail
buildkite-agent pipeline upload .buildkite/if-changed.yml
