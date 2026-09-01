# The development database was behind, and nothing could see it

Measured 22 August 2026, against `eqexvbkgkutxjahrywve` (development) and `rlxoujuugtjgepoxuqoh` (production).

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
Thirteen questions over the system catalogues, covering enum labels and their order, tables, views and sequences, row level security, columns, constraints, indexes, functions and their bodies, policies, triggers, and privileges on both tables and functions.
`packages/db/src/schema.ts` holds them, and it is the same list `pnpm db:drift` now asks on every run.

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

Two things, both the platform's own, and one of them turned out to be a defect in this repository after all; the first block below says which part and why.

**Row level security is on for every table, including the fourteen the migrations leave it off for.**
Supabase runs an event trigger that switches it on for every table created in `public`.
The migrations turn it on for sixteen of the thirty tables; the hosted project has it on for all thirty.
The fourteen are `climate_cells`, `crop_conflicts`, `crop_corrections`, `crop_greenhouse_targets`, `crop_problems`, `crop_revisions`, `crop_sources`, `crop_stages`, `crops`, `enum_extensions`, `planting_stage_events`, `task_candidates`, `weather_observations` and `weather_snapshots`.

**Six of those fourteen were a defect and not an addition, which this section said the opposite of until 1 September 2026.**
`climate_cells`, `crops`, `crop_stages`, `crop_problems`, `crop_greenhouse_targets` and `crop_sources` are each granted `SELECT` to `authenticated` by `0006_grants_and_rls.sql`, and none of them carried a policy, so on a hosted project every signed-in gardener read nought rows from all six with no error and HTTP 200.
That is what stopped a signed-in gardener reading their own garden back on a fresh install, and `0047_a_reference_table_every_signed_in_gardener_can_read.sql` is the answer.
Row level security being on for the other eight is still an addition rather than a defect, because no migration grants `authenticated` `SELECT` on any of them.

**Every privilege on every table is granted to three roles the migrations never mention.**
Supabase's default privileges grant the full set to `anon`, `authenticated` and `service_role` on every table created in `public`.
Measured on development: 240 table privileges apiece for `anon`, `authenticated`, `postgres` and `service_role`, against the 35 the migrations grant `trellis_app`.
`authenticated` holds `INSERT`, `UPDATE` and `DELETE` on all thirty tables, ninety grants in all.

That last one is worth reading twice, because `AGENTS.md` states that the signed-in role holds no `INSERT`, `UPDATE` or `DELETE` privilege on any table.
On the hosted project it holds all three on every one of them.
`0006_grants_and_rls.sql` only ever grants; it never revokes what the platform has already given.

What stands between that and a client writing whatever it likes is row level security, which is on for all thirty tables, and the policies, which are sixteen `ALL to trellis_app` and thirteen `SELECT to public` gated on `current_profile_id()`.
No policy permits `authenticated` to write anything, so a write is refused by the policy rather than by the privilege.
The claim in `AGENTS.md` is true of the migrations and false of the database, and closing that is a decision about the product's security posture rather than something this measurement settles.
It was recorded here and left to the captain, who settled it on 29 August 2026: the repository states the right rule and the database is out of step, so the database moves.
"What the platform granted that this repository never did" below is what that came to, and it is where the wider measurement of the same cause lives.

Of the two, only row level security switched **on** is reported by `pnpm db:drift`, and it is reported without failing the run; `packages/db/src/schema.ts` argues why that one is the exception.
The comparison otherwise names only what a project **lacks**, never what it holds in addition, because reporting several hundred platform grants would be several hundred lines that are true the day they are written and true for ever after, which is another way of saying nobody reads them.

## What was done about it

**`supabase/migrations/00325_types_added_to_0001_after_it_was_applied.sql`** creates the eight types, each guarded on `to_regtype`, and places the two labels `plant_archetype` gained.
It is written for the class rather than for one project, so on the two projects as they stand today it creates `late_sowing_habit` on development and does nothing at all on production.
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

## What the platform granted that this repository never did

Measured 30 August 2026 against `eqexvbkgkutxjahrywve`, on PostgreSQL 17.6.
It is the same cause the section above records, asked wider: not only what `authenticated` holds on a table, but everything Supabase's default privileges gave every role the migrations never mention.

