#!/usr/bin/env bash
# The checks, one definition of each: run them here, in a cloud session, or on any CI runner. sdlc.yaml names them.
#   scripts/ci.sh            the local checks an agent runs before review or merge and records on the work item:
#                            the branch's commits, types, knip, every package's unit tests, lathe check and the
#                            nightly fallback test (scripts/nightly-due_test.sh). The nightly run
#                            (.github/workflows/nightly.yml) runs them all on main as the backstop.
#   scripts/ci.sh --title "feat(server): ..."  also checks the planned squash commit's title carries a type (without
#                            --title, the work item's title in SDLC_TITLE, when the checker passes one; with neither,
#                            on a merge batch's branch, every squash commit's title).
#   scripts/ci.sh --browser  the browser batch: the stability, accessibility and phone suites, run nightly, on each
#                            release and by hand (.github/workflows/e2e.yml), never as a gate.
#   scripts/ci.sh --only "<step>"  runs only the named step (repeatable), with no install: one check of sdlc.yaml,
#                            whose setup runs --only "Node 26" --only Install first. A name that matches no step
#                            fails the run (exit 2), so a check can never pass without running.
# It installs what it needs, records each step's real exit code (never through a pipe) and writes a summary
# to $CI_RESULT (default: ci-result.md in the repo root). It exits non-zero if any step failed. The
# performance suites (timing budgets need a quiet machine) and the desktop smoke test (macOS only) run locally.
set -u
cd "$(dirname "$0")/.."
result="${CI_RESULT:-ci-result.md}"
logs="${CI_LOGS:-ci-logs}"
# How much of a failed step's log is printed (its last lines).
FAIL_LINES="${CI_FAIL_LINES:-500}"
[[ $FAIL_LINES =~ ^[0-9]+$ ]] || FAIL_LINES=500
mkdir -p "$logs"
export ELECTRON_SKIP_BINARY_DOWNLOAD=1

# Each failed browser test's heading, its first Error: line and what follows it up to the code frame: the locator and
# the expected and received lines, a diff's lines included. Bounded per test and overall, so the job log stays readable.
first_errors() {
  awk '
    function flush_line(text) { if (printed < 12) { print "    " substr(text, 1, 300); printed++ } }
    { gsub(/\033\[[0-9;]*m/, "") }
    /^  [0-9]+\) / && index($0, " › ") {
      if (++tests > 40) { print "  (only the first 40 failed tests are shown)"; exit }
      cut = index($0, " ──"); print (cut ? substr($0, 1, cut - 1) : $0)
      state = "before"; printed = 0; next
    }
    state == "before" && /^    Test timeout of / { sub(/^    /, ""); flush_line($0); next }
    state == "before" && /^    Error: / { sub(/^    /, ""); flush_line($0); state = "in"; next }
    state == "in" && (/^ +>? *[0-9]+ \|/ || /^    Call [Ll]og/ || /^    Error Context/ || /^ +at /) { state = "done"; next }
    state == "in" && /^    (Locator: |Expected|Received|Timeout: |Error: |[-+] )/ { sub(/^    /, ""); flush_line($0) }
    state == "in" && /^ +[0-9]+\) </ { sub(/^ +/, ""); flush_line("  " $0) }
  ' "$1"
}

failed=0
rows=()
only=()
ran=()
# Did --only name this step? False on a full run, where nothing was named.
selected() { [ ${#only[@]} -gt 0 ] && printf '%s\n' "${only[@]}" | grep -qxF "$1"; }
step() {
  local name="$1"; shift
  if [ ${#only[@]} -gt 0 ] && ! selected "$name"; then return 0; fi
  ran+=("$name")
  local log="$logs/$(echo "$name" | tr ' A-Z' '-a-z').log"
  local start=$SECONDS
  bash -c "$*" > "$log" 2>&1
  local code=$?
  rows+=("| $name | $code | $((SECONDS - start))s |")
  if [ $code -ne 0 ]; then
    failed=1
    # The step's own output is the failure's record (a runner, a CI log): enough of it that a test's whole diff is
    # there, bounded so a runaway log can't flood the caller.
    local lines; lines=$(wc -l < "$log")
    if [ "$lines" -le "$FAIL_LINES" ]; then
      echo "FAIL $name (exit $code), $log:"
    else
      echo "FAIL $name (exit $code), last $FAIL_LINES of $lines lines of $log:"
    fi
    tail -n "$FAIL_LINES" "$log"
    # A browser suite prints its measures after its summary, so the tests that failed are listed here on their own.
    grep -E '^[[:space:]]+([0-9]+ (failed|flaky)$|\[[^]]+\] › )' "$log" | sort -u | head -80
    first_errors "$log"
  else
    echo "ok   $name"
  fi
}

mode=gate
title=""
while [ $# -gt 0 ]; do
  case "$1" in
    --browser) mode=--browser; shift ;;
    --title) title="${2:?--title needs the title}"; shift 2 ;;
    --only) only+=("${2:?--only needs a step name}"); shift 2 ;;
    *) echo "Unknown option $1: scripts/ci.sh [--browser] [--title \"type(scope): summary\"] [--only \"<step>\"]..."; exit 2 ;;
  esac
done

step "Node 26" 'node --version | grep -q "^v26\."'
step "Install" 'npm ci --prefix lathe && npm ci --prefix app && npm ci --prefix desktop && npm ci --prefix examples/tool-library'
if [ "$mode" = "--browser" ]; then
step "Install Chromium" 'cd app && npx playwright install --with-deps chromium'
step "Stability suite" 'npm --prefix app run test:stability'
step "Accessibility suite" 'npm --prefix app run test:a11y'
step "Phone suite" 'npm --prefix app run test:mobile'

else
# The branch the Commits and Squash title steps check, and main's commit to check it against. The checker hands them in
# SDLC_BRANCH and SDLC_BASE, since it checks out the tree detached; only when it does not (a run by hand) are they read
# from git: the branch checked out, and origin/main or main. A merge batch's branch is conveyor-build/batch-<n> or
# conveyor/batch-<n>: Conveyor's squash commits, one per work item, on main's commit.
if [ -n "${SDLC_BRANCH:-}" ]; then
  branch="$SDLC_BRANCH" base="${SDLC_BASE:-}"
else
  branch=$(git symbolic-ref --quiet --short HEAD || true)
  base=origin/main
  git rev-parse --quiet --verify "$base^{commit}" > /dev/null || base=main
fi
export BRANCH="$branch" BASE="$base"
case "$branch" in conveyor-build/batch-*|conveyor/batch-*) batch=1 ;; *) batch=0 ;; esac
# The title the change lands on main with: --title, else the work item's title the checker passes in SDLC_TITLE. A
# batch has no one title (Conveyor's batch Job and batch-test pass none): there, each commit in BASE...HEAD is a work
# item's squash commit, and every one's subject must carry a type.
export SQUASH_TITLE="${title:-${SDLC_TITLE:-}}"
if [ -n "$SQUASH_TITLE" ]; then
  step "Squash title" 'node lathe/scripts/check-commits.ts --title "$SQUASH_TITLE"'
