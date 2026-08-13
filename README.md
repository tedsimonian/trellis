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

Not yet:

- The phone app is being built right now, and so far it only signs you in with your Google account; it shows no gardens and no tasks yet.
- Nothing runs on a schedule, so today's advice only appears when you ask for it.
- There is no writing assistant yet, so the wording you see is assembled from the crop data rather than composed.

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

Two things are worth saying plainly so nobody goes hunting.
The design system is not in this repository yet; it is held in its own design workspace for now.
Bringing it in here, so the app can read its tokens directly instead of retyping the values, is separate work that is already queued.

## Where the decisions live

[AGENTS.md](AGENTS.md) carries the working notes: the commands, where the data lives, and the handful of rules that everything else rests on.

Work lands on `develop` and `main` is production, so a pull request goes to `develop` unless you are cutting a release.
The release itself has a procedure with a step that is easy to skip and awkward to undo, and it is written down in [Cutting a release](AGENTS.md#cutting-a-release).

Two of those rules are worth knowing before you touch anything.
The free plan of the weather service, [Open-Meteo](https://open-meteo.com/), is for non-commercial use only, which is a gate on releasing rather than a preference; the [licensing note](docs/licensing.md) has the detail.
The closed vocabularies the whole system shares are declared in one place and generated from there, so a new value follows [its own short procedure](docs/enum-extension.md) rather than being typed in by hand.

The outside tools Trellis leans on are [Expo](https://expo.dev/) for the phone app, [Supabase](https://supabase.com/) for the database and sign-in, [Inngest](https://www.inngest.com/) for the daily pass that will decide what a garden needs, the [Vercel AI Gateway](https://vercel.com/ai-gateway) so a model can be swapped without touching the code, and [Maestro](https://maestro.dev/) for testing on a real phone.
The first two are in use today; the rest arrive with the parts that need them.
