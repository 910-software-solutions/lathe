#!/usr/bin/env bash
# Builds lathe-duckdb-linux-x64-baseline: DuckDB's own Node binding for Linux x64 (glibc), with its engine
# (libduckdb.so) rebuilt from the same DuckDB release for a baseline x86-64 CPU.
#
# Why: from DuckDB 2.0, DuckDB's Linux x64 builds target x86-64-v3 (-march=x86-64-v3: AVX2, BMI2, FMA; duckdb/duckdb
# PR 24391), and @duckdb/node-bindings-linux-x64 ships that libduckdb.so. On a CPU without them, such as the gateway's
# Xeon E5-2680 v2 (Ivy Bridge), loading the binding stops with "Illegal instruction" in a static initializer of
# libduckdb.so, before Lathe runs a line. This build is the same DuckDB source at the same commit, with DuckDB's own
# EXTENSION optimization profile (-march=x86-64-v2 -mtune=generic, what DuckDB uses for its extensions), its own
# manylinux_2_28 image family (glibc 2.28), jemalloc, and the extensions the upstream library links (autocomplete,
# core_functions, icu, json and parquet; emulated-check.sh compares them). Only the code generation differs, and there
# is no link-time optimization, which DuckDB's compatibility builds leave out too.
#
# The binding itself (duckdb.node, built for a baseline CPU already) is DuckDB's, taken unchanged from the npm package
# whose version and integrity lathe/package-lock.json pins; it loads the libduckdb.so beside it (RUNPATH $ORIGIN).
#
#   tooling/duckdb-baseline/build.sh <out-dir>
#
# Needs docker, npm, jq and git on an x86-64 Linux host (a GitHub-hosted runner: .github/workflows/duckdb-baseline.yml).
# Writes <out-dir>/lathe-duckdb-linux-x64-baseline-<version>.tgz and <out-dir>/build-info.txt.
set -euo pipefail

# The DuckDB release the pinned binding is built from, and the commit its tag names (checked after the clone).
DUCKDB_TAG=v2.0.0
DUCKDB_COMMIT=d54cbbe3df17e8e5ce68312f483b4155836112aa
# quay.io/pypa/manylinux_2_28_x86_64, the image DuckDB's Linux release scripts name, pinned by digest.
BUILD_IMAGE=quay.io/pypa/manylinux_2_28_x86_64@sha256:a68affc83eb85ea2d53c3ae9a72166148da53633b0a0e78b09b4ada08d958f5e
PACKAGE=lathe-duckdb-linux-x64-baseline

here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
out="$(mkdir -p "${1:?usage: build.sh <out-dir>}" && cd "$1" && pwd)"
work="$(mktemp -d)"
# The build runs as root in its container; its files are handed back to this user at its end, for this cleanup.
trap 'rm -rf "$work" || true' EXIT

# 1. DuckDB's own binding package, exactly as lathe/package-lock.json pins it.
lock_entry="$(jq -c '.packages["node_modules/@duckdb/node-bindings-linux-x64"]' "$repo/lathe/package-lock.json")"
version="$(jq -r .version <<<"$lock_entry")"
integrity="$(jq -r .integrity <<<"$lock_entry")"
[ -n "$version" ] && [ "$version" != null ] || { echo "lathe/package-lock.json pins no @duckdb/node-bindings-linux-x64"; exit 1; }
case "$version" in "${DUCKDB_TAG#v}"-r.*) ;; *) echo "The lockfile pins binding $version, but this script builds DuckDB $DUCKDB_TAG: update DUCKDB_TAG and DUCKDB_COMMIT."; exit 1 ;; esac
(cd "$work" && npm pack --silent "@duckdb/node-bindings-linux-x64@$version" > /dev/null)
upstream_tgz="$work/duckdb-node-bindings-linux-x64-$version.tgz"
actual="sha512-$(openssl dgst -sha512 -binary "$upstream_tgz" | openssl base64 -A)"
[ "$actual" = "$integrity" ] || { echo "The binding from npm ($actual) is not the one the lockfile pins ($integrity)."; exit 1; }
mkdir "$work/pkg" && tar -xzf "$upstream_tgz" -C "$work/pkg" --strip-components=1 --no-same-owner

# 2. DuckDB at the release's commit.
git clone --quiet --depth 1 --branch "$DUCKDB_TAG" https://github.com/duckdb/duckdb.git "$work/duckdb"
head="$(git -C "$work/duckdb" rev-parse HEAD)"
[ "$head" = "$DUCKDB_COMMIT" ] || { echo "Tag $DUCKDB_TAG is $head, not $DUCKDB_COMMIT."; exit 1; }

