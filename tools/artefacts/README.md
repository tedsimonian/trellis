# @trellis/artefacts

The machinery under most of the generated files in the repository. It formats an
artefact, writes it, and names the files on disk that no longer agree with what the
generator produced. `tools/codegen`, `tools/season-seed`, `tools/db-types` and `tools/tiers` read it.

## What it does

The entry point is `tools/artefacts/src/index.ts`. There is no command of its own.

| Export                                              | What it does                                                                                                                                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `formatArtefact(artefact)`                          | Runs `contents` through prettier under the config resolved for that path and gives back a new artefact. Skipped when `verbatim` is true, or when prettier infers no parser for the path |
| `writeArtefact(artefact)`                           | Makes the parent directory and writes `contents` to `<repo root>/<path>` as UTF-8                                                                                                       |
| `driftedArtefacts(artefacts)`                       | Returns the paths whose file does not match `contents`. A file that cannot be read counts as drifted                                                                                    |
| `runArtefactCommand(argv, command, produce)`        | The whole write-or-check command. Returns the exit code                                                                                                                                 |
| `generatedBanner(commentPrefix, regenerateCommand)` | The `@generated` line that opens a generated TypeScript file or catch-up migration                                                                                                      |

A `GeneratedArtefact` is a `path` relative to the repository root, its `contents`,
and an optional `verbatim` that skips formatting. An `ArtefactCommand` is the wording:
`writeWord`, `usage`, `agrees`, `stale` and `regenerate`. An `ArtefactRun` is the
`artefacts`, an optional `summary`, and an optional `explain` that adds failure lines.

`runArtefactCommand` reads the verb from `argv[2]`, defaulting to `writeWord`.
Anything but that word or `check` prints `usage` and returns 2. Otherwise it calls
`produce`, formats every artefact, and then either writes them all and returns 0,
or compares and returns 1 after naming each stale path.

Both paths format before touching the disk, so the check compares a file prettier already wrote with
a fresh artefact formatted the same way, and never reports drift on whitespace `pnpm format` rewrites.

## Contributing

The comparison and the formatting live in `tools/artefacts/src/artefact.ts`, the
command shape in `tools/artefacts/src/command.ts`. A change to either moves every
generated file, so run `pnpm generate` and commit the result. `generate:check` is a
gate step, but it checks the climate cells by their own hash first and then runs
`tools/codegen`, `tools/season-seed` and `tools/tiers` through this command. A new generator hands `runArtefactCommand` an
`ArtefactCommand` and a `produce`, as `tools/codegen/src/run.ts` does.
