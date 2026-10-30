# 0052 — The engine does not call a model

The daily pass no longer reviews tasks with a model and no longer asks one to pick a weather clause.
Every task the validator passes is approved, whatever its urgency.

## Why

- The review could only approve or veto. It changed which tasks went into the push, and nothing else.
- The clause it picked is stored on the server task. No screen or push shows it, because server
  tasks do not reach the phone yet.
- The calls cost money for that.
- A missing AI Gateway key stopped the whole pass, frost push included, because the layer read the
  key before any step ran.
- A veto could remove a frost push, with no floor for urgent tasks.

## What it rules out

- A model call anywhere in `apps/engine`. The engine does not depend on `@trellis/agent`.
- A missing AI key stopping a pass.
- A vetoed task. The validator is the only gate before a task is released.

## What stays

`packages/agent`, its model registry under `data/models/` and its tests stay as they were. The
`agent_runs` table stays and is no longer written. Bring the review back when server tasks reach the
phone, and give it a floor so a veto cannot remove a task of urgency 4 or more.
