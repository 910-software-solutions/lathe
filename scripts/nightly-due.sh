#!/bin/bash
# The nightly fallback (.github/workflows/nightly-fallback.yml): GitHub runs scheduled workflows hours late or not at
# all (on this repo's first night, neither nightly.yml's 03:17 UTC run nor e2e.yml's 04:17 UTC run started). This asks
# whether WORKFLOW (default nightly.yml; also e2e.yml) ran on main in the last NIGHTLY_WINDOW_H hours (default 20): any
# run of it on main from this repository, scheduled or by hand, queued, running or finished, except a cancelled one. If
# none did, it starts one on main (gh workflow run). A scheduled run that comes later still runs: that costs one extra
# run, never a missed one.
#
# Prints due=true|false to $GITHUB_OUTPUT. If the API fails, it starts nothing and fails, so a broken check is seen
# rather than read as "ran".
# env: REPO (owner/name), GH_TOKEN; WORKFLOW, NOW (epoch seconds, for tests), NIGHTLY_WINDOW_H optional. DRY_RUN=1
# decides without starting a run. Adapted from the work tracker's own nightly fallback.
set -euo pipefail
out=${GITHUB_OUTPUT:-/dev/null}
workflow=${WORKFLOW:-nightly.yml}
case "$workflow" in
  nightly.yml|e2e.yml) ;;
  *) echo "::error::WORKFLOW must be nightly.yml or e2e.yml, not $workflow."; exit 2 ;;
esac
now=${NOW:-$(date -u +%s)}
hours=${NIGHTLY_WINDOW_H:-20}
since=$(date -u -d "@$((now - hours * 3600))" +%Y-%m-%dT%H:%M:%SZ)
runs=$(gh api "repos/$REPO/actions/workflows/$workflow/runs?branch=main&created=>=$since&per_page=50") || {
  echo "::error::Couldn't list $workflow's runs, so no fallback run was started."
  exit 1
}
n=$(printf '%s' "$runs" | REPO="$REPO" SINCE="$since" /usr/bin/python3 -I -c '
import json, os, sys
runs = json.load(sys.stdin).get("workflow_runs") or []
ok = [r for r in runs if r.get("head_branch") == "main"
      and (r.get("head_repository") or {}).get("full_name") == os.environ["REPO"]
      and r.get("event") in ("schedule", "workflow_dispatch")
      and r.get("conclusion") != "cancelled"
      and (r.get("created_at") or "") >= os.environ["SINCE"]]
print(len(ok))')
if [ "$n" -gt 0 ]; then
  echo "due=false" >>"$out"
  echo "$workflow ran on main since $since ($n runs): nothing to start."
  exit 0
fi
echo "due=true" >>"$out"
if [ "${DRY_RUN:-}" = 1 ]; then
  echo "No $workflow run on main since $since: would start one (DRY_RUN=1, nothing started)."
  exit 0
fi
echo "No $workflow run on main since $since: starting one."
gh workflow run "$workflow" --repo "$REPO" --ref main
echo "Started $workflow on main: no run since $since." >>"${GITHUB_STEP_SUMMARY:-/dev/null}"
