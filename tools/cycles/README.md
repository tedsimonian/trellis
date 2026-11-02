# @trellis/cycles

Proves at gate time that no file under `apps/` or `packages/` can reach itself through
imports, and holds the phone app's directories to the shape someone chose for them.

## What it does

`pnpm cycles:check` walks the syntax tree of every `.ts` and `.tsx` file under `apps/` and
`packages/` for the module specifier of every form that names one, resolves each local and
`@trellis/*` specifier to a file on disk, and fails the gate naming any loop it finds. It
names one loop per import that closes one, because that import is the thing somebody has to
move. Every edge counts, type-only included (`decisions/0073`).

| Failure                                         | What it means                                                                                                                                      |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Import cycles:` followed by a list of files    | Those files import each other in a loop. Move what both ends share into a file that imports neither                                                |
| `... imports <specifier>`                       | The specifier names something inside the repository that the resolver could not find, so the graph behind it went unread                           |
| `Shared directories reaching into a feature:`   | A file in a shared directory imports a feature. `SHARED` in `src/index.ts` names them. Move it into that feature, or take the value as an argument |
| `Directories importing each other both ways:`   | Two directories under `apps/app/src` each import the other. Keep one direction and remove the other                                                |
| `Named directories that hold no source file`    | `SHARED` or `COMPOSES` in `src/index.ts` names a directory that is gone. Follow the rename there                                                   |
| `Directories importing a file at the ... root:` | A directory under `apps/app/src` imports a file at that root. Move the file into a shared directory, or pass the value in                          |
| `No feature directory was found`                | Nothing under `apps/app/src` is a feature, so the shape rules checked nothing. Teach `APP` in `src/index.ts` where the app went                    |
| `No file sits at the ... root`                  | The root holds no file, so the rule that nothing may import one checked nothing. Teach `APP` in `src/index.ts` where the app went                  |

Every directory under `apps/app/src` is a feature unless `SHARED` or `COMPOSES` names it. A
shared directory reads no feature, and the files at the `src/` root compose the directories
and are read by none (`decisions/0008` to `decisions/0013`).

## Contributing

An import the check cannot follow is an edge it cannot see, so it fails rather than
passing quietly. Teaching it a new kind of specifier is a change to `src/index.ts`, as is
moving a directory between `SHARED`, `COMPOSES` and the features.
