# Extending an enumeration

Trellis closes a vocabulary wherever a field can be closed.
Twenty four fields on the crop record are enumerations, and `data/enums/*.yaml` is the only place any of them is declared.

Appending to one is meant to be a deliberate, reviewable act.
This file is that act, written down.
An enumeration that grows on every record is a string with extra steps.

## Why this procedure exists

A closed vocabulary buys four things at once, from one source file:

- a TypeScript union, so an exhaustive `switch` with a `never` default turns "we added a value and forgot the rule for it" into a build failure
- a Postgres type, so a bad value cannot reach a column
- a JSON Schema fragment, which is the one constraint a structured model output layer genuinely enforces
- a curator dropdown with no free-text escape, so drift cannot be typed in

All four are generated from the same YAML by `pnpm enums:generate`.
A fifth artefact goes with them, `tools/codegen/src/generated/shipped-enums.ts`, which records what the migrations have already put in front of a deployed database.
None of the five may be edited by hand.

## The procedure

### 1. The curator hits the wall

A record needs a value that does not exist.
The curator tool refuses to save it and offers "propose a value" beside the dropdown.
There is no escape hatch that writes an unknown string into a record.

### 2. Write the proposal

The proposal goes into `data/enums/<name>.yaml`, under `proposals`, beside the values rather than inside them.
Nothing generated reads `proposals`, so writing one does not make the value usable.
It makes it visible.

A proposal has four required parts:

- `value`, the value itself
- `rationale`, one line saying what it means and how it differs from every neighbouring value
- `sources`, at least one of them tier 1, showing a real crop needs it
- `considered_instead` and `why_not`, naming the existing value that was considered and saying why it does not cover the case

The curator writes all of this for you from `/propose/<name>`, and the schema in `tools/codegen/src/enum-source.ts` refuses anything short of it.

### 3. The negative check is where most proposals die

That is the point.
`why_not` is the field to be honest in.
If an existing value covers the case at all, the proposal should not be promoted.

### 4. Promote it

Move the entry from `proposals` into `values`, keeping its `rationale`, `considered_instead` and `why_not`.
If no curated record uses the value yet, add a `reserved` note saying which crop or slice will use it.
The cross-crop consistency linter requires either a use or that note.

### 5. Regenerate

```
pnpm enums:generate
```

That rewrites all five artefacts, including the Postgres migration, and writes the catch-up migration described below.
`pnpm enums:check` fails the build if the artefacts and the catalogue ever disagree, so the regenerated files are part of the same commit.

### 6. The database catches up on its own

`0001_enums.sql` is generated and is rewritten in place every time the catalogue grows.
A project that recorded it as applied can therefore never receive a type or a value added afterwards: the migration ledger reads as current on both sides, and `pnpm db:verify` applies every migration to an empty database where 0001 is always current.
That cost a blocked migration on 14 August 2026, when `0016_notifications.sql` met a `notification_channel` type the development project had never been given.
Nothing reported the gap itself until `pnpm db:drift` learned to ask a hosted project what its schema holds as well as what its ledger says; `tools/db-drift/README.md` is that check and `docs/development-database-behind-2026-08-22.md` is the measurement behind it.

So the generator writes the catch-up step itself.
Regenerating after an addition produces a new numbered migration, `NNNN_enum_catchup.sql`, holding one `ALTER TYPE ... ADD VALUE IF NOT EXISTS` per new label and a guarded `CREATE TYPE` per new type.
Every statement is additive and idempotent, so the file does nothing at all on a database built from the current 0001, and each new label names the neighbour it goes next to, so an upgraded database ends with the label order a fresh one gets.

Unlike the five artefacts, that migration is history: it is written once and never rewritten, and the next addition writes the next numbered migration beside it.
`shipped-enums.ts` is what makes that possible, because it is the only record of what a deployed database has already been given.

Two PostgreSQL facts are worth knowing before you read the generated file rather than after:

- a value added inside a transaction cannot be **used** in that same transaction
- **removing** a value is not supported at all, and needs the type rebuilt and every dependent column rewritten

So the asymmetry is real.
Adding is easy and removing is a migration nobody wants.
Err toward not adding.

That asymmetry is also why the generator refuses rather than guesses.
Removing a label, reordering two labels that have already shipped, and dropping or renaming a Postgres type are each refused by name, with the conflict stated, because no additive statement can express them and the migration that could would destroy rows.

### 7. Record the extension

A row in `enum_extensions` carries the rationale, the sources, who proposed it and the migration id.
That table is the audit trail for the vocabulary itself, in the same way `crop_revisions` is the audit trail for the values.

## Correcting a summary, which is not an extension

A vocabulary's `summary` is prose, so changing one adds no label and moves none.
`pnpm enums:generate` rewrites the four artefacts that carry the words, which are the three TypeScript ones and the migration below, and it writes no catch-up migration at all, because `catchUpFor` in `tools/codegen/src/catch-up.ts` derives its step from the labels and answers null when a type has gained none.

`supabase/migrations/0001_enums.sql` is still rewritten in place, and that is the whole cost.
The summary reaches that file only as `--` line comments over the `CREATE TYPE`, so a summary-only regeneration leaves every executable line byte for byte as it was, and an already applied migration goes on saying exactly what it said to the database.
`packages/db/src/a-summary-is-prose-and-never-a-schema-fact.test.ts` is what proves that rather than a diff somebody reads by hand: it builds a database from every migration, asks `obj_description` what comment each enum type carries, and finds a null on every one of them.
So the repair for a stale summary is the YAML and the generator, and it is never a `COMMENT ON TYPE` migration.
A type comment is a schema fact the database would then hold, and `packages/db/src/schema.ts` asks no question about comment text, so `pnpm db:drift` could never compare one against the catalogue again.

The catch-up migrations already written keep whatever wording they were generated with.
They are history, for the reason step 6 gives, so a corrected summary makes them no staler than they already are and they are not a thing to chase.

## The seven places that stay open

Being honest about this is what keeps the rule credible.
Seven places stay open, each for a stated reason.

| Field                                                    | Stays open because                                                                                                                                                                                             |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cultivar`                                               | There are thousands of cultivar names, no authority publishes a closed list, and users type their own.                                                                                                         |
| `common_name`, and any display name                      | It is a name. Enumerating names is enumerating language.                                                                                                                                                       |
| `scientific_name`                                        | It is validated against an external authority, `gbif_usage_key`, rather than a local list. Re-enumerating a taxonomy GBIF already maintains would be rebuilding something upstream already computed correctly. |
| `eppo_code`                                              | Same reasoning. EPPO owns that vocabulary and Trellis references it.                                                                                                                                           |
| `problems[].symptoms[]`                                  | These are sentences describing what a gardener sees. A closed symptom taxonomy would be either uselessly coarse or a taxonomy nobody will maintain.                                                            |
| `conflicts[].note`, `sources[].locator`, `reason_detail` | These are the human explanations, and their whole value is that they are not categories. Each sits beside an enumerated field that carries the machine-readable part, so nothing branches on prose.            |
| Every numeric field                                      | A number is not a vocabulary. Numbers are guarded by bounds checking at write time and by the validator at task time, which is a different mechanism for a different problem.                                  |
