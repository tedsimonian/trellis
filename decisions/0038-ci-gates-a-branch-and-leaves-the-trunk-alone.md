# 0038 — CI gates a branch and leaves the trunk alone

`.github/workflows/ci.yml` runs on a pull request and on a manual dispatch. The `push` trigger on
`main` is gone.

## Why

Actions minutes are metered and this repository is the whole bill. Over one billing cycle: 383 runs,
about 2,730 minutes, of which 156 runs and about 1,020 minutes were pushes to `main`. Every one of
them re-checked a tree a pull request had already passed, minutes before.

A squash of a green branch is a new commit, not new work. Nothing in the gate reads history, a
commit message or a branch name, so the verdict on the branch is the verdict on the squash.

## What this rules out

The trunk is no longer checked. Two branches that each pass alone and clash once both are merged —
a rename in one and a new caller in the other — go unreported until the next pull request opens.
Nothing red appears at the moment of the merge.

What stands in for it: the gate is run locally on `main` after a merge, which is what `AGENTS.md`
already asks of every session before a push. A manual dispatch runs the same job against the trunk
when one is wanted.

## The base commit

A pull request checks out a merge commit whose first parent is the base. The audit needs the merge
base of the two, so a pull request checks out at depth 2 and takes the base from the first parent. A manual dispatch has no base and takes the history.
Before this, every run cloned the whole history for that one step.

`decisions/0004` says what the audit holds and `decisions/0007` says why it reads a rename-detected
diff rather than calling `fallow audit` straight. Neither changes here.
