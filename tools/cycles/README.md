# @trellis/cycles

Proves at gate time that no file under `apps/` or `packages/` can reach itself through
imports, and holds the phone app's directories to the shape someone chose for them.

## What it does

`pnpm cycles:check` walks the syntax tree of every `.ts` and `.tsx` file under `apps/` and
`packages/` for the module specifier of every form that names one — `import`,
`export ... from` including `export * as N from`, `import()`, `import(...)` type,
`import x = require(...)` and `require()`, resolves each local and
`@trellis/*` specifier to a file on disk, and fails the gate naming any loop it finds.

It names one loop per import that closes one, not every route around a knot, because the
import that closes a loop is the thing somebody has to move. The eleven cycles this check
was written for were seven such imports across three directories.

| Failure                                         | What it means                                                                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Import cycles:` followed by a list of files    | Those files import each other in a loop. Move what both ends share into a file that imports neither                                              |
| `... imports <specifier>`                       | The specifier names something inside the repository that the resolver could not find, so the graph behind it went unread                         |
| `Shared directories reaching into a feature:`   | A file in a leaf directory imports a feature. `LEAVES` in `src/index.ts` names them. Move it into that feature, or take the value as an argument |
| `Features importing each other both ways:`      | Two features under `apps/app/src` each import the other. Keep one direction and remove the other                                                 |
| `Named directories that hold no source file`    | `SHARED`, `COMPOSES` or `LEAVES` in `src/index.ts` names a directory that is gone. Follow the rename there                                       |
| `Directories importing a file at the ... root:` | A directory under `apps/app/src` imports a file at that root. Move the file into a shared directory, or pass the value in                        |
| `No feature directory was found`                | Nothing under `apps/app/src` is a feature, so the shape rules checked nothing. Teach `APP` in `src/index.ts` where the app went                  |
| `No file sits at the ... root`                  | The root holds no file, so the rule that nothing may import one checked nothing. Teach `APP` in `src/index.ts` where the app went                |

The second failure matters as much as the first. An import this check cannot follow is an
edge it cannot see, and a check that cannot see an edge reports a clean graph. So it fails
rather than passing quietly, and teaching it a new kind of specifier is a change to
`src/index.ts`.

## The shape it holds

Every directory under `apps/app/src` is a feature unless `SHARED` or `COMPOSES` in
`src/index.ts` names it. A directory added tomorrow is a feature, and gets the rule without
anyone remembering to add it.

A leaf is what the features read, so it reads none of them back. Eight of the ten shared
directories are leaves; `account/` and `store/` are not, and `decisions/0011` says why. The files at
`src/` root compose the directories and none of them reads one back, which is what makes the
root the shell rather than a directory nobody named; `screens/` composes too, and nothing here
stops it reaching into all of them. `apps/app/README.md` names the shared directories, and the
ones that are not leaves carry no rule here; `decisions/0008`, `decisions/0010` and
`decisions/0011` say why.

Two features may import each other one way round. Both ways means neither can be read on
its own, and that is the failure. Which direction survives is a judgement, so the check
names the crossings and leaves the choice.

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
it reads as proof. So the gate gets a step that counts every edge instead: about two
seconds, against a lint run of around 45. It prints the file count it walked on every run.
