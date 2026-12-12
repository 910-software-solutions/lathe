// Which DuckDB engine Lathe loads on Linux x64 (glibc). From DuckDB 2, DuckDB's own Linux x64 build
// (@duckdb/node-bindings-linux-x64) is compiled for x86-64-v3 (AVX2, BMI2, FMA), so on an older CPU, such as the
// gateway's Xeon E5-2680 v2, loading it stops the process with "Illegal instruction". tooling/duckdb-baseline builds
// the same DuckDB release for x86-64-v2 as the package lathe-duckdb-linux-x64-baseline, which holds DuckDB's own
// binding beside that engine. When the package is installed, this module sends the binding's load there instead, on
// every Linux x64 host, so each one runs the same engine: there is no CPU detection to get wrong (an emulated CPU, for
// one, reports the host's flags). LATHE_DUCKDB_BINDING=upstream loads DuckDB's own build instead, for comparison; it
// needs an x86-64-v3 CPU. Elsewhere (macOS, Windows, Linux on ARM or with musl) nothing changes.
// It must run before @duckdb/node-bindings first loads: ./duckdb.ts imports it ahead of @duckdb/node-api, and Lathe's
// code imports DuckDB only through ./duckdb.ts.
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

/** What @duckdb/node-bindings requires on Linux x64 with glibc. */
const UPSTREAM_BINDING = '@duckdb/node-bindings-linux-x64/duckdb.node';

function baselineBinding(): string | undefined {
  if (process.platform !== 'linux' || process.arch !== 'x64' || process.env.LATHE_DUCKDB_BINDING === 'upstream') return undefined;
  try {
    return createRequire(import.meta.url).resolve('lathe-duckdb-linux-x64-baseline/duckdb.node');
  } catch {
    return undefined;
  }
}

const baseline = baselineBinding();
if (baseline) {
  const url = pathToFileURL(baseline).href;
  registerHooks({ resolve: (specifier, context, next) => (specifier === UPSTREAM_BINDING ? { url, shortCircuit: true } : next(specifier, context)) });
}
