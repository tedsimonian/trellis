# @trellis/codegen

Holds the database to what the source declares. Dozens of fields on the crop
record are enumerations, and `data/enums/` is the only place any of them is
declared; the approaching window is a number in `packages/domain`, and a
migration repeats it.

## What it does

Reads every `data/enums/*.yaml` and writes four artefacts, none of which may be
edited by hand.

| Artefact                                            | What it buys                                                                     |
| --------------------------------------------------- | -------------------------------------------------------------------------------- |
| `packages/domain/src/generated/enums.ts`            | A TypeScript union, so an exhaustive switch fails the build when a value appears |
| `supabase/migrations/0001_enums.sql`                | A Postgres type, so a bad value cannot reach a column. Rewritten in place        |
| `packages/domain/src/generated/enum-json-schema.ts` | JSON Schema `$defs`, so a structured model output can be held to the same values |
| `tools/codegen/src/generated/shipped-enums.ts`      | What the migrations have already put in front of a deployed database             |

When a vocabulary with a Postgres type is added or grows it writes a fifth,
`supabase/migrations/NNNN_enum_catchup.sql`.
That one is history: written once, never rewritten.

It also reads the newest migration declaring `trellis_approaching_window()` and
compares the hours it returns with `APPROACHING_WINDOW_HOURS` in
`packages/domain/src/constants.ts`. Both commands fail when the two disagree.
Nothing is written for that one, because the only way to move the number in the
database is a migration and a migration is written by hand.

```
pnpm generate        write them
pnpm generate:check  fail if any of them disagrees with its source
```

## Contributing

Change `data/enums/*.yaml`, never a generated file. `generate:check` is a gate
step, so a hand edit to one of the four fails the build. The generator is
`src/generate.ts` and the schema that validates a source file is `src/enum-source.ts`.

Changing `APPROACHING_WINDOW_HOURS` fails the same step until a new migration
redeclares `trellis_approaching_window()` with the number the constant now
holds. `supabase/migrations/0060_the_approaching_window_is_one_number.sql` is
the shape to copy, and `src/approaching-window.ts` is what reads it.

## Extending a vocabulary

1. Add the value under `proposals` in `data/enums/<name>.yaml`, beside `values`
   rather than inside it. Nothing generated reads `proposals`, so this makes the
   value visible without making it usable.
2. Give it a `rationale`, a `proposed_by` and a `proposed_on`, at least one
   source showing the value is needed, tier 1 where the vocabulary is crop
   scoped, and `considered_instead` with `why_not` naming the nearest existing
   value.
3. Be honest in `why_not`. If an existing value covers the case at all, stop
   here. Most proposals should die at this step.
4. Move the entry from `proposals` into `values`, keeping `rationale`,
   `considered_instead` and `why_not`. `sources`, `proposed_by` and
   `proposed_on` do not belong on a value. If no record uses it yet, add a
   `reserved` note saying what will use it.
5. Run `pnpm generate`. The regenerated artefacts go in the same commit, together
   with the catch-up migration when the vocabulary has a Postgres type.