# 3. libduckdb.so for x86-64-v2, in the manylinux_2_28 image. DuckDB 2.0 takes its version from DUCKDB_VERSION, as its
# own release builds set it; without it the version comes from the commit count, which is 1 in this shallow clone
# (v2.0.0-dev1), and the built engine would not report itself as DuckDB's release.
docker run --rm -v "$work/duckdb:/duckdb" -w /duckdb -e DUCKDB_COMMIT="$DUCKDB_COMMIT" -e DUCKDB_VERSION="$DUCKDB_TAG" -e OWNER="$(id -u):$(id -g)" \
  "$BUILD_IMAGE" bash -euo pipefail -c '
  trap "chown -R \"\$OWNER\" /duckdb" EXIT
  command -v cmake > /dev/null || dnf -y -q install cmake
  command -v ninja > /dev/null || dnf -y -q --enablerepo=powertools install ninja-build || true
  gen=""; command -v ninja > /dev/null && gen=ninja
  git config --global --add safe.directory /duckdb
  GEN="$gen" \
  DUCKDB_OPTIMIZATION_PROFILE=EXTENSION \
  BUILD_JEMALLOC=1 \
  BUILD_EXTENSIONS="autocomplete;icu;json;parquet" LINK_CORE_EXTENSIONS=1 \
  DUCKDB_CAPABILITIES="httplib loadable_extensions" \
  DISABLE_SANITIZER=1 CMAKE_VARS_BUILD="-DBUILD_UNITTESTS=0 -DBUILD_SHELL=0" \
  make release
  # The flags DuckDB reported, and the compile commands, name the baseline target and never v3.
  grep -Fq -- "-march=x86-64-v2" build/release/compile_commands.json
  for flag in -march=x86-64-v3 -march=native; do
    if grep -Fq -- "$flag" build/release/compile_commands.json; then echo "The build compiles with $flag."; exit 1; fi
  done
  ls -l build/release/src/libduckdb.so
'

# 4. The package: DuckDB's binding with the baseline engine beside it.
cp "$work/duckdb/build/release/src/libduckdb.so" "$work/pkg/libduckdb.so"
jq --arg name "$PACKAGE" --arg version "$version" \
  '{name: $name, version: $version, description: "DuckDB \($version)'"'"'s Node binding for Linux x64 (glibc), with libduckdb.so built for x86-64-v2 (Lathe, tooling/duckdb-baseline)", license, os: ["linux"], cpu: ["x64"], libc: ["glibc"], repository: {type: "git", url: "https://github.com/910-software-solutions/lathe.git", directory: "tooling/duckdb-baseline"}}' \
  "$work/pkg/package.json" > "$work/pkg/package.json.new"
mv "$work/pkg/package.json.new" "$work/pkg/package.json"
cat > "$work/pkg/README.md" <<EOF
# $PACKAGE $version

DuckDB's Node binding for Linux x64 (glibc), @duckdb/node-bindings-linux-x64@$version, with its engine
(libduckdb.so) rebuilt from DuckDB $DUCKDB_TAG ($DUCKDB_COMMIT) for x86-64-v2 instead of x86-64-v3, so it runs on CPUs
without AVX2, BMI2 or FMA. Built by tooling/duckdb-baseline/build.sh in github.com/910-software-solutions/lathe.
duckdb.node and LICENSE are DuckDB's, unchanged. Lathe loads it in place of @duckdb/node-bindings-linux-x64
(lathe/src/platform/data/duckdb-binding.ts).
EOF
tgz="$out/$PACKAGE-$version.tgz"
mkdir "$work/stage" && mv "$work/pkg" "$work/stage/package"
tar -czf "$tgz" -C "$work/stage" --owner=0 --group=0 --numeric-owner package
{
  echo "package: $PACKAGE@$version"
  echo "file: $(basename "$tgz")"
  echo "integrity: sha512-$(openssl dgst -sha512 -binary "$tgz" | openssl base64 -A)"
  echo "sha256: $(sha256sum "$tgz" | cut -d' ' -f1)"
  echo "duckdb: $DUCKDB_TAG $DUCKDB_COMMIT"
  echo "binding: @duckdb/node-bindings-linux-x64@$version $integrity"
  echo "image: $BUILD_IMAGE"
  echo "libduckdb.so sha256: $(sha256sum "$work/stage/package/libduckdb.so" | cut -d' ' -f1)"
} | tee "$out/build-info.txt"
