---
name: frost-card-verify
description: Check a change against the promise that a gardener keeps the frost card they need. It walks every forecast a frost night can get, and every answer, through the phone's real replan code, and names any path where a frost card is wrongly taken back, dropped, or asked twice. Use it when a change touches the phone's forecast refresh or replan, the replay, weather withdrawal or supersession, the frost rule, or how an answer reaches the season.
---

# Frost card verify

## The promise

A gardener who has been shown a frost card keeps it until its night has passed. Three things may
remove it: the newest forecast says its night is clear, the frost moved and another frost card for
the plant is on the list, or the plant is no longer growing. A card the gardener answered is never
taken back and never asked again.

The harm when it breaks: the cover is not on the night of the frost, and the plant dies. Or the
gardener who covered is told to cover again. AGENTS.md invariants 7 and 12 are the two halves.

## What it checks

`apps/app/scripts/frost-card-check/` holds the check. It is a breadth-first search over every
sequence of these steps, run on the real code with no model in between:

- a forecast refresh, through `withForecast` then `withGrowth`, the two folds the phone's
  `useForecastRefresh` calls;
- an answer of done or declined to a frost card on the list, through `workDoneFrom` with
  `withWorked`, then `pickingAnswersFrom` with `withPicked`, the folds `useAnswersIntoSeason` calls;
- the day ending, through `withGrowth`, as `useGrowingPlants` does.

Each forecast row of the walked nights is one of four answers: no row, a row no model answered,
no frost, or frost likely (band `high`). Every combination is tried at every refresh.

It reports four breaches, each with the shortest path that reaches it:

| Breach                           | What it means                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| `answered-card-taken-back`       | An answered frost card is in a day's `withdrawn` list                                |
| `answered-card-asked-again`      | An answered card is still released, and a second card asks about the same night      |
| `frost-card-taken-back-unjustly` | A rebuild withdraws a card whose night is ahead and the newest forecast does not call clear, while the plant still grows and no other frost card for it is left on the list |
| `frost-card-dropped`             | A card the gardener was shown is in no `released` or `withdrawn` list, its night is ahead, the plant still grows, and the last forecast to answer for that night did not say clear |

## Bounds and assumptions

- One garden: `SEEDED_SEASON` with only `planting-basil`, set to `flowering` so it gets
  `frost.protect.cover` cards. Three days from 2026-10-05, near the cell's season end, so each rebuild
  replays a short season. Rows after the third day say no frost.
- Two forecast modes. `--forecasts=any` (the default) allows any number of refreshes a day and any
  row answer. It walks 335,310 states and took 221 s and 305 s in two runs on this machine.
  `--forecasts=daily` allows one refresh a day whose row for today is always there. It walks 2,733
  states and takes about 15 to 17 s. The daily mode exists because the full walk takes several minutes.
- To share rebuilds, a refresh is computed on the plan cut at today. `rebuilds.ts` reruns the first
  four rebuilds of each day on the whole plan and stops with an error if the two differ.
- Not covered: the engine's pass in `apps/engine/src/pipeline/pass.ts`, the day list in
  `apps/app/src/day/listing.ts`, the React ordering in `apps/app/src/store/season.tsx`, heat cards,
  bring-in and last-picking cards, the `elevated` and `watch` bands, more than one plant, time zones,
  away mode, sensor rain, and the not-yet answer.

## Run it

```
pnpm verify:frost-cards --forecasts=daily --expect=frost-card-dropped
pnpm verify:frost-cards --expect=frost-card-dropped,answered-card-asked-again
```

`--expect` names the breaches the code is known to have. The command exits non-zero when the
breaches found differ from that list in either direction. Run the daily mode on every change that
touches covered code, and the full mode before you hand off.

## Known finding at the sync commit

Both modes break `frost-card-dropped`, and the full mode also breaks `answered-card-asked-again`.
One cause: `rebuiltSeason` in `apps/app/src/store/replan.ts` replays from today, so a card on
today's day is made again from the newest forecast. The silence guards protect only cards from
earlier days. When the newest forecast has no row for today, or does not answer the card's night,
the card is not made again and nothing withdraws it. It is gone. Two of the paths it prints:

1. 2026-10-05: a refresh says frost tonight and on the 7th. The gardener covers tonight, and the
   rebuild plans a card for the 7th onto the 6th. On the 6th a refresh answers nothing for the 6th
   and has no row for the 7th. The card for the 7th is gone the day before the frost.
