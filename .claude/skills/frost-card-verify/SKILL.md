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
gardener who covered is told to cover again. AGENTS.md invariants 7 and 3 are the two halves.

## What it checks

`apps/app/scripts/frost-card-check/` holds the check. It is a breadth-first search over every
sequence of these steps, run on the real code with no model in between:

- a forecast refresh, through `withForecast` then `withGrowth`, the two folds the phone's
  `useForecastRefresh` calls. The check passes `awaySince: null` and `sensorDays: []`;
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
- Two forecast modes. `--forecasts=any` (the default) allows at most two refreshes a day and any
  row answer, so no path with a third refresh in one day is checked. It prints its state count on
  its first line and takes about three minutes. A cap of three did not finish in ten minutes.
  `--forecasts=daily` allows one refresh a day whose row for today is always there. It walks 2,853
  states and takes about 7 s. The daily mode exists because the full walk is slow.
- To share rebuilds, a refresh is computed on the plan cut after today. `rebuilds.ts` reruns the first
  four rebuilds of each day on the whole plan and stops with an error if the two differ.
- Not covered: the engine's pass in `apps/engine/src/pipeline/pass.ts`, the day list in
  `apps/app/src/day/listing.ts`, the React ordering in `apps/app/src/store/season.tsx`, heat cards,
  bring-in and last-picking cards, the `elevated` and `watch` bands, more than one plant, time zones,
  away mode, sensor rain (`withSensorDaysPlanned` rebuilds through `withForecast`), and the not-yet
  answer.

## Run it

```
pnpm verify:frost-cards --forecasts=daily
NODE_OPTIONS=--max-old-space-size=4096 pnpm verify:frost-cards
```

`--expect` names the breaches the code is known to have. The command exits non-zero when the
breaches found differ from that list in either direction. Run the daily mode on every change that
touches covered code, and the full mode before you hand off.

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
  `packages/task-engine/src/pipeline/withdrawal.ts` gave `frost-card-taken-back-unjustly`.
- Dropping answered ids from `settled` in `unsettledIn` in
  `packages/task-engine/src/pipeline/replay.ts` gave `answered-card-taken-back`.

## Coverage record

Last confirmed to describe the code at `c344f8231411292a4ac58bb1d3e1c66eb868db63`.

| File                                            | What the check runs or reads                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `apps/app/src/store/season-folds.ts`            | `withForecast`, `withWorked`, `withPicked`                                                |
| `apps/app/src/store/replan.ts`                  | `quietlyRebuilt`, `rebuiltSeason`, `withoutTheCardsTakenBack`, `withoutWorkForWhatIsGone` |
| `apps/app/src/store/trim.ts`                    | `trimmedSeason`                                                                           |
| `apps/app/src/store/grown.ts`                   | `withGrowth`                                                                              |
| `apps/app/src/store/worked.ts`                  | `workDoneFrom`, `withWorkDone`                                                            |
| `apps/app/src/store/picking.ts`                 | `pickingAnswersFrom`                                                                      |
| `apps/app/src/season/use-forecast-refresh.ts`   | the order of the refresh folds the check copies                                           |
| `apps/app/src/season/use-answers-into-season.ts`| the order of the answer folds the check copies                                            |
| `packages/task-engine/src/pipeline/replay.ts`            | `replaySeason`, `runDay`, `judgeDay`, `unsettledIn`                                       |
| `packages/task-engine/src/pipeline/forecast-on-a-day.ts` | `forecastOnADay`                                                                          |
| `packages/task-engine/src/pipeline/ledger.ts`            | `contextFromLedger`                                                                       |
| `packages/task-engine/src/pipeline/withdrawal.ts`        | `unjustifiedWeatherTasks`, `theDayCanBeJudged`                                            |
| `packages/task-engine/src/pipeline/weather-supersession.ts` | `supersededWeatherTasks`, `frostNightHasGone`                                          |
| `packages/task-engine/src/pipeline/answered-day.ts`      | `theCardsDayWasAnswered`                                                                  |
| `packages/task-engine/src/rules/frost-protect.ts` | the frost rule that raises the cards                                                    |
| `packages/task-engine/src/frost/frost-protection.ts`  | `plantingAfterFrostProtection`                                                          |
| `apps/app/src/generated/seeded-season.ts`       | the garden, crops, climate and forecast rows the walk starts from                         |

To see whether the check needs another look, diff these files from the sync commit:

```
git diff c344f8231411292a4ac58bb1d3e1c66eb868db63 -- apps/app/src/store apps/app/src/season \
  apps/app/src/generated/seeded-season.ts packages/task-engine/src/pipeline/replay.ts \
  packages/task-engine/src/pipeline/forecast-on-a-day.ts packages/task-engine/src/pipeline/ledger.ts \
  packages/task-engine/src/pipeline/withdrawal.ts packages/task-engine/src/pipeline/weather-supersession.ts \
  packages/task-engine/src/pipeline/answered-day.ts packages/task-engine/src/rules/frost-protect.ts \
  packages/task-engine/src/frost/frost-protection.ts
```

That is wider than the table on purpose: a new fold in `apps/app/src/store` or a new hook in
`apps/app/src/season` can rebuild the season in a way the check does not walk.

A change to how the phone calls these folds, in `apps/app/src/store/season.tsx`,
`apps/app/src/store/use-answer-befores.ts` or the hooks above,
needs the steps in `search.ts` to follow it. A new fold that rebuilds the season after an answer or
a refresh needs a step too.

Move the sync commit forward only after you have read every change to the covered files since it,
changed the check where the code changed shape, and run both modes. Name the commit you checked.
