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

That is the token document, plus the typed modules the app imports, so a colour, a spacing step, a type step, a line weight or a duration is read from there.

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
- [Maestro](https://maestro.dev/) for testing on a real phone

