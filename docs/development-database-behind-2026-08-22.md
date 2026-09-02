# The development database was behind, and nothing could see it

**Measured 22 August 2026, against `eqexvbkgkutxjahrywve` (development) and `rlxoujuugtjgepoxuqoh` (production), and never re-run since.**
Every figure below is what those two projects held on that day.
Both have moved: development was brought level, production was brought level on 29 August 2026 by `pnpm db:migrate --environment production` and the project itself was deleted on or about 31 August 2026.
There is one database now, and `AGENTS.md` names it under "One database", which is the one place that reference is written down as a current fact; how far it stands from the migrations is the standing answer under "The database".
This is the record of one reading, kept because it is what `pnpm db:drift`'s schema question was built from.

`docs/hosted-schema-drift.md` is the other half of what this measurement found, and it is a standing inventory rather than a dated reading: what a hosted project holds that these migrations never wrote, maintained as `0045`, `0047` and `0048` each closed part of it.
The two used to be one file, which made the inventory look as stale as this reading.

`pnpm db:drift` said the development project held every migration the repository does.
`pnpm db:migrate --environment development` then failed with `ERROR: type "late_sowing_habit" does not exist`.
Both were telling the truth, and this is the measurement that explains how.

## How it was established

By asking the databases, not by reading the migrations.

Three questions, each put to the hosted project and to an in-process PostgreSQL with every migration applied, so the two answers are comparable by construction.

**What did this project record itself running?**
`supabase_migrations.schema_migrations` carries a `statements` column beside the version.
It is the only record of the SQL a project actually applied, and until this work nothing in the repository read it.

**What does this project's schema hold?**
Thirteen questions over the system catalogues, which is the list as it stood on the day of this measurement.
The list has grown since: read on 2 September 2026, `SCHEMA_QUESTIONS` in `packages/db/src/schema.ts` holds fourteen, the fourteenth being view rights, which `supabase/migrations/0048_a_view_obeys_the_policies_under_it.sql` is what made worth asking.
`tools/db-drift/README.md` says what they cover now.

**What do the repository's own migrations produce?**
The migrations applied to PGlite, which is the same database `pnpm db:verify` builds.
A description of what a migration does would be a second definition to keep in step; the migrations themselves are the only honest answer.

Everything below is read-only.
Nothing in this measurement wrote to a hosted project, and the connection was opened `default_transaction_read_only` so that this is a property of the session rather than of the person driving it.

## What was found

### One migration file has been rewritten since both projects ran it

`supabase/migrations/0001_enums.sql` is generated, and `pnpm enums:generate` rewrites it in place whenever the enumeration catalogue grows.
It is the only migration either project recorded differently from the file on disk.
Every other applied migration matched its file exactly, once comments and whitespace were taken out of both sides.

Development had never run these eight statements, which the file holds now:

| Type                   | What it is                                                  |
| ---------------------- | ----------------------------------------------------------- |
| `late_sowing_habit`    | Whether a crop has a second sowing late in the year.        |
| `leaf_tone`            | Which step of the leaf ramp a crop's foliage sits on.       |
| `notification_channel` | Which channel a notification was sent on.                   |
| `plant_archetype`      | Which drawn silhouette stands for a crop, at eleven labels. |
| `readiness_mark`       | What the gardener has said about already owning a supply.   |
| `space_purpose`        | What the gardener says a space is for.                      |
| `supply_kind`          | What a gardener has to get hold of before a job can happen. |
| `weekly_time_budget`   | How much time the gardener has in a week.                   |

It had run one statement the file no longer holds, which is `plant_archetype` at its older nine labels.

Production, which is at `0020`, had never run three of them: `late_sowing_habit`, `readiness_mark` and `supply_kind`.
It had run a `late_sowing_habit` of three labels, where the file now declares four.

This is the whole class of drift, and it has nothing to do with anybody forgetting to apply a migration.
A project that recorded `0001` as applied can never receive anything added to `0001` afterwards, and both ledgers go on agreeing about the version for ever.

### What development actually lacks

Only one of those eight types is genuinely absent from the development project: `late_sowing_habit`.

The other seven are there.
`readiness_mark` and `supply_kind` were created by `0027_enum_catchup.sql`, which is the generated half of this same idea.
The remaining five, and the two labels `plant_archetype` gained on 14 August 2026, were put there by hand on 13 August 2026 when the project was found to be three migrations behind.

