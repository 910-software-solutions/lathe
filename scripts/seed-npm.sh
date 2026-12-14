#!/bin/bash
# seed-npm.sh: in Lathe's CI image (Conveyor's batch Job), start setup's npm ci runs from the image's npm cache
# (/opt/npm-seed, filled from main's four lock files by ci/Containerfile) instead of downloading every package: a copy
# into this run's own cache (npm_config_cache), made only when it is not there yet, so nothing is shared or written
# back. npm checks each tarball against the lock file's integrity hash. Anywhere else (no /opt/npm-seed) it does
# nothing. sdlc.yaml's setup runs it first.
set -euo pipefail
[ -d /opt/npm-seed/_cacache ] || exit 0
cache=$(npm config get cache)/_cacache
if [ -e "$cache" ]; then
  echo "seed-npm: $cache is there already; not seeded"
  exit 0
fi
mkdir -p "$(dirname "$cache")"
cp -R /opt/npm-seed/_cacache "$cache.seeding" && chmod -R u+w "$cache.seeding" && mv "$cache.seeding" "$cache"
echo "seed-npm: $cache from /opt/npm-seed/_cacache"
