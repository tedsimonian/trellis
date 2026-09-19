# Trellis

Trellis is an AI assisted Garden management application for users who want to start a garden and have no knowledge on how to or where to start. It uses your geolocation, weather, and other data to determine what are the best crops to get started.

## Running it

A new machine needs these before anything here runs:

- Node 22.12 or newer, and pnpm 11, which the `packageManager` field pins.
- `git`, `curl`, `unzip`, `npm` and the GitHub CLI.
- An Expo account and the EAS command line tool (`npm install -g eas-cli`), for the phone app.
- Android platform-tools, for `adb`, and an Android phone to install the build on.
- A Supabase project and the [Supabase CLI](https://supabase.com/docs/guides/cli), for the database and sign-in.
- `fallow`, the audit tool the gate's first step runs. CI pins version 3.10.0 in `.github/workflows/ci.yml`, so a local install should be that version too.
- A Vercel AI Gateway key, so a model can be swapped without touching the code.
- An Inngest account, for the daily pass over each garden.
- A Google Cloud project with a web sign-in client, and later an Android one keyed to the app's signing fingerprint.

`.env` at the repository root holds the values: the Supabase project reference, address, publishable key, secret key and database password, the Expo access token, the Google web client id and secret, the AI gateway key and the two Inngest keys. It is never committed. `.env.example` is the template beside it, so a new machine copies that file to `.env` and fills each value in.

```
pnpm install
pnpm gate
```

`pnpm gate` is the check the pull request has to pass: the fallow audit, the dead-export check, the crop data validation, the card copy fit, the generated artefacts, the import cycles, the typecheck, the lint and the formatting, in that order.

The fallow audit is scoped to the files that differ from the base branch and only fails on a finding that change introduces, so it looks at nothing only when nothing differs from the base. Its thresholds are the fallow defaults on purpose: `decisions/0004-the-complexity-gate-is-already-tight.md` counted every function in the repo and says why nothing was tightened. What it refuses in practice is any change that takes a function to four branches, whether it writes the function or adds a branch to an existing one.

The dead-export check is `tools/dead-exports.ts`. Most packages publish themselves through `src/index.ts`, and most of those use `export *`. fallow reads a module behind a star as published surface, so it cannot report anything there as dead. The check names a symbol exported from a hand-written file under `apps/*/src` or `packages/*/src`, generated files aside, whose name appears nowhere outside the file that declares it. Delete it, or, if it is public surface waiting on a caller, name it in the package README. It does not catch an export that only its own file uses; that is a narrower fault and fixing it is dropping the `export` keyword, not deleting the code.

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

[AGENTS.md](AGENTS.md) carries the working notes: where things are, how a change moves through the gate, and the handful of rules that everything else rests on. It names no commands, because `package.json` already lists every one.

[GLOSSARY.md](GLOSSARY.md) carries the words this codebase uses in a way you would not guess, each one naming the module that owns it.

[TIERS.md](TIERS.md) is generated, not written: it carries the tier of every package, counted from the dependencies each `package.json` declares, and `pnpm generate:check` fails when the file and those dependencies disagree. `tools/tiers/README.md` says why.

`decisions/` carries the decision records, numbered. A record is written by the grilling session that makes the decision, and it says what was chosen, what it rules out, and what was refused along the way.

`main` is the trunk and the only long-lived branch, so a pull request goes there and a merge into it is the release.

The free plan of the weather service, [Open-Meteo](https://open-meteo.com/), is for non-commercial use only, which is a gate on releasing rather than a preference; the [licensing note](docs/licensing.md) has the detail.
The closed vocabularies the whole system shares are declared in one place and generated from there, so a new value follows [its own short procedure](docs/enum-extension.md) rather than being typed in by hand.

The outside tools Trellis leans on are:

- [Expo](https://expo.dev/) for the phone app
- [Supabase](https://supabase.com/) for the database and sign-in
- [Inngest](https://www.inngest.com/) for the daily pass over each garden
- [Vercel AI Gateway](https://vercel.com/ai-gateway) so a model can be swapped without touching the code
