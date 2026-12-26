#!/usr/bin/env bash
# Installs pinned tooling and records cache state. Args are pnpm filters.
set -euo pipefail
start=$(date +%s)
export DEMO_STORE="$PWD/.pnpm-store"
if [ "${DEMO_CACHE:-cold}" = "warm" ]; then
  if [ -n "$(ls -A "$DEMO_STORE" 2>/dev/null)" ]; then state=hit; else state=miss; fi
else
  state=off
  export DEMO_STORE=/tmp/cold-pnpm-store
  rm -rf "$DEMO_STORE"
fi
npm install --global --silent pnpm@12.18.0
pnpm install --frozen-lockfile --store-dir "$DEMO_STORE" "$@" 2>&1 | tee /tmp/install.log
end=$(date +%s)
mkdir -p metrics
printf '{"cacheRequested":"%s","cacheState":"%s","setupSeconds":%d}\n' \
  "${DEMO_CACHE:-cold}" "$state" "$((end - start))" > /tmp/setup.json
echo "cache=$state setup=$((end - start))s"
