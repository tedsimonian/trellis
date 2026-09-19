# @trellis/tiers

Holds the workspace to a four-tier dependency graph, counted from the `package.json` files
rather than from a list someone maintains.

## What it does

`pnpm generate:check` runs `tiers check`. It reads every `apps/*`, `packages/*` and
`tools/*` package, collects the `@trellis/*` names each one declares and the ones its
source actually imports, and fails on four things:

| Failure                                  | What it means                                                        |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `imports X without declaring it`         | The real graph is wider than `package.json` says                     |
| `declares X and imports nothing from it` | The declared graph is wider than the code                            |
| `depends on @trellis/app`                | Something reaches into an app, which is the top of the graph         |
| `A package moved tier`                   | `TIERS.md` is stale, so a package changed tier without anyone saying |

A cycle is reported instead of a tier, because a graph with a cycle has no tiers at all.

## Why the tiers are counted, not declared

A tier is the longest path from a package down to a package with no `@trellis` dependency.
Counted that way, "a package may only depend on a tier below its own" is not a rule that
can be broken: it is how the number is arrived at. What can be broken is the shape itself,
so the counted tiers are written to `TIERS.md` and the check fails when the file and the
dependencies disagree. Adding a dependency that lifts a package out of its tier changes
that file, and the change is accepted or rejected in review. A list typed in by hand would
have stated the same intent and gone stale against the first package that moved.

`apps/*` and `packages/*` are the tiered graph, and `TIERS.md` holds only those. `tools/*`
run at build time, nothing ships them, and no tiered package depends on one — they are
read so that a cycle or a reach into an app is caught wherever it is written.

## Why a declared dependency nothing imports is a failure

The tier is counted from what a package declares, so a declaration with no import behind
it counts a tier the code has not earned, and a package can sit a tier too high for as
long as nobody looks. It is also the edge a bundler still has to consider. Declaring the
imports and nothing else is what keeps the counted graph and the real one the same graph.
