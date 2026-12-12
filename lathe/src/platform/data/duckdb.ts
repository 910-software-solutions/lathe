// DuckDB, as Lathe's code imports it: @duckdb/node-api, after ./duckdb-binding.ts has chosen the engine it loads.
// Import DuckDB from here, never from @duckdb/node-api directly, so the choice is always made first.
import './duckdb-binding.ts';
export * from '@duckdb/node-api';
