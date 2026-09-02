# Is a hosted database behind its migrations?

`pnpm db:drift` asks each hosted Supabase project two things and compares both against `supabase/migrations`.

**Which migration versions it has applied**, which is the ledger question.
**What its schema actually holds**, which is the question two agreeing ledgers cannot answer.

It reports and it repairs nothing.

## Why it exists

A migration reaches a hosted project only because a person decided to run it.
Nothing in the repository applies one and, until this command, nothing anywhere asked whether it had happened.

That failed twice in six days in August 2026.
The second time left two merged pull requests inert for four days: the app called a function the hosted project had never heard of, the write failed silently, and every local check stayed green the whole time, because every local check runs the migrations against an in-process PostgreSQL that always has them.

So this is the check that closes the gap between "the migration is in the repository" and "the migration is in the database".

## Why the ledger alone was not enough

A ledger records a version number, not a schema.
So a migration file that is rewritten after a project has applied it leaves that project short of everything the rewrite added, with its ledger still reading as current.

`supabase/migrations/0001_enums.sql` is generated, and `pnpm enums:generate` rewrites it in place whenever the enumeration catalogue grows.
The development project recorded it as applied in July 2026 and has never been able to receive anything added to it since.
On 22 August 2026 that was eight Postgres types, and `pnpm db:drift` reported the project as holding every migration the repository does.

The schema question is what closes that.
`docs/development-database-behind-2026-08-22.md` is the measurement it was built from.

## Running it

```
pnpm db:drift                            # one run per environment file
pnpm db:drift --environment development
pnpm db:drift --environment production
```

It exits non-zero when a project is behind, so it can be wired into something later without being rewritten.

## What it covers

One environment file each, and whatever hosted project that file names behind it.

| Environment   | File at the repository root | Project                                                           |
| ------------- | --------------------------- | ----------------------------------------------------------------- |
| `development` | `.env`                      | What a local run reads, and what all three EAS environments name. |
| `production`  | `.env.production`           | What `apps/app/build-env.ts` reads for a production build.        |

**Both files name one project, read on 2 September 2026**, which AGENTS.md names under "One database"; nothing here restates the reference.
So a sweep asks that one database twice and reports the same answer under two headings, and that is the honest state rather than a fault.
A project a name server says does not exist is reported as `not there` rather than as `could not be asked`, and the two are kept apart because they are different claims: being unreachable invites another try, and there is nothing there to try again.
A lookup that could not be made leaves the project asked exactly as it was asked before, with a warning, because only proof of absence is proof.
The file is what a run is keyed on rather than the project, which is the same per-file shape `apps/app/build-env.ts` and `tools/crop-publish` read their own values through, and it is what would show the two files disagreeing again, as they did between 31 August and 2 September 2026 when `.env.production` still named a project that had been deleted.
Nothing from the shell is merged over it: one run reads both files, and a single exported `SUPABASE_PROJECT_REF` would point both checks at whatever that variable said rather than at what each file says, which is the one way this command could report confidently about a project neither file names.

Two names are read out of each file, `SUPABASE_PROJECT_REF` and `SUPABASE_DB_PASSWORD`.
`SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_URL` are read only if they are there, and only to be checked against the reference: a file naming one project in its reference and another in its address would have this command report confidently about the wrong database.

A file that names no project at all is reported as not checked and the run carries on, because an absent `.env.production` is the ordinary state of a fresh worktree.
A file that names a project and gets some part of it wrong stops the run wherever it is found.

## How it asks the ledger question

`supabase migration list --linked` is the whole of the answer, in one call.
Everything about reaching a hosted project lives in `src/supabase-cli.ts` and is shared with `pnpm db:migrate`, so the two commands can never disagree about which project they mean or how they got to it.
The project's own `supabase_migrations.schema_migrations` is the only record of what was really run against it, so it is asked rather than inferred; probing for a function that a migration declares tests one symptom of being behind rather than the fact.

Two things about that call are worth knowing.

**It links in a throwaway directory, never in the repository.**
`db.<ref>.supabase.co` resolves to IPv6 only and this machine has no IPv6 route, so the connection that works is the pooler's, and the pooler's address carries a region this command would otherwise have to guess.
`supabase link` reads it from Supabase instead.
Linking inside `supabase/` would leave the repository marked as linked to a project, and the next person reaching for `supabase db push` would push at whichever one this command happened to look at last rather than at the one they meant.
The directory is made under the system temporary directory and deleted when the call ends.

**The password goes in the environment, never on the command line.**
An argument vector is readable from the process table by anything running as this user.
Anything the CLI prints back has the password taken out of it before it reaches a terminal, whether or not the CLI would have quoted it.

## How it asks the schema question

Three steps, all of them read-only.

**The repository's own migrations are applied to an in-process PostgreSQL.**
That is PGlite, the same database `pnpm db:verify` builds, with the same test-only `auth.uid()` shim in front of it.
A description of what a migration does would be a second definition to keep in step, and the migrations themselves are the only honest answer to what they produce.