All thirty tables in `public` are owned by `postgres`, which is the role a migration runs as, and every one of these grants was made by `postgres`.
That matters, because a `REVOKE` only takes back what the role running it granted, so all of it is reachable from a migration.

| What the platform granted                      | Who holds it               | What stands in front of it |
| ---------------------------------------------- | -------------------------- | -------------------------- |
| `INSERT`, `UPDATE`, `DELETE` on all 30 tables  | `anon` and `authenticated` | Row level security         |
| `TRUNCATE` on all 30 tables                    | `anon` and `authenticated` | Nothing                    |
| `SELECT`, `UPDATE`, `USAGE` on all 8 sequences | `anon` and `authenticated` | Nothing                    |
| `EXECUTE` on all 50 functions in `public`      | `anon` and `authenticated` | Nothing                    |

`service_role` holds all of it too, and that one is not drift: it is the engine's own key and the migrations already give `trellis_app` a write path.

### How the privilege was told apart from the policy

`insert into t select * from t where false`, and the `update` and `delete` beside it, run in a rolled back transaction with `set local role authenticated`.
A statement in that shape forms no row, so no `NOT NULL` constraint and no row level security `WITH CHECK` is ever reached, and the only thing that can refuse it is the privilege.
Before `0045` all thirty were accepted for both roles.
After it, all thirty are refused with `42501` for `authenticated`, and all thirty are still accepted for `anon`.

`TRUNCATE` was probed the same way and is the one worth reading twice, because row level security does not apply to it at all.
Twenty-one of the thirty can be truncated outright, and the other nine are refused with `0A000`, which is a foreign key saying the table is referenced rather than a privilege saying no.
Nothing in the product reaches it: PostgREST issues `SELECT`, `INSERT`, `UPDATE` and `DELETE` and nothing else, and `anon` is `NOLOGIN`, so there is no route to a `TRUNCATE` from outside.

### The function grants are the one that is reachable from outside

Every function in `public` is executable by `anon` and by `authenticated`, and there is no backstop: a `SECURITY DEFINER` function runs as its owner, so row level security never enters into it.

`REVOKE ALL ON FUNCTION ... FROM PUBLIC` does not close it.
`0006`, `0015`, `0016` and `0037` each write that line, and every one of them is true and none of them does anything here, because the platform granted `anon`, `authenticated` and `service_role` by name rather than through `PUBLIC`.
A revoke from `PUBLIC` removes the grant to `PUBLIC`.

This is measured in full below rather than summarised, so that closing it is one migration rather than a second investigation.

#### What is there, and who holds it

Fifty functions live in `public` on the development project.
Forty-nine of them are the migrations' own; the fiftieth is `rls_auto_enable()`, which the platform put there and no migration in this repository mentions.
Every one of the fifty is owned by `postgres`, which is the role a migration runs as, so all of it is reachable from a migration.

| Role            | Functions it can execute | What the migrations grant it             |
| --------------- | ------------------------ | ---------------------------------------- |
| `anon`          | 50 of 50                 | Nothing at all                           |
| `authenticated` | 50 of 50                 | 41                                       |
| `service_role`  | 50 of 50                 | Nothing at all                           |
| `trellis_app`   | 3 of 50                  | 3                                        |
| `PUBLIC`        | 7 of 50                  | Nothing, and it revokes from it 53 times |

`service_role` holding everything is not drift, for the reason it is not drift on the tables: it is the engine's own key.

Read against the migrations, the fifty fall into three groups, and only one of them is a problem.

#### The 41 the migrations grant to `authenticated`, which `anon` cannot use

Every one of the forty-one is `SECURITY DEFINER` and every one reads the caller's identity before it does anything, through `current_profile_id()` or `auth.uid()`.
Measured rather than assumed: of the forty-one, forty-one are `SECURITY DEFINER` and nought read no caller.
So `anon` reaching one of them is refused by the function's own first guard, and the privilege was never what was protecting it:

