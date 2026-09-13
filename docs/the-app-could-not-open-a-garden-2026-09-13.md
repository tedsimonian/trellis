# The app could not open a garden, because the one database was six migrations behind

**Read and repaired on 13 September 2026, against `eqexvbkgkutxjahrywve`, which is the one database.**
The project is level at all 60 migrations as of that day, and `pnpm db:drift` is what re-asks the question rather than this file.
This is the record of one incident, kept because the same gap has now produced three of them and because the cost this time was not a degraded feature.

The captain installed the build EAS calls `9d2ab22a-9b6b-42be-ae2d-730881747ea6`, version code 58, cut from `f23a1dfc`, which was `main`.
It opened on one sentence, "I cannot open your garden just now", with no way to sign in, no way to sign out and nothing else on the screen.

## What the database actually answered

The read the app makes at open is `readSpaces` in `apps/app/src/garden/read-garden.ts`.
Issued against the real project with the build's own credentials, which is the address and publishable key `pnpm eas env:list preview` prints and which that day matched `.env` byte for byte, it answered:

```
HTTP 400
{"code":"42703","details":null,"hint":null,"message":"column containers_1.depth_band does not exist"}
```

`depth_band` is one of the three columns `0056_what_the_gardener_said_about_a_container.sql` adds, and the project did not have it.
`42703` is Postgres's `undefined_column`, and it is not on `REFUSES_THIS_READ_FOR_GOOD` in `apps/app/src/garden/restore.ts`, so `faultOfAnsweredRead` answers `not_ready`, `garden/read-failure.ts` turns that into `not_yet`, and the gardener is told the trouble is ours and to ask again.
That default is the right one for a code nobody has modelled, and here the thing it invites the gardener to wait out was a column that was never going to arrive on its own: the same read ran against the same missing column on every press, and there is no correct number of presses.

Both backends were alive and were the right ones the whole time.
`https://trellis-engine.tedsimonian.dev/` answered 200 and `https://eqexvbkgkutxjahrywve.supabase.co/rest/v1/` answered 401 without a key, which is a healthy PostgREST.

## What was missing

The project's own `supabase_migrations.schema_migrations` held 54 versions, `0001` through `0053` with `00325` among them.
The repository held 60 files.
`pnpm db:migrate --environment development --expect-project-ref eqexvbkgkutxjahrywve --dry-run` named the six:

```
development (eqexvbkgkutxjahrywve): BEHIND.
  6 migrations were never applied to it:
    0054_a_bed_nobody_has_watched.sql
    0055_enum_catchup.sql
    0056_what_the_gardener_said_about_a_container.sql
    0057_one_planting_reaches_one_sowing_rule.sql
    0058_enum_catchup.sql
    0059_a_weather_row_says_where_its_temperature_came_from.sql
```

The app was not the only casualty.
`readSpaceState` in `apps/engine/src/read/space.ts` selects `depth_band`, `length_band` and `width_band` off `containers` too, and `send` in `packages/db/src/postgrest.ts` raises on a refused read, so the hourly daily pass could not have got past its space-state step for any garden, with nothing on any phone saying so.
That is read off the code and the wire response rather than off a log, and it is the same shape as the two days of hourly failures the long form records under "The engine", with the same one cure.

## What was done

`pnpm db:migrate --environment development --expect-project-ref eqexvbkgkutxjahrywve` applied all six in version order and then re-read the project over the same connection:

```
Asked again, over the same connection:
development (eqexvbkgkutxjahrywve): level. 60 migrations were applied.
```

`pnpm db:drift`, run afterwards and reading the schema as well as the ledger, agreed and exited 0:

```
development (eqexvbkgkutxjahrywve): level. 60 migrations were applied.
  Its schema lacks 1 of the 1612 facts the migrations state.
```

That one fact is the label order of `plant_archetype`, which the same run reports as a difference no additive statement could close and does not fail on.
It is the `0001_enums.sql` rewrite `docs/development-database-behind-2026-08-22.md` is about and has nothing to do with this incident.
The eight row level security facts the same run reports are the platform's own event trigger, which `docs/hosted-schema-drift.md` is the standing inventory of.

**`0056` clears every garden written before it, and that is what it did here.**
Its own header argues why, and the captain's word of 12 September 2026 is what authorises it: a container already in the table holds a figure whose band cannot be recovered, and neither guessing the band nor leaving it null is honest.
So the two garden spaces, two containers and four plantings that were in the project went, along with the location they stood in.
The profile row stands, with its timezone, its units, its notification answers and its time investment, which is what that migration keeps on purpose.
A gardener signs in and describes their garden again.

