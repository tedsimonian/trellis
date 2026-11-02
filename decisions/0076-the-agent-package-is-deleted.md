# 0076 — The agent package is deleted

`packages/agent`, `tools/model-registry` and `data/models/` are gone, and so is the `models:pull`
command. This changes `decisions/0052`, which kept them after the engine stopped calling a model. Nobody called them, and a newcomer paid a read for each.

## Why

- No workspace depended on `@trellis/agent`. About 1,700 lines were built, linted and typechecked
  for nothing.
- Git keeps them. The last commit that holds them is tagged `agent-package-last`.

## What it rules out

- A model SDK imported anywhere in the repository. The lint ban stays and its one carve-out is gone.
- Reading `AI_GATEWAY_API_KEY`. `.env.example` no longer lists it.

## What stays

The `agent_runs` table, which is no longer written. The weather-clause helpers in
`packages/task-engine` stay too, listed in the dormant exports allowance.

This replaces the "What stays" section of 0052. To bring the review back, check out the
tag, restore the three paths, and give it the urgency floor 0052 asks for.
