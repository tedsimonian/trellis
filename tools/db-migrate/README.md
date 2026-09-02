# How a hosted database gets this repository's schema

`pnpm db:migrate --environment <name>` applies `supabase/migrations` to one hosted Supabase project, in version order, and then asks the project what it holds to prove it.

The version is the digits a migration filename opens with, which is not the same as the filename once a version has five digits.
`byMigrationOrder` in `packages/db/src/migrations.ts` is the one comparator, so this command, `pnpm db:drift` and `pnpm db:verify` cannot disagree with the Supabase CLI about which migration runs first.

It is the other half of `pnpm db:drift`, which says whether a project is behind and repairs nothing.

## Why it exists

A migration reaches a hosted project only because a person decided to run it, and until this command there was no record anywhere of how that was done.
Not a script, not a document, not a `supabase/config.toml`.
The knowledge lived in whoever had last done it.

The second Supabase project, since deleted, was created on 13 August 2026 and no migration was ever applied to it.
The scheduler's production deployment was pointed at it that same evening, and every hourly run died on its first read for six days, about 85 firings of each of two jobs.
Nothing in the repository could have caught that, because nothing in the repository knew how the schema was meant to get there.

So this command is the answer to "how does one catch up", written down and runnable, rather than remembered.

## Running it

```
pnpm db:migrate --environment production --dry-run
pnpm db:migrate --environment production
```

| Flag                         | What it does                                                                  |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `--environment`              | `development` or `production`. Required: a write has no default and no sweep. |
| `--dry-run`                  | Says what would be applied and applies nothing.                               |
| `--expect-project-ref <ref>` | Refuses the run unless the environment file names that project.               |

The environment names the file the project is read out of, which is the same two files `pnpm db:drift`, `apps/app/build-env.ts` and `tools/crop-publish` read.
Both files name one project, read on 2 September 2026, which AGENTS.md names under "One database", so either environment reaches the same live database and naming `production` is not a way to aim somewhere a mistake would be cheap.
**A run whose project is provably not there is refused before anything is read and long before anything is written**, by `refuseAProjectThatIsGone` in `@trellis/config`, and the refusal names the reference and the file it came from.
Neither file names such a project today; one did, between 31 August and 2 September 2026, which is what that guard was built for.
A lookup that could not be made is not that: a resolver that timed out, a machine with no network and a check that failed all carry on with a warning, because refusing on absence of proof would take this command away from anybody working off the network.
The separation is real for the app as well, because `apps/app/build-env.ts` reads `.env.production` on its own with nothing merged under it.
Two names come out of it, `SUPABASE_PROJECT_REF` and `SUPABASE_DB_PASSWORD`, and `tools/db-drift/src/target.ts` is the one reader of both.

There is no default and no sweep, deliberately.
`pnpm db:drift` sweeps every environment file because asking is free, and a file left out of a sweep is the failure it exists to catch.
Its shape is per environment file rather than per project, so it asks each file's own project and reports each answer.
This one writes, so the project being changed has to be a thing the person running it typed.

## What a run does

1. Refuses if it is running on a continuous integration runner.
2. Reads the project out of the environment file, and refuses if `--expect-project-ref` names a different one.
3. Links a throwaway directory to that project.
4. Asks the project which versions it has applied, and compares that against `supabase/migrations`.
5. Stops there if the project is level, or if `--dry-run`.
6. Copies the migrations into the linked directory and runs `supabase db push`.
7. Asks the project again, over the same connection, and fails unless every migration this repository holds is now applied to it.

Step 7 is the point.
A push reporting success says what the write believed; asking again says what the project holds, and it is the same reader `pnpm db:drift` uses, so the two commands can never disagree about where a project stands.

It refuses to apply anything to a project that holds a version this repository does not.
That project is not an older copy of this schema, so catching it up is not what it needs, and what it does need is a person looking at it.

## How it reaches the project

Everything about the connection is `tools/db-drift/src/supabase-cli.ts`, shared rather than solved twice.
Two properties of it matter here.

**It links in a throwaway directory, never in the repository.**
`db.<ref>.supabase.co` resolves to IPv6 only and this machine has no IPv6 route, so the connection that works is the pooler's, and `supabase link` reads the pooler's address from Supabase rather than guessing its region.
The directory is made under the system temporary directory and deleted when the run ends.

That is also why there is no `supabase/config.toml` in this repository, which is a decision rather than an omission.
A config file is what would let `supabase link` and `supabase db push` be run in the repository directory, and a repository directory linked to a project carries the memory of which project that was.
"Whichever one I looked at last" is not a safe default for a command that writes to a live database, and read on 1 September 2026 the database `--environment development` writes to is the one every installed build reads.
Naming the environment on every run costs one flag and removes that whole class of mistake.

**The password goes in the environment, never on the command line.**
An argument vector is readable from the process table by anything running as this user.
Anything the CLI prints back has the password taken out of it before it reaches a terminal.

## What it does not do

**It does not run in continuous integration, and it refuses to.**
It reads the database password, and `.github/workflows/ci.yml` is deliberately built to need no service and no credential.
The refusal is `refuseInContinuousIntegration` in `tools/db-drift/src/run.ts`, a guard in code rather than a note in a document.

**Nothing runs it for you.**
There is no scheduled job, no release hook and no reminder.
It is a command a person runs, on a machine that has the environment files, when `pnpm db:drift` has told them a project is behind.

**It does not know what code is deployed against the project.**
A migration that changes the shape of a column is safe in one order only: deploy the code that reads the new shape first, then apply the migration to that environment.
An older deployment reading a migrated project dies on its first read, because every row schema in `apps/engine` is parsed by `readRows` and it throws on a row it does not recognise, which is the same failure this command was written for with the migration ahead of the code rather than behind it.
Nothing here checks it, so the order is a thing the person running this has to know.
`0035_the_units_a_gardener_chose.sql` is the first migration it applies to, and `docs/units-reach-the-account-2026-08-22.md` says what that one nulls and which two schemas read it.

**It does not roll anything back.**
`supabase db push` applies forward and this adds nothing to that.
A migration that fails leaves the ones before it applied, which is what the project's own `supabase_migrations.schema_migrations` will then say, and the run fails saying so.
