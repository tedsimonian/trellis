# 0081 — CI runs only when started by hand

This changes `decisions/0038`. It said CI runs on a pull request and on a manual dispatch. It runs
only on a manual dispatch.

## What was chosen

`.github/workflows/ci.yml` starts only on `workflow_dispatch`. It is run once a set of features is
built, approved and tested locally and is ready to move to `main`. It never starts on a push or a
pull request.

## Why

The free Actions minutes run out and block the account. Every automatic run spends them.

## What it rules out

- **A check that runs by itself.** Nothing red appears on a pull request or at a merge. The gate is
  run locally before a push and on `main` after a merge, as `AGENTS.md` asks.
- **A step added only to the gate script.** CI lists the same checks again as its own steps, so a
  step missing from `ci.yml` never runs.
