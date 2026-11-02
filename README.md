# Trellis

Trellis tells a gardener what to do in their garden today.

It is for someone who wants to grow food and does not know where to start. It takes where you are, what you are growing in, and the weather above it, and each day gives a short list of the few things to do today: sow this, water that, cover the bed tonight. The rest of the season can be looked at, but nothing in it asks for an answer before its day. `decisions/0043` says why the day is a list.

## What is in here

A phone app and a server, over a set of shared packages and a body of curated data, in one pnpm workspace. Everything is private; nothing is published.

`apps/app` is the phone app, Expo and Android only. `apps/engine` runs the daily pass: once a day, for each garden, it decides what to ask and sends one message. The judgment it runs lives in `packages/task-engine` and the shared vocabulary in `packages/domain`; the rest of `packages/` holds the crop records, the long-run climate, the forecast, the model layer and the database. Nothing under `tools/` reaches a phone — those are the generators, the offline simulator and the publisher. `data/` holds the curated crops, the closed vocabularies, the climate cells and the fixtures, and `supabase/migrations` is the schema.

`pnpm-workspace.yaml` has the globs the workspaces come from, and each workspace has its own README saying what it holds and how to run it. Read the workspace README before the workspace.

## Running it

A new machine needs these before anything here runs:

- Node 22.12 or newer, and pnpm 11, which the `packageManager` field pins.
- `git`, `curl`, `unzip`, `npm` and the GitHub CLI.
- An Expo account and the EAS command line tool (`npm install -g eas-cli`), for the phone app.
- Android platform-tools, for `adb`, and an Android phone to install the build on.
- A Supabase project and the [Supabase CLI](https://supabase.com/docs/guides/cli), for the database and sign-in.
- `fallow`, the audit tool the gate's first step runs. CI pins version 3.10.0 in `.github/workflows/ci.yml`, so a local install should be that version too.
- A Vercel AI Gateway key, for the model layer and its probes. The daily pass does not call a model (`decisions/0052`).
- An Inngest account, for the daily pass over each garden.
- A Google Cloud project with a web sign-in client, and later an Android one keyed to the app's signing fingerprint.

`.env` at the repository root holds the values. `.env.example` is the template beside it, so a new machine copies that file to `.env` and fills each value in. `.env` is never committed, and `.vercelignore` is the only thing keeping it out of a deploy.

```
pnpm install
pnpm gate
```

`pnpm gate` is the check a set of features has to pass before it goes to `main`: the fallow audit, the dead-export check, the dead-pointer check, the crop data validation, the card copy fit, the generated artefacts, the import cycles and the phone app's directory shape, the typecheck, the lint, the formatting and the tests, in that order. About a minute and a half.

Two of those steps surprise people. The fallow audit only fails on a finding the change itself introduces, at the fallow defaults; `decisions/0004` counted every function in the repo and says why nothing was tightened, and `decisions/0007` says why `tools/audit/README.md` runs it over a rename-detected diff. And the dead-export check exists because most packages publish through `export *`, which fallow reads as published surface and so can never call dead: `tools/dead-exports/README.md` names a symbol nothing outside its own file mentions, and naming it in the package README is how a package says an export is surface waiting on a caller.

## The phone check

The gate runs offline against committed data, so no step in it touches a phone. After an `internal` build — `apps/app/README.md` has how to make one — a maintainer checks by hand that it installs, that sign-in works, that a garden opens, that the day loads, and that there is no fingerprint mismatch, no missing environment value and no API error. Nothing automates this, and a release that skips it has not been checked.

## The design system

Every value a gardener sees comes from `packages/design-tokens`, one hand-maintained module that nothing generates. A figure belonging to a single component lives beside that component instead, as a named constant. Its README has the groups.

## Migrations

The schema is `supabase/migrations`, applied to the hosted project with the Supabase CLI from the repository root. `packages/db/README.md` has the commands, the rule about editing an applied migration and its exceptions, and what to do when the ledger and the schema disagree.

## The weather service

The free plan of [Open-Meteo](https://open-meteo.com/) is for non-commercial use only. That is a gate on releasing rather than a preference: no public release and no paying user is allowed on it, and it is not satisfiable by attribution or by lower volume. A commercial release needs a paid plan.

The paid plan is also what a finer frost forecast would need, and the code to fetch it is not written. The probability is the share of four national models below freezing, so it can only ever be nought, a quarter, a half, three quarters or one, and the `watch` band is unreachable: a gardener sees three bands where an ensemble reading would give four. `TRELLIS_FROST_PROVIDER=ensemble` is refused at load until that fetch exists, because it would only regrade the same four models on the ensemble bands and stop raising the frost card. `decisions/0006`.

## Where the decisions live

[AGENTS.md](AGENTS.md) carries the working notes: where things are, how a change moves through the gate and out to GitHub, the house rules, and the invariants the gate cannot see. Read it before changing anything. The most surprising of those rules: the default number of comments in this codebase is none.

[GLOSSARY.md](GLOSSARY.md) carries the words this codebase uses in a way you would not guess, each one naming the module that owns it.

[TIERS.md](TIERS.md) is generated, not written: it carries the tier of every package, counted from the dependencies each `package.json` declares, and `pnpm generate:check` fails when the file and those dependencies disagree. `tools/tiers/README.md` says why.

`decisions/` carries the decision records, numbered. A record is written by the grilling session that makes the decision, and it says what was chosen, what it rules out, and what was refused along the way. [decisions/README.md](decisions/README.md) is generated: it lists every record and marks the ones a later record changed, and `pnpm generate:check` fails when it drifts. `tools/decisions/README.md` says how.

`main` is the trunk and the only long-lived branch, so a pull request goes there and a merge into it is the release. No merge builds anything, though: every build is a command somebody types, `apps/app/README.md` has them, and `decisions/0014` says why.

The closed vocabularies the whole system shares are declared once under `data/enums/` and generated from there, so a new value follows the procedure in `tools/codegen/README.md` rather than being typed in by hand.

The outside tools Trellis leans on are:

- [Expo](https://expo.dev/) for the phone app
- [Supabase](https://supabase.com/) for the database and sign-in
- [Inngest](https://www.inngest.com/) for the daily pass over each garden
- [Vercel AI Gateway](https://vercel.com/ai-gateway) so a model can be swapped without touching the code
