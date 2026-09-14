# Trellis

Trellis is an AI assisted Garden management application for users who want to start a garden and have no knowledge on how to or where to start. It uses your geolocation, weather, and other data to determine what are the best crops to get started.

## Running it

A new machine starts here.

```
./scripts/dev-setup.sh
```

That walkthrough checks the tools you need, proves the engine runs, and collects the accounts and keys the phone app will want.
It never asks for anything twice, so it is safe to run again, and `./scripts/dev-setup.sh --check` reports what is already in place without changing anything.

Values you give it are saved to a local file that is never committed.

## The design system

The workspace package `packages/design-tokens`.

It is one hand-maintained module, `packages/design-tokens/src/index.ts`, so a colour, a spacing step, a type step, a line weight or a duration is read from there.
Nothing about it is generated, so a new value is added by editing that file.
A figure that belongs to one component lives beside that component instead, as a named constant.

## Migrations

The schema is `supabase/migrations`, applied to the hosted project with the [Supabase CLI](https://supabase.com/docs/guides/cli) (2.115.0 or later) from the repository root.
`SUPABASE_DB_PASSWORD` is the database password from the Supabase dashboard, under Project Settings, Database; `.env` holds it under that name, so export it before the push rather than passing `--password`.
The project reference is `SUPABASE_PROJECT_REF` in the same file.

```
supabase link --project-ref <ref>   # once per machine; writes only under supabase/.temp, which is not committed
supabase db push --dry-run          # says which migrations would be applied and applies nothing
supabase db push                    # applies every migration the project lacks, in version order
supabase migration list --linked    # the ledger: which versions the repository and the project each hold
```

`db push` refuses a project that holds versions the repository does not, and records a migration only after every statement in it has succeeded.
An applied migration is never edited; the one exception is the regenerated `0001_enums.sql`, whose new labels reach an already migrated project through the numbered `_enum_catchup.sql` migrations beside it.
When the ledger is level but the schema is in doubt, `supabase db diff --linked` is the manual check; it needs Docker and is documented as unreliable on `security_invoker` views, which `task_view` is.

## Where the decisions live

[AGENTS.md](AGENTS.md) carries the working notes: the commands, where the data lives, and the handful of rules that everything else rests on.

`main` is the trunk and the only long-lived branch, so a pull request goes there and a merge into it is the release.

The free plan of the weather service, [Open-Meteo](https://open-meteo.com/), is for non-commercial use only, which is a gate on releasing rather than a preference; the [licensing note](docs/licensing.md) has the detail.
The closed vocabularies the whole system shares are declared in one place and generated from there, so a new value follows [its own short procedure](docs/enum-extension.md) rather than being typed in by hand.

The outside tools Trellis leans on are:

- [Expo](https://expo.dev/) for the phone app
- [Supabase](https://supabase.com/) for the database and sign-in
- [Inngest](https://www.inngest.com/) for the daily pass over each garden
- [Vercel AI Gateway](https://vercel.com/ai-gateway) so a model can be swapped without touching the code