So the repair the project needs is smaller than the drift the recording shows, and neither figure could be read off the other.
That is the reason the schema was asked separately from the recording rather than inferred from it.

### What no migration can repair

`plant_archetype` on the development project holds all eleven labels in the wrong order.

The catalogue places `tuber` after `root` and `tree` after `flower`.
The hand repair of 13 August 2026 appended both to the end instead.
`ALTER TYPE ... ADD VALUE` places a new label anywhere and moves nothing that is already there, so no additive statement can bring that order into line, and this repository writes no other kind.

Nothing in the product reads the sort order of that type, so this costs nothing today.
`pnpm db:drift` reports it and does not fail on it, because a gate that cannot be made green is a gate that gets ignored.

### What the ledger already reported

Beyond the eight types, the only thing development's schema lacked was `set_time_budget`, its body and its two `EXECUTE` grants.
That is `0034_a_week_can_be_changed.sql`, which the ledger already reported as never applied.

The two checks agreeing is the expected result and is worth stating: the schema question is there for what the ledger cannot see, not instead of it.

### What the hosted projects hold in addition, which is not drift

This measurement established that too, and it is the half that has gone on being maintained since.
It is `docs/hosted-schema-drift.md`, which carries row level security switched on by the platform's own event trigger, every privilege the platform's default privileges grant three roles the migrations never mention, and what each of those has cost or closed since.

## What was done about it

**`supabase/migrations/00325_types_added_to_0001_after_it_was_applied.sql`** creates the eight types, each guarded on `to_regtype`, and places the two labels `plant_archetype` gained.
It is written for the class rather than for one project, so on the two projects as they stood on the day of this measurement it creates `late_sowing_habit` on development and does nothing at all on production.
Its own header says why the number has five digits and how the eight were established.
`0001` and `0033` are untouched, because both are already applied somewhere and history is not rewritten.

### The five digit version was proved against the command that applies

`supabase migration list --linked` reads a ledger back, and `supabase db push` is the command that decides which migrations run and in which order, so the second is the one that had to be asked.
A directory listing really does put `00325_types_added_to_0001_after_it_was_applied.sql` before `0032_what_the_shade_is_standing_until.sql`, because `_` is above every digit in the character set.
So the open question was whether the CLI plans from the listing or from the version, and it plans from the version.

Run read-only on 23 August 2026, with Supabase CLI 2.115.0, in a throwaway directory holding a copy of `supabase/migrations` and nothing else, with `SUPABASE_DB_PASSWORD` taken from `.env`:

```
supabase link --project-ref <the development project ref>
supabase db push --dry-run --linked
```

Against the development project, whose last applied version was `0032`, it answered:

```
DRY RUN: migrations will *not* be pushed to the database.
Connecting to remote database...
Would push these migrations:
 - 00325_types_added_to_0001_after_it_was_applied.sql
 - 0033_enum_catchup.sql
 - 0034_a_week_can_be_changed.sql
```

It exited 0.
There was no migration history mismatch, `--include-all` was not needed, and `00325` was planned first of the three because it is the lowest pending version.
The commands are named here rather than only their output, because a pasted result stops being checkable the moment anything around it moves, while a named command is something the next reader can run again.

**`pnpm db:drift` now asks the schema question as well as the ledger question**, so a project whose ledger reads as current and whose schema is short is reported as behind rather than as level.
`tools/db-drift/README.md` says how it asks and what each answer means.

## What is still open

**Nobody is reminded to run it.**
That was true of the ledger check and it is true of the schema check.
It makes the answer cost one command instead of an incident, and no more than that.

**Production was deferred**, by the captain's decision of 22 August 2026, and was measured here only so that the catch-up could be written for both.
It was fifteen migrations behind, and `pnpm db:drift --environment production` read it on 23 August 2026 as lacking 125 of the 1426 facts the migrations stated then.
The count was 122 when this document was first written and moved to 125 because facts were reclassified between `different` and `behind` over this branch's review rounds, not because anything changed in the production project.
`00325` sits inside those fifteen in the right place, so bringing production level needed no separate repair.
It was brought level on 29 August 2026 by `pnpm db:migrate --environment production`, and it held every fact the migrations stated that day.
That project has since been deleted and there is one database now; what became of it is under "One database" in `AGENTS.md` and where the one database stands is the standing answer under "The database", rather than a second reading kept here.

**What the platform granted is still open, and it is not counted here.**
Three of the four things it granted are still the captain's to settle, and that status is kept in `docs/hosted-schema-drift.md` beside the measurement of them.
