# @trellis/tiers

Holds the workspace to a tiered dependency graph, counted from the `package.json` files
rather than from a list someone maintains.

## What it does

`pnpm generate:check` runs `tiers check`. It reads every `apps/*`, `packages/*` and
`tools/*` package, collects the `@trellis/*` names each one declares and the ones its
source actually imports, and fails on four things:

| Failure                                  | What it means                                                   |
| ---------------------------------------- | --------------------------------------------------------------- |
| `imports X without declaring it`         | The real graph is wider than `package.json` says                |
| `declares X and imports nothing from it` | The declared graph is wider than the code                       |
| `depends on @trellis/app`                | Something reaches into an app, which is the top of the graph    |
| `TIERS.md no longer matches`             | `TIERS.md` is stale, so the graph changed without anyone saying |

A cycle is reported instead of a tier, because a graph with a cycle has no tiers at all.

A tier is the longest path from a package down to one with no `@trellis` dependency, so the
rule that a package depends only on a lower tier is how the number is arrived at. `apps/*`
and `packages/*` are tiered; `tools/*` are read so a cycle or a reach into an app is caught
(`decisions/0073`).

## Contributing

`TIERS.md` is generated: run `pnpm generate` after a dependency changes and commit the result.
Declare exactly the `@trellis/*` packages a workspace imports, no more and no fewer.
