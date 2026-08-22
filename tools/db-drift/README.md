# Is a hosted database behind its migrations?

`pnpm db:drift` asks each hosted Supabase project which migrations it has applied, and compares that against the files in `supabase/migrations`.

It reports and it repairs nothing.

## Why it exists

A migration reaches a hosted project only because a person decided to run it.
Nothing in the repository applies one and, until this command, nothing anywhere asked whether it had happened.

That failed twice in six days in August 2026.
The second time left two merged pull requests inert for four days: the app called a function the hosted project had never heard of, the write failed silently, and every local check stayed green the whole time, because every local check runs the migrations against an in-process PostgreSQL that always has them.

So this is the check that closes the gap between "the migration is in the repository" and "the migration is in the database".

## Running it

```
pnpm db:drift                            # both hosted projects
pnpm db:drift --environment development
pnpm db:drift --environment production
```

It exits non-zero when a project is behind, so it can be wired into something later without being rewritten.

## What it covers

Both hosted projects, one per environment file.

| Environment   | File at the repository root | Project                                       |
| ------------- | --------------------------- | --------------------------------------------- |
| `development` | `.env`                      | The one `develop` builds and the phone reads. |
| `production`  | `.env.production`           | The one `main` builds against.                |

The file is the whole separation between the two, which is the same rule `apps/app/build-env.ts` and `tools/crop-publish` keep.
Nothing from the shell is merged over it: one run reads both files, and a single exported `SUPABASE_PROJECT_REF` would quietly point both checks at one project and report the same answer twice.

Two names are read out of each file, `SUPABASE_PROJECT_REF` and `SUPABASE_DB_PASSWORD`.
`SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_URL` are read only if they are there, and only to be checked against the reference: a file naming one project in its reference and another in its address would have this command report confidently about the wrong database.

A file that names no project at all is reported as not checked and the run carries on, because an absent `.env.production` is the ordinary state of a fresh worktree.
A file that names a project and gets some part of it wrong stops the run wherever it is found.

## How it asks

`supabase migration list --linked` is the whole of the answer, in one call.
Everything about reaching a hosted project lives in `src/supabase-cli.ts` and is shared with `pnpm db:migrate`, so the two commands can never disagree about which project they mean or how they got to it.
The project's own `supabase_migrations.schema_migrations` is the only record of what was really run against it, so it is asked rather than inferred; probing for a function that a migration declares tests one symptom of being behind rather than the fact.

Two things about that call are worth knowing.

**It links in a throwaway directory, never in the repository.**
`db.<ref>.supabase.co` resolves to IPv6 only and this machine has no IPv6 route, so the connection that works is the pooler's, and the pooler's address carries a region this command would otherwise have to guess.
`supabase link` reads it from Supabase instead.
Linking inside `supabase/` would leave one of the two projects marked as the linked one, and the next person reaching for `supabase db push` would push at whichever project this command happened to look at last.
The directory is made under the system temporary directory and deleted when the call ends.

**The password goes in the environment, never on the command line.**
An argument vector is readable from the process table by anything running as this user.
Anything the CLI prints back has the password taken out of it before it reaches a terminal, whether or not the CLI would have quoted it.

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
The two places it would be hooked in are a scheduled job on a machine that already holds the credential, and the release step that merges `develop` into `main`; neither is built here.

## What each result means

| Line                 | What it says                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------- |
| `level`              | The project has every migration this repository holds.                                        |
| `BEHIND`             | Named migrations have never been applied to it, or it holds versions this repository has not. |
| `not checked`        | No project is recorded for that environment on this machine.                                  |
| `could not be asked` | A project is recorded and the call to it failed. This fails the run too.                      |

A project that could not be asked and a project with nothing applied are deliberately different answers.
The Supabase CLI reports a refused connection on standard output in the same place it reports a list, so reading one as the other would report the most alarming possible drift for what is really a wrong password.
