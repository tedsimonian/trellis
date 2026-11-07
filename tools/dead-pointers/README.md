# @trellis/dead-pointers

Fails when a tracked file names a document, source file or decision record the repository does
not hold.

## What it does

`pnpm pointers:check` reads every tracked text file for a `decisions/NNNN` number, a `.md`
path and a source path with a known extension, and checks each against `git ls-files`. It also
fails when two decision records share a number. `decisions/0009` says which shapes it reads and
which it refuses. It reads no source path in `decisions/` or in a migration numbered up to
`NEWEST_APPLIED_MIGRATION`, and fails any in a later one: `decisions/0082`.

## Contributing

Change what counts as a pointer in `src/cli.ts`. Move `NEWEST_APPLIED_MIGRATION` in
`packages/config/src/migration-history.ts` only when a migration reaches the hosted project. A new extension needs a tracked file that
carries it before the check reads it.
