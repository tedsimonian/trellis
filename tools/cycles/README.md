# @trellis/cycles

Proves at gate time that no file under `apps/` or `packages/` can reach itself through
imports.

## What it does

`pnpm cycles:check` walks the syntax tree of every `.ts` and `.tsx` file under `apps/` and
`packages/` for the module specifier of every form that names one — `import`,
`export ... from` including `export * as N from`, `import()`, `import(...)` type,
`import x = require(...)` and `require()`, resolves each local and
`@trellis/*` specifier to a file on disk, and fails the gate naming any loop it finds.

It names one loop per import that closes one, not every route around a knot, because the
import that closes a loop is the thing somebody has to move. The eleven cycles this check
was written for were seven such imports across three directories.

| Failure                                      | What it means                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `Import cycles:` followed by a list of files | Those files import each other in a loop. Move what both ends share into a file that imports neither                      |
| `... imports <specifier>`                    | The specifier names something inside the repository that the resolver could not find, so the graph behind it went unread |

The second failure matters as much as the first. An import this check cannot follow is an
edge it cannot see, and a check that cannot see an edge reports a clean graph. So it fails
rather than passing quietly, and teaching it a new kind of specifier is a change to
`src/index.ts`.

## Why a type-only import counts

A type-only import compiles away, so a loop made of them breaks nothing today. It breaks
the day someone writes `import { type Foo }` inline instead, or drops the `type` keyword,
or a bundler stops eliding. Nothing in the gate would notice, because the thing keeping
those eleven loops harmless was `@typescript-eslint/consistent-type-imports` with
`fixStyle: 'separate-type-imports'` — a **style** setting doing safety work by accident.

This check does not look at import kind at all. Every edge counts.

## Why it is not an ESLint rule

`eslint-plugin-import-x` is already a dependency and ships `import-x/no-cycle`. It cannot
do this job, and no option changes that. The rule returns early on any import declaration
whose specifiers are all type-only, and filters `isOnlyImportingTypes` edges out of the
traversal as well. Pointed at the eleven cycles that prompted this tool, at
`maxDepth: '∞'`, it reported zero.

It also needs a module resolver the repository does not have: the workspace resolves
`@trellis/*` through each package's `exports` map and `apps/app` imports without
extensions, which means adding `eslint-import-resolver-typescript` to make the rule see
anything at all.

A rule that reports zero on every cycle in the repository is worse than no rule, because
it reads as proof. So the gate gets a step that counts every edge instead: about 1.5
seconds over 517 files, against a lint run of around 45.