**The same questions are put to that database and to the hosted project.**
`packages/db/src/schema.ts` holds them, one list rather than two, for the reason `src/supabase-cli.ts` is one module: a second copy is a second chance to ask two different questions and call the difference drift.
There are fourteen, covering enum labels and their order, tables, views and sequences, which views run with the rights of whoever queried them, row level security, columns, constraints, indexes, functions and their bodies, policies, triggers, and privileges on both tables and functions.
View rights is a question of its own rather than a line on the relations question, because holding every view the migrations create and running each of them as its invoker are two different facts and only the first was ever stated.
A view left running as its owner reads the table under it with the owner's rights, so it hands out rows its reader could not have read for itself; `packages/db/src/reachable-through-a-view.ts` is the sweep that measures that, and `supabase/migrations/0048_a_view_obeys_the_policies_under_it.sql` is what closed it here.
Each answers in one text column called `fact`, one row per fact, so comparing two schemas costs a set difference over strings, the difference is already the line a person reads, and no driver's idea of how to hand back a `name[]` or a `bool` can make two identical databases look different.
That last one is not hypothetical: a first attempt reported all 65 enum types as drifted for exactly that reason.

**The project's own record of what it ran is read.**
`supabase_migrations.schema_migrations` carries a `statements` column beside the version, and until this check nothing read it.
It is the only record of the SQL a project actually applied, so comparing it against the file names the rewritten migration that explains the missing facts.
Both sides go through one reader in `src/sql-statements.ts`, which drops comments and collapses whitespace, because the CLI stores each statement without its trailing semicolon and a raw comparison would report every migration ever applied as different.
Reading it is an answer of its own, because the record explains a gap and is never the gap: a record that could not be read says so out loud and leaves the comparison beside it standing, so a gap nothing can explain still fails the run.

The connection is the pooler address `supabase link` has already resolved, read from what the CLI wrote for itself, with the same password and no more trust than `pnpm db:migrate` already carries.
The session is opened `default_transaction_read_only`, so a statement that tried to write would be refused by the database rather than by a convention.

## What the schema question reports

**Only what a project lacks, never what it holds in addition, with one deliberate exception.**
A hosted Supabase project holds a great deal in addition, all of it the platform's own: row level security switched on by an event trigger, and every privilege on every table granted to three roles by default privileges.
None of that makes a project behind this repository, and reporting all of it would turn the check into several hundred lines that are true the day it is written and true for ever after, which is another way of saying nobody reads them.
`docs/hosted-schema-drift.md` records what those extras are, because they are worth knowing and they are not drift.

**The exception is row level security switched on where the migrations do not state it, and it is reported without failing the run.**
An addition that takes a table away from every role with no policy on it breaks an app exactly as thoroughly as a missing object does, and only one of those two was visible until `0047_a_reference_table_every_signed_in_gardener_can_read.sql`.
`packages/db/src/schema.ts` argues it where the question is asked, and says why it is reported rather than failed.

**A difference no additive statement could close is reported and does not fail the run.**
`ALTER TYPE ... ADD VALUE` places a new label anywhere and moves nothing that is already there, so a project whose enum labels are all present in another order cannot be brought into line by any migration this repository could write.
`plant_archetype` on the development project is that case.
A gate that cannot be made green is a gate that gets ignored.

**It is judged per type, never per question.**
A type a project does not hold at all lacks its order along with its labels, and one `CREATE TYPE` states both, so that order is reported as something a migration closes rather than as something nothing can.
`late_sowing_habit` on the development project is that case, and so is every enum type this repository will ever add.
Reading the whole question as stuck would put the ordinary case under the heading a reader is told to stop trying to fix.

**A schema that could not be asked about is not a failure of its own.**
The ledger answer beside it still stands, and the run says out loud that the schema was not compared rather than implying it was.
Saying less is not the same as being wrong.

## What it does not do

**It does not apply anything.**
Applying a migration writes to a live project and that stays a deliberate act.
`pnpm db:migrate --environment <name>` is that act, and `tools/db-migrate/README.md` says what it does; the two are separate commands because reporting and repairing are separate decisions.
What this one does is make the answer to "did somebody remember?" cost one command instead of an incident.

**It does not run in continuous integration, and it refuses to.**
It reads the database password, and `.github/workflows/ci.yml` is deliberately built to need no service and no credential.
The refusal is a guard in `src/run.ts` rather than a note in a document, for the same reason `.env` is two files rather than one file with a rule about it.

**Nobody is reminded to run it.**
It is a command a person runs.
The two places it would be hooked in are a scheduled job on a machine that already holds the credential, and whatever runs when a pull request merges into `main`; neither is built here.

## What each result means

| Line                         | What it says                                                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `level`                      | The project has every migration this repository holds.                                                                                                                                                                 |
| `BEHIND`                     | Named migrations have never been applied to it, or it holds versions this repository has not.                                                                                                                          |
| `Its schema lacks`           | How many facts the project does not hold, counting the block under it and the `It also differs` block together. It fails the run where a migration could add one of them, and not where the only gap is the one below. |
| `It also differs`            | A difference no additive statement could close. Reported, and it does not fail the run.                                                                                                                                |
| `It also holds restrictions` | Row level security switched on where the migrations do not state it, which takes a table away from every role with no policy on it. Reported, and it does not fail the run.                                            |
| `was not compared`           | The schema could not be asked about. The ledger answer beside it still stands.                                                                                                                                         |
| `could not be read`          | The project's own record of the SQL it ran was unavailable, so nothing here names the rewritten migration a missing fact went with. Whatever was measured still stands.                                                |
| `not checked`                | No project is recorded for that environment on this machine.                                                                                                                                                           |
| `could not be asked`         | A project is recorded and the call to it failed. This fails the run too.                                                                                                                                               |

A project that could not be asked and a project with nothing applied are deliberately different answers.
The Supabase CLI reports a refused connection on standard output in the same place it reports a list, so reading one as the other would report the most alarming possible drift for what is really a wrong password.
