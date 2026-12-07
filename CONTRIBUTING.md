# Contributing to Lathe

Thank you for helping. This page says how a change gets from your branch onto `main`. By contributing, you agree that your contributions are licensed under the [Apache License 2.0](LICENSE), the project's license, and you certify the Developer Certificate of Origin for each commit.

## Before you start

- **Open an issue first** for anything larger than a small fix, so the change can be agreed before you build it.
- **Read the spec.** Lathe describes itself in its own format: its specification is the data in [data/](data/), and [lathe/REFERENCE.md](lathe/REFERENCE.md) explains every kind of record. A change to behavior usually changes the records that describe it in the same branch.
- **Set up your clone** with Node 26 (see [.nvmrc](.nvmrc)), then once per clone:

  ```sh
  npm ci --prefix lathe && npm ci --prefix app && npm ci --prefix desktop && npm ci --prefix examples/tool-library
  git config core.hooksPath .githooks
  git config merge.lathe-data.name "Lathe data files"
  git config merge.lathe-data.driver "node lathe/bin/lathe.ts merge-data %O %A %B %P"
  ```

  The hook checks a squash commit's title on `main`; the merge driver merges the data files row by row (see the [package README](lathe/README.md#the-merge-driver)).

## One work item, one branch

Each change is one **work item**, tracked from the ask to its release. It is made on its own branch, named `wi/` and the work item's full ID (a lowercase UUID, and nothing after it):

```sh
git switch -c wi/01a23f60-1111-7aaa-8bbb-0123456789ab main
```

If you contribute from outside the project, a maintainer opens the work item for your change and gives you its ID.

Keep a branch to one change: a fix and an unrelated cleanup are two work items. Changes reach `main` through the merge queue, not by pull requests: it combines the branches that are ready into a batch on its own branch (`conveyor-build/batch-<n>`, then `conveyor/batch-<n>`), checks the batch, and squash-merges each work item onto `main`. A work item counts as checked when it is recorded as checked locally on its exact head; a batch of one already current with `main` lands on that record, and any other batch lands only when [batch-test](.github/workflows/batch-test.yml) passes on it. The one exception, until the merge queue handles releases, is release-please's release pull request (see the README).

## Name the work item and sign off every commit

Every commit on the branch ends with a `Work-Item:` trailer naming its work item (until the merge queue writes that trailer on `main`, the full ID in the commit's subject also counts), and a `Signed-off-by:` line with your name and email, matching the commit's author. The sign-off certifies the [Developer Certificate of Origin](https://developercertificate.org): that you wrote the change, or otherwise have the right to submit it under the project's license. Git adds both for you:

```sh
git commit -s --trailer "Work-Item: 01a23f60-1111-7aaa-8bbb-0123456789ab" -m "Explain what changed"
```

To sign off commits you already made on your branch, run `git rebase --signoff main`. The Commits step of `scripts/ci.sh` checks the branch's name and every commit it adds, which must name the branch's own work item, with [lathe/scripts/check-commits.ts](lathe/scripts/check-commits.ts).

## Change the spec only through its commands

Spec records live in `data/*.jsonl`, one file per table. Never edit those files by hand: change them with the `lathe` CLI (`npm --prefix lathe run lathe -- <aggregate> <command> --root .. ...`; `lathe help` lists them), the Claude Code plugin's MCP tools, or the web app. Each command checks its aggregate's rules and refuses a write that breaks the model. Then run `npm --prefix lathe run check`: it must report 0 errors.

Specs name roles (Owner, Reader, Agent), never people. Nothing in the repository may name a product Lathe was tried on, a person, or one machine's own folders; a test (`lathe/test/public-tree.test.ts`) refuses them.

## Run the checks

[scripts/ci.sh](scripts/ci.sh) runs the local checks: the branch's commits, the squash title, types, knip, every package's unit tests and `lathe check`. It exits non-zero if any step failed and writes a summary to `ci-result.md`; `--only "<step>"` runs one step, and a name that matches no step fails.

```sh
scripts/ci.sh --title "fix(graph): a node keeps its place when its title changes"
```

[sdlc.yaml](sdlc.yaml) lists these checks for the work item lifecycle. In its first version, the lifecycle trusts local runs: before a work item goes to review, and again before it merges, run every local check on the branch and record the result on the work item as **checked locally**. Where DuckDB runs natively, checked locally means `scripts/ci.sh` passes. On a host whose CPU lacks AVX2, where DuckDB 2 does not run, it means a quick local run of the checks touched by the change passes (types, knip, `lathe check`, and the unit tests related to the changed files, on a copy of the branch with DuckDB 1.4.5), with the full suite nightly. Nothing is signed, and CI runs no tests or checks on pull requests or pushes to `main`: the only workflow that runs on a push to `main` is release-please.

The backstop is the [nightly workflow](.github/workflows/nightly.yml): every night, and by hand, it runs every local check (`scripts/ci.sh`) on `main` and fails when any of them is red. The browser suites (`scripts/ci.sh --browser`: stability, accessibility and phone layout) run on their own nightly schedule and by hand ([e2e workflow](.github/workflows/e2e.yml)), and on each new release, which release-please starts on the release's tag; they never gate anything. GitHub's schedule can run hours late or not at all, so the [nightly fallback](.github/workflows/nightly-fallback.yml) checks twice a day and starts either run on `main` when it has not run there in the last 20 hours (`scripts/nightly-due.sh`). If your change touches the web app, add or update the scenarios they need.

A change to a safety-valve path in [tooling/valve-paths.txt](tooling/valve-paths.txt) (`sdlc.yaml`, the workflows, actions and sdlc files under `.github/`, the git hooks, `scripts/ci.sh`, the nightly fallback's `scripts/nightly-due.sh`, what the checks install and run, the commit checks and that list itself) needs the reviewer's pass even if review is ever relaxed. Lathe reviews every change today, so the list records what must stay reviewed; the merge queue holds a work item that touches one of them until the reviewer's verdict on its exact head ([.github/queue.yml](.github/queue.yml) copies the list).

## The squash commit's title

Each work item lands on `main` as **one squash commit**, titled with the work item's title, so the work item's title must carry a [Conventional Commits](https://www.conventionalcommits.org) type; the squash commit's trailers name the work item:

```
type(scope)!: summary
```

- **type:** `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `revert`, or `spec` for a change to the spec's records alone (`data/*.jsonl`).
- **scope** (optional): the domain or area in lowercase, such as `journeys`, `graph` or `server`.
- **`!`** marks a breaking change.

Commit titles on your branch can be free-form. The title check among the local checks reads the work item's title (or `scripts/ci.sh --title "<title>"`), and the commit-msg hook checks it on `main`. Release notes are grouped by these types.

## Style

- Plain, direct English with American spelling (modeling, color, center), in code, specs and docs.
- When you rename or reshape something, change every call site, record and test to the new form in the same change, and remove the old one. Lathe keeps no aliases, redirects or compatibility shims.
- When you remove something, remove what only served it too: code, styles, tests, records and docs.

## Reporting a security problem

Please do not open a public issue. See [SECURITY.md](SECURITY.md).

## Code of conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