## How the cure was proved

On the real backend, not in a test, in four steps.

**The four reads the app makes at open, as the app writes them.**
The select strings were read out of `apps/app/src/garden/read-garden.ts` rather than restated, and issued against the real project.
All four answer HTTP 200 where `garden_spaces` had answered 400.

**A real signed-in gardener.**
A throwaway auth user, given a genuine session so the token carried `role=authenticated`, put through `ensure_profile`, which is the app's own first write at sign-in.
The same four reads under that session answer 200, so this is row level security and the table grants answering rather than the secret key stepping over them.

**The app's own code, over real rows.**
`restoreGarden` from `apps/app/src/garden/restore.ts`, given those four reads and a real forecast, answered `restored`: one space, two containers, four plants and a planned season.

**The write a gardener meets next.**
Because `0056` clears every garden, the captain's next act is onboarding, which ends in `create_garden`.
That was driven through the app's own `writeGarden` against the real function as the signed-in gardener, which answered `written`, and the garden it wrote was read back by `restoreGarden` as `restored`: one space, two containers, four plants, thirty-two planned days.

The throwaway gardener was removed afterwards through `purge_profile` and the admin API, and the project holds one auth user and one profile, which is the captain's.

**No app change is part of this, and the installed build needs no replacing.**
Nothing under `apps/app` or `packages` differs between this branch and `f23a1dfc`, which is the commit build 58 was cut from, so the `restoreGarden` that answered `restored` above is the same code that build carries.
The one code change on this branch is the bound in `tools/db-drift`, which no build ever bundles.
`not_yet` is one of the cases that keeps the control, so the card the captain is looking at can be pressed again, and reopening the app runs the same read; either gets past that screen now.
What he lands on is onboarding rather than his old garden, because `0056` cleared it.

## Why a merge does not reach the database

Nothing applies a migration except a person typing `pnpm db:migrate`.

- No workflow calls it. `refuseInContinuousIntegration` in `tools/db-drift/src/run.ts` throws whenever `CI` is set, because the command reads the database password and `.github/workflows/ci.yml` is deliberately built to need no service and no credential.
- `pnpm db:verify` runs in CI and looks like the schema check but is not one: it applies these same migrations to an in-process PostgreSQL, so it proves the migrations agree with each other and can never notice that a hosted project is short of them.
- `pnpm db:drift` is the only check that asks the hosted project, and it is in neither `pnpm gate` nor `ci.yml`.

So a branch merges green with the hosted project any number of migrations behind, and the first reader that notices is a gardener's phone.
It has now happened three times: fifteen behind on 22 August 2026, five behind on 12 September 2026, six behind today.
Each was found by somebody going to look, never by a check that runs on its own.

## The obstruction that nearly stopped the repair

The one command that repairs this could not run on this machine.

`CALL_TIMEOUT_MS` in `tools/db-drift/src/supabase-cli.ts` bounded every reading call at 60 s, on a measurement of "under a second".
The network part still costs about that: `curl https://api.supabase.com/v1/projects` answered in 1.0 s.
The Supabase CLI around it does not.
`supabase projects list`, which asks that one endpoint and nothing else, took 47.4 s of wall clock and 24.5 s of user CPU on this four-core machine while several agents were working it.
So `pnpm db:migrate` died on `spawnSync supabase ETIMEDOUT` before it reached the database, while the app was down.
The bound is 300 s now, which is above the measurement with room for a machine busier still and is still a bound, so a connection that stalls ends as a failure rather than as a command nobody can tell is stuck.

## What is still open

**The screen no longer strands the gardener, and it is the one item this list has lost.**
A read that failed left nothing on the screen but the sentence: no way to sign out, no way to reach any other tab, which is what turned a repairable backend gap into a build the captain could do nothing with.
The separate branch that owned it landed the same day, and the rule is `apps/app/src/way-out.ts`: signing out is the floor under every surface the app draws in place of the four destinations.
`docs/design-requests/2026-09-13-a-failure-screen-is-never-a-dead-end.md` is where it was asked.

**Nothing reminds anybody to run `pnpm db:drift`**, which was already true when `docs/development-database-behind-2026-08-22.md` said it in one line, and is why the count of occurrences is three rather than one.
The cheapest thing that would change it is a scheduled run on this machine, which already holds the credential, reporting where somebody reads it, rather than a step in `ci.yml`, whose no-secret property is worth keeping.