```
POST https://<ref>.supabase.co/rest/v1/rpc/set_time_budget
apikey: <the publishable key>
{"p_budget":"thirty_minutes"}

HTTP 400
{"code":"P0001","message":"set_time_budget needs a signed-in caller"}
```

This is the list a follow-up re-grants to `authenticated`, and it is written out so that it is transcribed rather than derived again.
It was read off the migrations applied to an in-process PostgreSQL, which is the same database `pnpm db:verify` builds, so it is what the repository states rather than what any project happens to hold.

```
add_container(uuid, jsonb)                            set_container_size(uuid, real, real, real, real)
add_planting(jsonb)                                   set_digest_preference(boolean, smallint)
add_space(jsonb)                                      set_greenhouse_thermometer(uuid, greenhouse_thermometer)
advance_planting_stage(uuid, stage_key, timestamptz)  set_greenhouse_ventilation(uuid, greenhouse_ventilation)
archive_container(uuid, timestamptz)                  set_hardening_progress(uuid, smallint, date)
archive_garden_space(uuid)                            set_job_done(uuid, text, date)
create_garden(jsonb)                                  set_planting_container(uuid, uuid)
end_planting(uuid, planting_status, timestamptz)      set_planting_empty_handed_pickings(uuid, integer)
ensure_profile(text, text, auth_provider)             set_planting_quantity(uuid, smallint)
purge_profile(uuid)                                   set_planting_raised_under_cover(uuid, boolean)
record_rest_offer(uuid, date)                         set_planting_shade_up(uuid, date)
record_rest_while_away(uuid, date)                    set_planting_sown(uuid, timestamptz)
register_push_device(text)                            set_planting_still_picking(uuid, date)
remove_planting(uuid, timestamptz)                    set_planting_watered(uuid, date)
set_container_already_filled(uuid, boolean)           set_space_name(uuid, text)
set_container_label(uuid, text)                       set_space_purpose(uuid, space_purpose)
set_container_quantity(uuid, smallint)                set_space_resting(uuid, date)
set_container_resting(uuid, date)                     set_space_sun(uuid, real, shade_level)
set_still_tending(uuid, date)                         set_supply_mark(uuid, supply_kind, readiness_mark)
set_task_status(uuid, task_status, status_actor, status_reason, text, timestamptz, text, text)
set_time_budget(weekly_time_budget)                   set_unit_preferences(unit_system, temperature_unit)
```

`set_task_status` is granted to `trellis_app` as well, and is the only one of the forty-one that is.

#### The 2 the migrations grant to `trellis_app` alone, which are the exposure

`promote_candidate` and `record_notification` are the engine's, and neither reads the caller's identity at all.
That is correct where the grant is correct: the only role either was ever granted to is `trellis_app`, so there was nobody to check.
It is what makes the platform's grant reachable rather than merely wrong.

`promote_candidate` is the only door into `tasks`, which is what `0015` revoked the application role's table `INSERT` to make true.
Called with the publishable key that ships inside the installed app, and no sign-in:

```
POST https://<ref>.supabase.co/rest/v1/rpc/promote_candidate
apikey: <the publishable key>
{"p_candidate":"00000000-0000-0000-0000-000000000000","p_headline":"probe","p_card_body":"probe",
 "p_instructions":"probe","p_diary_headline":null,"p_diary_note":null,
 "p_success_criterion":"probe","p_crop_version":1}

HTTP 400
{"code":"P0001","message":"candidate not found"}
```

`candidate not found` is the function's own first guard.
Reaching it means the privilege check passed, so what stopped that call was the uuid being made up rather than the caller having no right to make it.

**`record_notification` is the worse of the two, because it reaches its write.**
It is the claim a send is made against, and a claim is made before the push goes out, so a claim made by somebody else is a message the gardener never receives.
Called the same way, with a profile identifier that does not exist:

```
POST https://<ref>.supabase.co/rest/v1/rpc/record_notification
apikey: <the publishable key>
{"p_profile":"00000000-0000-0000-0000-000000000000","p_channel":"digest.quiet","p_summary":"probe",
 "p_tasks":[],"p_day_start":"2026-08-30T00:00:00Z","p_daily_cap":1}

HTTP 409
{"code":"23503","message":"insert or update on table \"notification_sends\" violates foreign key
 constraint \"notification_sends_profile_id_fkey\"",
 "details":"Key (profile_id)=(00000000-0000-0000-0000-000000000000) is not present in table \"profiles\"."}
```

