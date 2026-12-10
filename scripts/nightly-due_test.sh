#!/bin/bash
# scripts/nightly-due.sh starts a nightly (or browser) run when none ran on main in the last 20 hours. A wrong "ran"
# leaves main with no full test run that day; a wrong "due" spends a full run. Each case is one of those, or the API
# failing. The GitHub API is a stub gh. The "Nightly fallback test" step of scripts/ci.sh runs it.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin"
cat >"$tmp/bin/gh" <<'EOF'
#!/bin/bash
# gh api URL answers from $STUB/runs (an HTTP error without it); gh workflow
# run records itself in $STUB/started.
echo "$*" >>"$STUB/calls"
case "$1 ${2:-}" in
  "api "*) [ -f "$STUB/runs" ] || exit 1; printf '{"workflow_runs": %s}' "$(cat "$STUB/runs")" ;;
  "workflow run") echo "$*" >"$STUB/started" ;;
  *) exit 2 ;;
esac
EOF
chmod +x "$tmp/bin/gh"

fails=0
now=$(date -u -d 2026-12-05T22:00:00Z +%s)
run() { # run EVENT CREATED [CONCLUSION] [BRANCH] [REPO]: one workflow run
  printf '{"event":"%s","created_at":"%s","conclusion":%s,"head_branch":"%s","head_repository":{"full_name":"%s"}}' \
    "$1" "$2" "${3:-null}" "${4:-main}" "${5:-owner/repo}"
}
# case_ NAME WANT RUNS|- [WORKFLOW] [DRY_RUN]: WANT is true (due, starts a run), false or fail;
# RUNS is the JSON array, - for an API failure. With DRY_RUN=1 a due run is reported and nothing is started.
case_() {
  local name=$1 want=$2 runs=$3 wf=${4:-} dry=${5:-} got rc=0
  export STUB=$tmp/stub
  rm -rf "$STUB" && mkdir -p "$STUB"
  [ "$runs" = - ] || printf '%s' "$runs" >"$STUB/runs"
  : >"$STUB/out"
  PATH="$tmp/bin:$PATH" GITHUB_OUTPUT="$STUB/out" GITHUB_STEP_SUMMARY=/dev/null NOW=$now \
    REPO=owner/repo WORKFLOW=${wf:-nightly.yml} DRY_RUN=$dry "$here/nightly-due.sh" >"$STUB/log" 2>&1 || rc=$?
  if [ $rc -ne 0 ]; then got=fail; else got=$(sed -n 's/^due=//p' "$STUB/out"); fi
  if [ "$got" != "$want" ]; then
    echo "FAIL $name: want $want, got $got"; fails=$((fails + 1)); return
  fi
  if [ "$dry" = 1 ]; then
    if [ -f "$STUB/started" ]; then
      echo "FAIL $name: a dry run started a run"; fails=$((fails + 1))
    elif ! grep -q 'would start one (DRY_RUN=1, nothing started)' "$STUB/log"; then
      echo "FAIL $name: a dry run didn't say it starts nothing: $(cat "$STUB/log")"; fails=$((fails + 1))
    fi
    return
  fi
  if [ "$want" = true ] && ! grep -q -- '--ref main' "$STUB/started" 2>/dev/null; then
    echo "FAIL $name: due but no run started on main"; fails=$((fails + 1)); return
  fi
  if [ "$want" != true ] && [ -f "$STUB/started" ]; then
    echo "FAIL $name: started a run"; fails=$((fails + 1)); return
  fi
  [ "$want" = fail ] && [ ! -f "$STUB/calls" ] && return
  if [ "$want" = true ] && ! grep -q -- "workflow run ${wf:-nightly.yml} " "$STUB/started" 2>/dev/null; then
    echo "FAIL $name: started the wrong workflow: $(cat "$STUB/started" 2>/dev/null)"; fails=$((fails + 1)); return
  fi
  if ! grep -q "workflows/${wf:-nightly.yml}/runs?branch=main&created=>=2026-12-05T02:00:00Z" "$STUB/calls"; then
    echo "FAIL $name: asked for the wrong window: $(head -1 "$STUB/calls")"; fails=$((fails + 1))
  fi
}

case_ "no run at all" true '[]'
case_ "a scheduled run 3 hours ago, finished red" false "[$(run schedule 2026-12-05T19:00:00Z '"failure"')]"
case_ "a scheduled run still queued" false "[$(run schedule 2026-12-05T21:00:00Z)]"
case_ "a run by hand on main counts" false "[$(run workflow_dispatch 2026-12-05T10:00:00Z '"success"')]"
case_ "a cancelled run doesn't count" true "[$(run schedule 2026-12-05T21:00:00Z '"cancelled"')]"
case_ "a run on another branch doesn't count" true "[$(run workflow_dispatch 2026-12-05T21:00:00Z '"success"' wi/x)]"
case_ "a push run doesn't count" true "[$(run push 2026-12-05T21:00:00Z '"success"')]"
case_ "dry run starts nothing" true '[]' nightly.yml 1
case_ "a fork's run doesn't count" true "[$(run schedule 2026-12-05T21:00:00Z '"success"' main someone/repo)]"
case_ "a run older than 20 hours doesn't count" true "[$(run schedule 2026-12-05T01:59:59Z '"success"')]"
case_ "the API fails: nothing started" fail -
case_ "the browser run, none at all" true '[]' e2e.yml
case_ "the browser run ran 5 hours ago" false "[$(run schedule 2026-12-05T17:00:00Z '"failure"')]" e2e.yml
case_ "any other workflow is refused" fail '[]' release-please.yml

[ $fails -eq 0 ] || exit 1
echo "nightly-due: ok"
