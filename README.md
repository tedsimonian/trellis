# Trellis

Trellis tells one gardener what to do in their own garden this week, from curated crop data and real local weather.
The person using it does the gardening and makes the choices.
Trellis does the horticultural research so they never have to.

Nothing it says is invented.
Every figure in every instruction comes from a curated crop record with three independent references behind it, and every date comes from thirty years of weather history for the gardener's own patch of ground.
Where it does not know something, it says so instead of guessing.

## What exists today, and what does not

Today the growing brain works, and you can watch it think.

- The crop data, curated by hand, with references behind every claim and a validator that refuses a record without them.
- The growing rules, which turn a crop record and a local forecast into a dated instruction, and which say out loud what they held back and why.
- The shape of the database, along with a checker that proves the rules it enforces still hold.
- A season simulator you can run from a terminal, which plays a whole season out of archived weather so the same day always gives the same answer.
- The phone app, which signs you in with your Google account, asks five questions about where you grow, lets you choose what to plant, and then opens on four tabs: today's tasks, your own beds and what is growing in them, the diary the season files itself into, and your account.

Not yet:

- Nothing has run on a schedule yet. The service that would wake every hour and plan each garden at five in its own morning is written and deployed, and it has produced nothing: no garden has been planned by it and no model call has been made through it.
- So the model layer has not spoken to anybody either. It is written, and it may only strike out a job the growing rules proposed or pick which of Trellis's own sentences says why the weather makes a job worth doing now, and it writes no words of its own at all; it only ever runs inside that service.
- The phone does not read what the service would plan. It works your first season out on the handset when you finish answering, and the two halves are joined by the slice that has the app read its tasks from the database.

## Running it

A new machine starts here.

```
./scripts/dev-setup.sh
```

That walkthrough checks the tools you need, proves the engine runs, and collects the accounts and keys the phone app will want.
It never asks for anything twice, so it is safe to run again, and `./scripts/dev-setup.sh --check` reports what is already in place without changing anything.
Values you give it are saved to a local file that is never committed.

Then a real garden on a real day:

```
pnpm install
pnpm simulate --space fixtures/minneapolis-raised-bed.yaml --date 2027-04-15
```

You get that day's tasks for a raised bed in Minneapolis, each one naming the crop and the condition it came from, followed by everything the engine decided **not** to say and the reason.

The rest of the commands, for curating a crop, deriving a location's frost dates, recording weather or checking the database, are listed with the contributor notes in [AGENTS.md](AGENTS.md).

## The design system

**The design system is the source of truth for anything a user sees.**
Components, interactions, tokens, copy voice, spacing, colour, states, screens.
It is not a reference and it is not an inspiration.

Nobody invents a component, a colour, a spacing step or a piece of product voice that the system does not already define.
Where a genuine need is not covered, the system gets extended on purpose: name the addition, define its tokens, say why the existing components could not do the job, and take it back into the system.
A quiet one-off is the exact failure the system exists to prevent.

The system is kept in two places, and it is worth knowing which holds what before you go hunting.

Its measurable half is in this repository, as the workspace package `packages/design-tokens`.
That is the token document and the sunlight measurements copied out of the design project byte for byte, plus the typed modules the app imports, so a colour, a spacing step, a type step, a line weight or a duration is read from there and never retyped.
`pnpm design:check` proves those five generated files still agree with one another, offline and with no credential, which is the failure a hand edit produces.
`pnpm design:pull` regenerates them, and only firstmate pulls a fresh token file out of the design project.

Everything the system states in words or pictures is still held in that design workspace: the component cards, the screen and scenario cards, the foundation cards the tokens were drawn from, and the copy voice.
Only the handful the visual harness compares the app against is vendored here, under `tools/visual-harness/cards/` and refreshed by `pnpm cards:pull`, so read one of those where it answers the question and ask for the card everywhere else rather than approximating what it says.

## Where the decisions live

[AGENTS.md](AGENTS.md) carries the working notes: the commands, where the data lives, and the handful of rules that everything else rests on.

`main` is the trunk and the only long-lived branch, so a pull request goes there and a merge into it is the release.
There were two branches and a release procedure between them until 31 August 2026; the second was merged into `main` and deleted that day, and [Branches and environments](AGENTS.md#branches-and-environments) is what replaced the pair.

Two of those rules are worth knowing before you touch anything.
The free plan of the weather service, [Open-Meteo](https://open-meteo.com/), is for non-commercial use only, which is a gate on releasing rather than a preference; the [licensing note](docs/licensing.md) has the detail.
The closed vocabularies the whole system shares are declared in one place and generated from there, so a new value follows [its own short procedure](docs/enum-extension.md) rather than being typed in by hand.

The outside tools Trellis leans on are [Expo](https://expo.dev/) for the phone app, [Supabase](https://supabase.com/) for the database and sign-in, [Inngest](https://www.inngest.com/) for the daily pass over each garden, the [Vercel AI Gateway](https://vercel.com/ai-gateway) so a model can be swapped without touching the code, and [Maestro](https://maestro.dev/) for testing on a real phone.
Four of them are doing work today: the app runs on a phone and signs a gardener in against a real project, and since 31 August 2026 the daily pass and the daily message run every hour against that same project, reviewing each batch of work through the gateway as they go.
The gateway key is deliberately kept out of the phone's bundle, because anything that costs money is called from the server rather than from a handset.
The Maestro flows are written and are started by hand, because running them on every change needs a paid plan the project is not on.
New builds of the phone app are started by a merge to `main`, since 31 August 2026.
A build spends credit on the Expo account, so the pipeline fingerprints the native project first and spends one only when that has moved; a change that is JavaScript alone reaches installed apps as an over-the-air update instead.
The contributor notes carry the shape and the one command that starts a run by hand.
