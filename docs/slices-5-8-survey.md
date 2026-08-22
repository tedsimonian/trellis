# Slices 5 to 8, measured against `develop` on 2026-08-12

Plan section 10.2 names five slices for this work: 5 status and diary, 6 season replay, 6b greenhouse, 7 the scheduler, 8 the AI layer.
A great deal of that has already landed.
This file records what is there, what is genuinely missing, and where the plan and the code disagree.

## Slice 5, status and diary

**The database half is complete.**
`supabase/migrations/0005_tasks_immutability.sql` carries `task_candidates`, `tasks`, all three immutability layers, `task_status_events` with the typed `actor`, `actor_profile_id`, `reason`, `effective_at` and `occurred_at`, the `set_task_status` function, `trellis_task_window_state`, `task_view` and `diary_entries`.
`0006_grants_and_rls.sql` carries the grants, the policies and `purge_profile`.
`pnpm db:verify` applies every migration to an in-process PostgreSQL and runs the Appendix A probes, with no Docker present.

**The app half is complete on the device and joins nothing.**
`apps/app/src/record/` is the answer log, already in the shape `task_status_events` has.
`apps/app/src/day/completion.ts` is the late-completion date picker, and `apps/app/src/diary/book.ts` is the diary.
Every one of those writes to the phone and nothing else.

**What is genuinely missing.**
The app never calls `set_task_status` and never writes `diary_entries`.
Nothing promotes a candidate into `tasks`, so there is no row for a status event to reference.
The `observe.confirm` family has no rule and no template, so the ignored-task loop in plan section 5.10 does not exist: no grace period, no engine expiry, no diary entry stating what was assumed, and no cadence lowering.
`end_of_life` is declared in `data/enums/task_family.yaml` and marked reserved for this slice.
There is no offline outbox for the status write, which plan section 2.7 puts in scope.

## Slice 6, season replay

**The pass itself exists.**
`replaySeason` in `packages/task-engine/src/replay.ts` runs the generator, the validator and synthesis forward one day at a time with no clock read anywhere in it.
`tools/season-seed` drives it at build time and the phone drives it after onboarding, which is the injected-clock property the plan asked for.

**What is genuinely missing.**
There is no `pnpm simulate:season`.
`pnpm simulate` is a single-day command; the season command with `--from`, `--to` and `--behaviour` does not exist.
Scripted gardener behaviour does not exist: no `diligent`, no `realistic`, no `absent`.
The metrics block from plan section 12.4 does not exist, including the actor breakdown on expiries that section 5.10 calls the honest measure of how often the engine is guessing.
Archived weather is capped at one week.
`fetchObserved` in `packages/weather/src/observed.ts` records exactly `FORECAST_HORIZON_DAYS` days, so a season-length archive recording has no way to be made.

**One defect this surfaced.**
`forecastFrom` in `replay.ts` slices the recording from the current day to the end of it.
That is right for a seven-day recording, where the horizon shortens honestly as the week runs out, and wrong for a season-length one, where it would hand the engine two hundred days of perfect foresight.
Season replay has to cap the slice at `FORECAST_HORIZON_DAYS`.

## Slice 6b, greenhouse

**Most of the data model landed.**
`greenhouse_profiles` and `greenhouse_readings` are in `0002`, `crop_greenhouse_targets` is in `0003`, and both are granted and under row level security in `0006`.
`greenhouseTargetSchema` in `packages/crop-schema/src/schema.ts` carries the day band, the night band, the damage floor, the humidity band, the light requirement and the ventilation trigger.
The `greenhouse-coverage` and `greenhouse-citations` lint rules hold a record to it.
`packages/domain/src/garden.ts` refuses a greenhouse space with no profile and a non-greenhouse space that carries one.
`data/fixtures/minneapolis-greenhouse.yaml` exercises the field group.

**One of the three families is built.**
`greenhouse.condition` has a rule, a template and a window.

**What is genuinely missing.**
`greenhouse.vent` and `greenhouse.read` are both declared in `data/enums/task_family.yaml` and both carry `reserved: Declared for slice 6b. The generator does not emit it yet.`
`water.greenhouse` is declared and has neither rule nor template.
The greenhouse frost table in plan section 6.6 is not built: `ruleFrostProtect` never reads `context.space.greenhouse`, so the heater set point has no effect and there is no greenhouse wording variant of the protection task.
The no-thermometer one-time sentence from section 6.5 does not exist.
The honest phrasing rules from section 6.5 are respected by the one template that exists but are not held up by any gate.
Only `cherry-tomato.yaml` carries greenhouse targets, so a second greenhouse crop is needed before the families can be judged across a spring.

## Slice 7, the scheduler

**Nothing exists.**
There is no `apps/engine`, no Inngest dependency anywhere in the workspace, no cron, no promotion path and no revalidation pass.
`task_candidates` and `tasks` are written by nothing.
The season the app opens on is a build-time artefact plus an on-device replay, which plan section 10.2 never intended as the end state.

## Slice 8, the AI layer

**Nothing exists beyond the places that were left for it.**
There is no `packages/agent`, no `data/models/`, no registry, no router, no adapter and no capability probe.
`agent_runs` is in `0008` with its grant, its policy and its append-only trigger, and `agent_key_owner` is in the enumeration catalogue, so the two seams the layer was going to arrive through are open and unused.
No provider SDK is installed, and no ESLint rule bans one yet.

## The fallow pre-commit hook

The brief asks for the hook and the recorded gate policy to be made to agree.
There is no hook.
`.git/hooks` in the shared git directory holds only the samples that ship with git, `core.hooksPath` is unset, and nothing in the repository references `fallow hooks install`.
The recorded policy in `CLAUDE.md` is merge green-lit code, and CI already behaves that way.

What did disagree is `pnpm check`, which reads like the gate and silently omits the audit.
So the reconciliation is `pnpm gate`, which is the whole gate in CI's own order, plus a line in `CLAUDE.md` recording that the absent hook is deliberate under this policy rather than an oversight for the next agent to correct.

## What this branch closed

This file is a snapshot taken before the work, and it is kept because the follow-up items are scoped against it.
The branch it landed on closed the following, and nothing else on the list.

From slice 6: `pnpm simulate:season` with the five behaviour profiles and the section 12.4 metrics block, the `forecastFrom` horizon defect, and the archive cap, which `--days` now lifts so a season-length recording can be made.

From slice 6b: `greenhouse.vent`, `greenhouse.read` and `water.greenhouse`, the section 6.6 frost table including the heater set point and the greenhouse wording variant, and the section 6.5 phrasing rules as a gate over the whole template catalogue.

Two things named above are deliberately still open, with the reason recorded where the decision was made.
The no-thermometer one-time sentence cannot be derived honestly without task history, and a sentence on every condition task is the nag section 6.5 forbids; the behavioural half of it is built as the `hold_band_unread` template.
A second greenhouse crop is curation work rather than engine work.

Slices 5, 7 and 8 are untouched.