That is a foreign key refusing the row, which means the statement reached the `INSERT`.
Nothing about the privilege, the policy or the function's own guards stopped it, and the only thing between that call and a written row is knowing a real `profiles` identifier.
It was not taken further than this, deliberately: the refusal is proof enough that the door is open, and a real identifier would have written one.

The frost interrupt is the one breakthrough this product has, so this is worth reading as what it is rather than as an accounting error.

PostgREST also states the signature it expected in the `PGRST202` hint, to a caller holding nothing but the publishable key, so neither parameter list is a secret either.

#### The 6 the migrations grant to nobody, which are held through `PUBLIC`

`append_only`, `current_profile_id`, `task_window_state`, `tasks_status_only`, `trellis_status_change` and `trellis_task_window_state` carry no access list of their own, so Postgres's own default applies and `PUBLIC` holds `EXECUTE`.
None of the six is `SECURITY DEFINER` and none of them writes, so the exposure is nil.
They matter to a follow-up for one reason: `anon` and `authenticated` hold those six by name **and** through `PUBLIC`, so revoking from the two roles alone leaves the grant standing.
`rls_auto_enable()` is the seventh in that state and is the platform's own.

#### What the follow-up migration has to do

Four statements, and the third is the one that stops it undoing itself.

1. `REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;`
2. `REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;` for the six above, since a revoke from a named role does not reach a grant made to `PUBLIC`.
3. `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated, PUBLIC;`, because Postgres grants `EXECUTE` to `PUBLIC` on every new function by its own default and the platform grants the two roles on top of that, so without this the next `CREATE FUNCTION` opens it again exactly as the next `CREATE TABLE` would have opened `0045`.
4. `GRANT EXECUTE` back to `authenticated` on the forty-one above, and to `trellis_app` on `promote_candidate`, `record_notification` and `set_task_status`.

`rls_auto_enable()` is left out of the re-grant, because it is not this repository's function and no migration here grants it.

The risk is the same shape `0045` carried and it is larger, because a function this gets wrong is a screen that stops working rather than a write that degrades.
So the same proof is owed: the whole suite, and every one of the forty-one driven live as `authenticated` against development before it reaches any project.
`0045`'s own hand-check already exists and is the instrument for it.

It is recorded here and left to the captain, as the table grants were.

## What is still open

**Nobody is reminded to run it.**
That was true of the ledger check and it is true of the schema check.
It makes the answer cost one command instead of an incident, and no more than that.

**Production was deferred**, by the captain's decision of 22 August 2026, and was measured here only so that the catch-up could be written for both.
It was fifteen migrations behind, and `pnpm db:drift --environment production` read it on 23 August 2026 as lacking 125 of the 1426 facts the migrations state.
The count was 122 when this document was first written and moved to 125 because facts were reclassified between `different` and `behind` over this branch's review rounds, not because anything changed in the production project.
`00325` sits inside those fifteen in the right place, so bringing production level needed no separate repair.
It was brought level on 29 August 2026 by `pnpm db:migrate --environment production`, and it holds every fact the migrations state.
It is behind by `0045_a_client_writes_through_a_function_and_never_a_table.sql` alone as of that reading, and the deferral that held it back has expired.
That deferral was the captain's decision of 29 August 2026 and it rested on the project being empty, so the privilege the migration takes back reached nobody; production carries real gardens now, and since 31 August 2026 it is the target of every local write command as well.
The captain's decision of 31 August 2026 is to apply it, and `0046_a_gardener_writes_no_diary_line.sql` beside it, with `pnpm db:migrate --environment production`.
Until that has been run, `authenticated` still holds table-level `INSERT`, `UPDATE` and `DELETE` on all thirty tables in `public` there, and only row level security refuses those writes, which is a layer lost rather than an open door.

**Three of the four things the platform granted are still the captain's to settle.**
The table privileges of the signed-in role are closed.
The other three are measured in "What the platform granted that this repository never did" above, and none of them is closed.
