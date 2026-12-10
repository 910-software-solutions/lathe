# For agents working on Lathe

Read `CONTRIBUTING.md` first: work items, sign-off, spec commands and the checks are all there. This adds what
an agent on the shared gateway needs.

- **Ask before a breaking change.** A new record kind, a schema version bump, a removed concept or any other `!`
  change needs a short design note the Owner approves before you build it. Small fixes and additive features
  within the model don't.
- **Install with dev dependencies.** The gateway sets `NODE_ENV=production`, so `npm ci` skips devDependencies.
  Run installs and checks with `NODE_ENV=development`.
- **This repo is a fork.** Pass `--repo 910-software-solutions/lathe` to every `gh` command, or it acts on the
  upstream repository.
- **No browser suites on the gateway.** `scripts/ci.sh --browser` runs only in the e2e workflow.
