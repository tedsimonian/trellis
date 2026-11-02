# @trellis/decisions

Builds `decisions/README.md`, the index of the decision records, from the records.

## What it does

`pnpm generate` writes `decisions/README.md`. `pnpm generate:check` runs `decisions check`
and fails when the file no longer matches the records.

The index has one row per record: its number, its title, and the records that changed it.
A record changes another when the paragraph under its title has a sentence with "amends",
"reverses" or "changes" and names `decisions/NNNN`. The records are never edited to say
they were changed, because a record is a snapshot of what was true when it was written.

The check also fails when such a sentence names a number no record holds.

## Contributing

`tools/decisions/src/records.ts` reads a record and builds the index. `run.ts` finds the
records and runs the write-or-check command from `@trellis/artefacts`. A record that
changes an earlier one opens with that sentence, then `pnpm generate`.
