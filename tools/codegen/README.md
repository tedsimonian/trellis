# @trellis/codegen

Holds the database to what the source declares. `data/enums/` is the only place the crop
record's enumerations are declared; two numbers in `packages/domain` are repeated by a migration.

## What it does

Reads every `data/enums/*.yaml` and writes four artefacts, none of which may be
edited by hand.

| Artefact                                            | What it buys                                                                     |
| --------------------------------------------------- | -------------------------------------------------------------------------------- |
| `packages/domain/src/generated/enums.ts`            | A TypeScript union, so an exhaustive switch fails the build when a value appears |
| `supabase/migrations/0001_enums.sql`                | A Postgres type, so a bad value cannot reach a column. Rewritten in place        |
| `packages/domain/src/generated/enum-json-schema.ts` | JSON Schema `$defs`, so a structured model output can be held to the same values |
| `tools/codegen/src/generated/shipped-enums.ts`      | What the migrations have already put in front of a deployed database             |

When a vocabulary with a Postgres type is added or grows it writes a fifth
migration, `NNNN_enum_catchup.sql` under `supabase/migrations/`. That one is history:
written once, never rewritten.

A catch-up is for a database that applied `0001_enums.sql` before these labels existed.
`0001` is rewritten in place every time the catalogue grows, so a project that has already
recorded it as applied never receives a later type or label from it, and the ledger reads as
current on both sides. Every statement in a catch-up is additive and idempotent: nothing drops,
renames or reorders a label, and a database built from the current `0001` already holds all of
it. Each new label states the neighbour it goes next to, so an upgraded database ends with the
same label order a fresh one gets from `0001`.

It also reads the newest migrations declaring `trellis_approaching_window()` and
`trellis_name_ceiling()` and compares what they return with `APPROACHING_WINDOW_HOURS`
in `packages/domain/src/constants.ts` and `NAME_MAX_CHARS` in
`packages/domain/src/task.ts`. Both commands fail when either pair disagrees.
Nothing is written for those two, because a migration is written by hand.

`pnpm generate` writes them. `pnpm generate:check` fails if any disagrees with its source.

## Contributing

Change `data/enums/*.yaml`, never a generated file. The one exception is the
ledger, and only when a value is being removed; see below. The generator is
`src/generate.ts` and `src/enum-source.ts` is the schema a source file is held to.

Changing `APPROACHING_WINDOW_HOURS` fails `generate:check` until a new migration
redeclares `trellis_approaching_window()` with the new number; copy
`supabase/migrations/0060_the_approaching_window_is_one_number.sql`. `NAME_MAX_CHARS` works the
same way, with `supabase/migrations/0061_a_name_a_caption_can_hold.sql`.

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

## Removing a value

Postgres cannot drop an enum label, so the generator refuses the removal outright
and names what has already shipped. Taking one out is a migration written by hand
and one edit to the ledger, in this order.

1. Take the value out of `values` in `data/enums/<name>.yaml`, and out of every
   record, column, fixture and table that still states it. `pnpm crops:validate`
   and `pnpm typecheck` name what is left.
2. Write the migration. It renames the type, creates the new one, rewrites every
   dependent column through a function that maps each old label to its
   replacement, and drops the old type.
   `supabase/migrations/0066_two_container_kinds_and_what_one_is_made_of.sql` is
   the shape to copy.
3. Replace the type's labels in `tools/codegen/src/generated/shipped-enums.ts` by
   hand with what that migration leaves behind. Until this is done the generator
   refuses to run at all, so it is the one hand edit to a generated file this
   repository allows.
4. Run `pnpm generate`. The four artefacts follow, and the ledger is rewritten to
   the labels typed in step 3.
5. A stored crop record still holds the old label wherever its document states
   one, so `pnpm crops:rebuild` follows the migration. `decisions/0001` says why,
   and `tools/crop-publish/README.md` has the procedure.
