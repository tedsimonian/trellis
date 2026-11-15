# 0107 — The step total holds in Add a space too

This amends `decisions/0057`, which counted the route screen as drawn before any plant is picked
only on a first garden.

In Add a space the counter read "3 of 5", then "4 of 6" once a plant was picked.

## What changes

- Every setup flow counts the route screen as drawn before any plant is picked, not only a first
  garden. `stepProgress` in `apps/app/src/garden/setup/onboarding-flow.ts` reads it.
- Picking the first plant no longer moves M in Add a space.

## What this rules out

- A total that grows when the gardener picks a plant.
