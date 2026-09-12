# What a hosted project holds that these migrations never wrote

A hosted Supabase project holds a great deal this repository never wrote, all of it the platform's own, and `pnpm db:drift` deliberately reports almost none of it.
The comparison names only what a project **lacks**, because reporting several hundred platform grants would be several hundred lines that are true the day they are written and true for ever after, which is another way of saying nobody reads them.
So this is where those extras are written down instead: known rather than reported, and read once rather than on every run.

**There is deliberately no date on this document as a whole**, because its entries age separately.
`0045_a_client_writes_through_a_function_and_never_a_table.sql`, `0047_a_reference_table_every_signed_in_gardener_can_read.sql` and `0048_a_view_obeys_the_policies_under_it.sql` have each closed part of what is below, each on a day of its own, and one of the findings here turned out to be a defect rather than an addition after the first reading of it.
A dateline over the lot would say the whole of it had been checked on one day, which has never been true.

**A reading of a hosted project carries the day it was taken, where it is taken.**
Nothing here can re-take one: it needs a credential, and the project a reading names may not be there any more.
**Every count that is a fact about this repository's own migrations was read off `supabase/migrations` on 2 September 2026**, by applying them to an in-process PostgreSQL and asking its catalogue, which is the same database `pnpm db:verify` builds.
**The function grants are the exception and carry no date at all**, because `packages/db/src/what-the-migrations-grant.ts` reads them off the migrations every time the suite runs and holds this document to what it reads; "The function grants are the one that is reachable from outside" below is where they are.

**The measurement this document began as is filed separately**, in `docs/development-database-behind-2026-08-22.md`.
That is the development project reading `level` while its schema was short of eight Postgres types, which is what `pnpm db:drift`'s schema question was built from and what `supabase/migrations/00325_types_added_to_0001_after_it_was_applied.sql` repaired.
It was taken on 22 August 2026 and has not been re-run, so it is a dated note rather than a standing answer, and keeping it in the same file as this inventory made this inventory look exactly as stale as it.

## What the hosted projects hold in addition, which is not drift

Two things, both the platform's own, and one of them turned out to be a defect in this repository after all; the first block below says which part and why.

**Row level security is on for every table, including the eight the migrations leave it off for.**
Supabase runs an event trigger that switches it on for every table created in `public`.
The hosted project has it on for all thirty.
The migrations turned it on for sixteen of the thirty at the 22 August 2026 reading and turn it on for twenty-two since `0047_a_reference_table_every_signed_in_gardener_can_read.sql`, which is the block below.
The fourteen they left it off for at that reading were `climate_cells`, `crop_conflicts`, `crop_corrections`, `crop_greenhouse_targets`, `crop_problems`, `crop_revisions`, `crop_sources`, `crop_stages`, `crops`, `enum_extensions`, `planting_stage_events`, `task_candidates`, `weather_observations` and `weather_snapshots`.
The eight they still leave it off for are that list without the six `0047` names.

**Six of those fourteen were a defect and not an addition, which this section said the opposite of until 1 September 2026.**
`climate_cells`, `crops`, `crop_stages`, `crop_problems`, `crop_greenhouse_targets` and `crop_sources` are each granted `SELECT` to `authenticated` by `0006_grants_and_rls.sql`, and none of them carried a policy, so on a hosted project every signed-in gardener read nought rows from all six with no error and HTTP 200.
That is what stopped a signed-in gardener reading their own garden back on a fresh install, and `0047_a_reference_table_every_signed_in_gardener_can_read.sql` is the answer.
Row level security being on for the other eight is still an addition rather than a defect, because no migration grants `authenticated` `SELECT` on any of them.

**Every privilege on every table is granted to three roles the migrations never mention.**
Supabase's default privileges grant the full set to `anon`, `authenticated` and `service_role` on every table created in `public`.
Measured on development on 22 August 2026: 240 table privileges apiece for `anon`, `authenticated`, `postgres` and `service_role`, against the 35 the migrations granted `trellis_app` then, which is 39 today.
`authenticated` holds `INSERT`, `UPDATE` and `DELETE` on all thirty tables, ninety grants in all.

That last one is worth reading twice, because `AGENTS.md` states that the signed-in role holds no `INSERT`, `UPDATE` or `DELETE` privilege on any table.
On the hosted project it holds all three on every one of them.
`0006_grants_and_rls.sql` only ever grants; it never revokes what the platform has already given.

What stands between that and a client writing whatever it likes is row level security, which is on for all thirty tables, and the policies, which on 22 August 2026 were sixteen `ALL to trellis_app` and thirteen `SELECT to public` gated on `current_profile_id()`, and are those twenty-nine plus the six `0047` adds, which is thirty-five.
No policy permits `authenticated` to write anything, so a write is refused by the policy rather than by the privilege.
The claim in `AGENTS.md` is true of the migrations and false of the database, and closing that is a decision about the product's security posture rather than something this document settles.
It was recorded here and left to the captain, who settled it on 29 August 2026: the repository states the right rule and the database is out of step, so the database moves.
"What the platform granted that this repository never did" below is what that came to, and it is where the wider measurement of the same cause lives.

Of the two, only row level security switched **on** is reported by `pnpm db:drift`, and it is reported without failing the run; `packages/db/src/schema.ts` argues why that one is the exception.
The comparison otherwise names only what a project **lacks**, never what it holds in addition, because reporting several hundred platform grants would be several hundred lines that are true the day they are written and true for ever after, which is another way of saying nobody reads them.

## What the platform granted that this repository never did