elif [ "$batch" = 1 ] && [ -n "$base" ]; then
  step "Squash title" 'node lathe/scripts/check-commits.ts --titles "$BASE...HEAD"'
elif [ "$batch" = 1 ]; then
  step "Squash title" 'echo "SDLC_BRANCH is set without SDLC_BASE, main'"'"'s commit to check the batch'"'"'s titles against."; exit 1'
elif selected "Squash title"; then
  step "Squash title" 'echo "No title to check: pass --title \"type(scope): summary\" or set SDLC_TITLE."; exit 1'
else
  echo "note Squash title not checked: pass --title \"type(scope): summary\" (or set SDLC_TITLE) to check the title the change lands on main with."
fi
# Commits (check-commits.ts): every commit the branch adds to main names its work item and is signed off. A work item's
# branch is wi/<work item id>, whose commits name that id and are signed off by their author. A batch's commits may name
# several work items; Conveyor's app authors its squash commits and carries the branch's sign-offs into them, so each
# needs a sign-off, not its author's (--batch). With no branch to tell, the step fails. Only the nightly full run on
# main skips it; asked for by --only, it never skips.
if [ -z "$branch" ]; then
  step "Commits" 'echo "Cannot tell which branch to check: HEAD is detached and SDLC_BRANCH is not set."; exit 1'
elif [ -z "$base" ]; then
  step "Commits" 'echo "SDLC_BRANCH is set without SDLC_BASE, main'"'"'s commit to check the branch against."; exit 1'
elif [ "$branch" = main ]; then
  if selected "Commits"; then step "Commits" 'echo "On main there is no work item'"'"'s branch to check: check out wi/<id>, or set SDLC_BRANCH and SDLC_BASE."; exit 1'
  else echo "note Commits not checked: on main, not on a work item'"'"'s or a batch'"'"'s branch."; fi
elif [ "$batch" = 1 ]; then
  step "Commits" 'node lathe/scripts/check-commits.ts --range "$BASE...HEAD" --batch'
else
  step "Commits" 'node lathe/scripts/check-commits.ts --branch "$BRANCH" && node lathe/scripts/check-commits.ts --range "$BASE...HEAD" --work-item "${BRANCH#wi/}"'
fi
step "Lathe types" 'npm --prefix lathe run typecheck'
step "App types" 'cd app && npx tsc --noEmit'
step "Desktop types" 'npm --prefix desktop run typecheck'
step "Tool Library types" 'npm --prefix examples/tool-library run typecheck'
step "Knip" 'npm --prefix lathe run knip && npm --prefix app run knip && npm --prefix desktop run knip'
step "Lathe tests" 'npm --prefix lathe test'
step "App tests" 'npm --prefix app test'
step "Desktop tests" 'npm --prefix desktop test'
step "Tool Library tests" 'npm --prefix examples/tool-library test'
step "lathe check" 'npm --prefix lathe run check'
step "Nightly fallback test" 'bash scripts/nightly-due_test.sh'
fi
# A name --only gave that matched no step ran nothing: refuse it, so a typo or a renamed step never passes unchecked.
unknown=()
for name in "${only[@]}"; do printf '%s\n' "${ran[@]}" | grep -qxF "$name" || unknown+=("$name"); done
if [ ${#unknown[@]} -gt 0 ]; then
  echo "FAIL --only named no step of this mode: $(printf '"%s" ' "${unknown[@]}")"
  rows+=("| --only $(printf '"%s" ' "${unknown[@]}")| unknown step | 0s |")
  failed=2
fi
{
  echo "# $([ "$mode" = "--browser" ] && echo "Browser batch" || echo "Local checks") of $(git rev-parse HEAD)"
  echo
  echo "Branch: $(git rev-parse --abbrev-ref HEAD). Result: $([ $failed -eq 0 ] && echo PASSED || echo FAILED)."
  echo
  echo "| Step | Exit | Time |"
  echo "| --- | --- | --- |"
  printf '%s\n' "${rows[@]}"
} > "$result"
cat "$result"
exit $failed
