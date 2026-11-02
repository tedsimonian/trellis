# 0072 — The strip waits for step two and wraps

This amends `decisions/0057`, which put the one-line strip on every setup step.

On step 1 the strip had nothing to say. On a narrow phone it cut the garden off with an
ellipsis. On the Shortlist it named the town the body line already names.

## What changes

- No strip on step 1. `OnboardingFrame` in `apps/app/src/garden/onboarding.tsx` shows the
  preview from step 2 on.
- The strip wraps onto a second line rather than cutting off.
- On the Shortlist the strip leaves out the town. `sketchOf` in
  `apps/app/src/garden/garden-sketch.ts` takes whether the step names the town.
- A hairline sits under the strip once the step's content scrolls, and goes when it is back at
  the top.

## What this rules out

- Truncating the strip summary with an ellipsis.
- Naming the town twice on one screen.