Measured 30 August 2026 against `eqexvbkgkutxjahrywve`, on PostgreSQL 17.6.
It is the same cause "What the hosted projects hold in addition, which is not drift" above records, asked wider: not only what `authenticated` holds on a table, but everything Supabase's default privileges gave every role the migrations never mention.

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
| `authenticated` | 50 of 50                 | Every one on the list below              |
| `service_role`  | 50 of 50                 | Nothing at all                           |
| `trellis_app`   | 3 of 50                  | 3                                        |
| `PUBLIC`        | 7 of 50                  | Nothing, and it revokes from it 58 times |

`service_role` holding everything is not drift, for the reason it is not drift on the tables: it is the engine's own key.

**The count of fifty is that project reading and stays as it was taken**, and what the migrations create has moved past it since.
`0051_every_notification_is_the_gardeners_to_answer.sql` and `0053_how_much_time_a_gardener_will_give.sql` each added a function the signed-in role holds, and `0053` added `time_investment_for_band` beside them, which it revokes from `PUBLIC` and grants to nobody at all, so that one falls outside all three groups below.
What the migrations grant is a fact about `supabase/migrations` rather than about any project, so it moves the day a migration writes one, exactly as the 35 table grants to `trellis_app` above are 39 today.
That is why every list below is derived rather than transcribed, and why each heading counts the list under it rather than stating a figure of its own: a hand-kept transcript of the longest of them went one entry short within a day of `0051` landing.

Read against the migrations, what a role holds falls into three groups, and only one of them is a problem.

#### The 43 the migrations grant to `authenticated`, which `anon` cannot use

Every one of them is `SECURITY DEFINER` and every one reads the caller's identity before it does anything, through `current_profile_id()` or `auth.uid()`.
That was measured rather than assumed, on the reading above and on each function added since.
So `anon` reaching one of them is refused by the function's own first guard, and the privilege was never what was protecting it:

```
POST https://<ref>.supabase.co/rest/v1/rpc/set_time_budget
apikey: <the publishable key>
{"p_budget":"thirty_minutes"}

HTTP 400
{"code":"P0001","message":"set_time_budget needs a signed-in caller"}
```

This is the list a follow-up re-grants to `authenticated`.
The list below is derived from the migrations by `packages/db/src/what-the-migrations-grant.ts`, and `what-the-migrations-grant.test.ts` fails where this block, the count in the heading over it, either of the two groups after it or step 4 of the follow-up disagrees with what that reads, so a grant written tomorrow fails a check rather than going quietly missing here.
That reading is itself held against the catalogue of the same migrations applied to an in-process PostgreSQL, group by group and with the arithmetic of the groups held against every function in `public`, so it is what the repository states rather than what any project happens to hold.
Each signature is spelled as the `GRANT EXECUTE` statement granting it spells it, so the block is pasteable into the migration it is for.

```
add_container(uuid, jsonb)
add_planting(jsonb)
add_space(jsonb)
advance_planting_stage(uuid, stage_key, timestamptz)
archive_container(uuid, timestamptz)
archive_garden_space(uuid)
create_garden(jsonb)
end_planting(uuid, planting_status, timestamptz)
ensure_profile(text, text, auth_provider)
purge_profile(uuid)
record_rest_offer(uuid, date)
record_rest_while_away(uuid, date)
register_push_device(text)
remove_planting(uuid, timestamptz)
set_container_already_filled(uuid, boolean)
set_container_label(uuid, text)
set_container_quantity(uuid, smallint)
set_container_resting(uuid, date)
set_container_size(uuid, real, container_depth_band, real, container_length_band, real, container_length_band, real)
set_digest_preference(boolean, smallint)
set_greenhouse_thermometer(uuid, greenhouse_thermometer)
set_greenhouse_ventilation(uuid, greenhouse_ventilation)
set_hardening_progress(uuid, smallint, date)
set_job_done(uuid, text, date)
set_notification_preferences(jsonb, smallint)
set_planting_container(uuid, uuid)
set_planting_empty_handed_pickings(uuid, integer)
set_planting_quantity(uuid, smallint)
set_planting_raised_under_cover(uuid, boolean)
set_planting_shade_up(uuid, date)
set_planting_sown(uuid, timestamptz)
set_planting_still_picking(uuid, date)
set_planting_watered(uuid, date)
set_space_name(uuid, text)
set_space_purpose(uuid, space_purpose)
set_space_resting(uuid, date)
set_space_sun(uuid, real, shade_level)
set_still_tending(uuid, date)
set_supply_mark(uuid, supply_kind, readiness_mark)
set_task_status(uuid, task_status, status_actor, status_reason, text, timestamptz, text, text)
set_time_budget(weekly_time_budget)
set_time_investment(smallint, time_unit, time_period)
set_unit_preferences(unit_system, temperature_unit)
```

`set_task_status` is granted to `trellis_app` as well, and is the only one of them that is.

**`set_container_size` has carried eight parameters since `0056_what_the_gardener_said_about_a_container.sql` on 12 September 2026**, which dropped the five-parameter version rather than leaving it beside the new one, so a project short of that migration still holds the signature this list no longer names.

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
4. `GRANT EXECUTE` back to `authenticated` on the list above, and to `trellis_app` on `promote_candidate`, `record_notification` and `set_task_status`.

`rls_auto_enable()` is left out of the re-grant, because it is not this repository's function and no migration here grants it.

The risk is the same shape `0045` carried and it is larger, because a function this gets wrong is a screen that stops working rather than a write that degrades.
So the same proof is owed: the whole suite, and every one of them driven live as `authenticated` against development before it reaches any project.
`0045`'s own hand-check already exists and is the instrument for it.

It is recorded here and left to the captain, as the table grants were.

## What is still open

**Three of the four things the platform granted are still the captain's to settle.**
The table privileges of the signed-in role are closed.
The other three are measured in "What the platform granted that this repository never did" above, and none of them is closed.
