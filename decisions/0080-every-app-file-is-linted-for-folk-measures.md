# 0080 — Every app file is linted for folk measures

This amends `decisions/0070`. It said the folk-measure scope is "a named list on purpose". That
holds for the engine. It does not hold for the app.

## What was chosen

Every `.ts` file under `apps/app/src` is linted for folk measures and hardcoded units, except
tests, `generated/` and `device/clock.ts`. Every `.tsx` file, `google-button.tsx` and the two clock
files get the folk-measure ban too. `device/clock.ts` stays out of the `.ts` block because a later
block replaces the option array, and it needs the exemption from invariant 6.

## Why the list could go

A word ban over the whole app has no hits. Run over every app file, it found nothing, so the fear
that it would fire on `prune.pinch` or on an identifier is not true here. A new copy file no
longer needs adding by hand.

## What it rules out

- **A named list for the app.** A copy file missing from it was unlinted.

The engine list stays named. Invariant 14 now names only it.
