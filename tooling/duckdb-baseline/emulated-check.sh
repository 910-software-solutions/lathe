#!/usr/bin/env bash
# Runs Lathe on an emulated baseline x86-64 CPU and proves it behaves as on the host: the gateway and cluster hosts
# have CPUs without AVX2, BMI2 or FMA (the gateway's Xeon E5-2680 v2 is an Ivy Bridge), where DuckDB 2's own Linux x64
# build stops with "Illegal instruction" (see build.sh).
#
#   tooling/duckdb-baseline/emulated-check.sh
#
# Run from the repo root on an x86-64 Linux host that can run x86-64-v3 code, after `npm ci --prefix lathe` with
# lathe-duckdb-linux-x64-baseline installed in lathe/node_modules. Needs qemu-x86_64 (QEMU 10; QEMU 8.2's user mode
# cannot start Node 26) on PATH or in $QEMU. Each run under QEMU_CPU (default Nehalem: x86-64-v2, older than the gateway's
# Ivy Bridge) is a whole Node process emulated instruction by instruction.
#   1. The control: DuckDB's own build (LATHE_DUCKDB_BINDING=upstream) stops with SIGILL on the emulated CPU, so the
#      emulated CPU really lacks what DuckDB's build needs and the runs below prove something.
#   2. `lathe help` and `lathe check` run on the emulated CPU with Lathe's default binding (the baseline build).
#   3. The emulated check prints exactly what DuckDB's own build prints natively, with the same exit code.
#   4. Both builds report the same DuckDB version and source commit, and link the same extensions.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
qemu="${QEMU:-$(command -v qemu-x86_64)}" || { echo "qemu-x86_64 not found"; exit 1; }
cpu="${QEMU_CPU:-Nehalem}"
node="$(command -v node)"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
failed=0
fail() { echo "FAIL $*"; failed=1; }
ok() { echo "ok   $*"; }
emulated() { "$qemu" -cpu "$cpu" "$node" "$@"; }
# Each run starts from an empty schema cache of its own, so no run reads a file another build wrote.
fresh_cache() { export LATHE_CACHE_DIR="$out/cache-$1"; }

"$qemu" --version | head -1
echo "Emulated CPU: $cpu"
[ -d lathe/node_modules/lathe-duckdb-linux-x64-baseline ] || { echo "lathe-duckdb-linux-x64-baseline is not installed in lathe/node_modules"; exit 1; }

# 1. The control.
fresh_cache control
LATHE_DUCKDB_BINDING=upstream emulated lathe/bin/lathe.ts help > "$out/control.txt" 2>&1
code=$?
[ $code -eq 132 ] && ok "DuckDB's own build stops on $cpu with SIGILL (exit 132)" \
  || { fail "DuckDB's own build on $cpu: exit $code, expected 132 (SIGILL)"; tail -5 "$out/control.txt"; }

# 2. Lathe on the emulated CPU.
fresh_cache help
start=$SECONDS
emulated lathe/bin/lathe.ts help > "$out/help.txt" 2>&1
code=$?
[ $code -eq 0 ] && grep -q '^Usage: lathe' "$out/help.txt" && ok "lathe help on $cpu ($((SECONDS - start))s)" \
  || { fail "lathe help on $cpu: exit $code"; tail -20 "$out/help.txt"; }

fresh_cache emulated
start=$SECONDS
(cd lathe && emulated bin/lathe.ts check --root ..) > "$out/check-emulated.txt" 2> "$out/check-emulated.err"
emulated_code=$?
echo "     lathe check on $cpu: exit $emulated_code ($((SECONDS - start))s)"

# 3. The same check natively, with DuckDB's own build. Their output is compared, not QEMU's warnings on stderr.
fresh_cache native
(cd lathe && LATHE_DUCKDB_BINDING=upstream "$node" bin/lathe.ts check --root ..) > "$out/check-native.txt" 2> "$out/check-native.err"
native_code=$?
if [ $emulated_code -eq $native_code ] && cmp -s "$out/check-native.txt" "$out/check-emulated.txt"; then
  ok "lathe check on $cpu prints what DuckDB's own build prints natively (exit $native_code, $(wc -l < "$out/check-native.txt") lines)"
else
  fail "lathe check on $cpu (exit $emulated_code) differs from the native run with DuckDB's own build (exit $native_code)"
  diff "$out/check-native.txt" "$out/check-emulated.txt" | head -40
  tail -5 "$out/check-native.err" "$out/check-emulated.err"
fi
grep -E '^All [0-9]+ products?:|^[0-9]+ errors?,' "$out/check-emulated.txt" | tail -1

# 4. The same DuckDB, built twice.
# The probe imports DuckDB through Lathe's own module (lathe/src/platform/data/duckdb.ts), so it loads the binding Lathe
# would.
probe_file="$out/probe.mjs"
cat > "$probe_file" <<EOF
import { DuckDBInstance, version } from "file://$PWD/lathe/src/platform/data/duckdb.ts";
const c = await (await DuckDBInstance.create()).connect();
const rows = async (sql) => (await c.runAndReadAll(sql)).getRows();
console.log(JSON.stringify({
  version: version(),
  source: (await rows("select source_id from pragma_version()"))[0][0],
  platform: (await rows("pragma platform"))[0][0],
  linked: (await rows("select extension_name from duckdb_extensions() where install_mode = 'STATICALLY_LINKED' order by 1")).map((r) => r[0]),
}));
EOF
baseline_info="$(emulated "$probe_file" 2> "$out/probe-baseline.err")"
upstream_info="$(LATHE_DUCKDB_BINDING=upstream "$node" "$probe_file" 2> "$out/probe-upstream.err")"
echo "     baseline build ($cpu): $baseline_info"
echo "     DuckDB's own build (native): $upstream_info"
[ -n "$baseline_info" ] && [ "$baseline_info" = "$upstream_info" ] && ok "both builds are the same DuckDB with the same linked extensions" \
  || fail "the baseline build is not the same DuckDB as DuckDB's own build"

[ $failed -eq 0 ] && echo "PASSED" || echo "FAILED"
exit $failed