2. 2026-10-05: a refresh says frost on the 7th and the gardener answers done. A second refresh that
   day says frost on the 6th and has no row for the 7th. The card id is the space, plant, family and
   release day, so the remade card for the 6th carries the id the gardener answered. The phone
   shows the card for the 6th as already answered, and on the 6th it asks about the 7th again.

When a fix lands, run both modes without these names in `--expect`. If they pass, remove the names
here and in the commands above.

## When it fails

Read the printed path one step at a time against the real code. Every step is a real call, so a path
is a bug unless one step cannot happen on a phone. The forecasts are made by `readings.ts`. A
mistake there, or in the steps and breaches in `search.ts` and `breaches.ts`, is a modelling error:
fix the check, and say what was wrong. To see the plan at a step, call `refreshed` from
`rebuilds.ts` and `releasedBy` and `takenBackIn` from `cards.ts` on the path's readings in a scratch
script outside the repository, and print what you need.

A `frost-card-taken-back-unjustly` or `answered-card-taken-back` in the daily mode is new. The
withdrawal and supersession guards it watches were all holding at the sync commit.

## Proof it can fail

At the sync commit, each of these scratch breaks made the daily mode fail with a new breach:

- Dropping `theCardsDayWasAnswered` from `unjustifiedWeatherTasks` in
  `packages/task-engine/src/withdrawal.ts` gave `frost-card-taken-back-unjustly`.
- Dropping `!input.answered.has(task.id)` from `unsettledIn` in `packages/task-engine/src/replay.ts`
  gave `answered-card-asked-again`.

## Coverage record

Last confirmed to describe the code at `f4bd51790d8936ffe2b808e07fa42555209fdd7e`.

| File                                            | What the check runs or reads                                               |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| `apps/app/src/store/season-folds.ts`            | `withForecast`, `withWorked`, `withPicked`                                 |
| `apps/app/src/store/replan.ts`                  | `rebuiltSeason`, `withoutTheCardsTakenBack`, `withoutWorkForWhatIsGone`    |
| `apps/app/src/store/trim.ts`                    | `trimmedSeason`                                                            |
| `apps/app/src/store/grown.ts`                   | `withGrowth`                                                               |
| `apps/app/src/store/worked.ts`                  | `workDoneFrom`, `withWorkDone`                                             |
| `apps/app/src/store/picking.ts`                 | `pickingAnswersFrom`                                                       |
| `apps/app/src/season/use-forecast-refresh.ts`   | the order of the refresh folds the check copies                            |
| `apps/app/src/season/use-answers-into-season.ts`| the order of the answer folds the check copies                             |
| `packages/task-engine/src/replay.ts`            | `replaySeason`, `runDay`, `unsettledIn`, `forecastFrom`, `openIn`          |
| `packages/task-engine/src/withdrawal.ts`        | `unjustifiedWeatherTasks`, `theDayCanBeJudged`                             |
| `packages/task-engine/src/weather-supersession.ts` | `supersededWeatherTasks`, `frostNightHasGone`                           |
| `packages/task-engine/src/answered-day.ts`      | `theCardsDayWasAnswered`                                                   |
| `packages/task-engine/src/rules/frost-protect.ts` | the frost rule that raises the cards                                     |
| `packages/task-engine/src/frost-protection.ts`  | `plantingAfterFrostProtection`                                             |
| `apps/app/src/generated/seeded-season.ts`       | the garden, crops, climate and forecast rows the walk starts from          |

To see whether the check needs another look, diff these files from the sync commit:

```
git diff f4bd51790d8936ffe2b808e07fa42555209fdd7e -- apps/app/src/store apps/app/src/season \
  apps/app/src/generated/seeded-season.ts packages/task-engine/src/replay.ts \
  packages/task-engine/src/withdrawal.ts packages/task-engine/src/weather-supersession.ts \
  packages/task-engine/src/answered-day.ts packages/task-engine/src/rules/frost-protect.ts \
  packages/task-engine/src/frost-protection.ts
```

That is wider than the table on purpose: a new fold in `apps/app/src/store` or a new hook in
`apps/app/src/season` can rebuild the season in a way the check does not walk.

A change to how the phone calls these folds, in `apps/app/src/store/season.tsx` or the hooks above,
needs the steps in `search.ts` to follow it. A new fold that rebuilds the season after an answer or
a refresh needs a step too.

Move the sync commit forward only after you have read every change to the covered files since it,
changed the check where the code changed shape, and run both modes. Name the commit you checked.
