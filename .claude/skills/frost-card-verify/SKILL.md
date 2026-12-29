---
name: frost-card-verify
description: Check a change against the promise that a gardener keeps the frost card they need. It walks every forecast a frost night can get, and every answer, through the real code that plans a journal page, and names any path where a cover is wrongly taken back, dropped, or asked twice. It also checks that the night a card names is the night that freezes. Use it when a change touches packages/journal-tasks, the hourly journal page job, the forecast request or how a night's low is read, the frost rule, or how a journal answer is stored.
---

# Frost card verify

## The promise

When frost is forecast and a plant that frost would hurt is outside, the page asks the gardener to
cover it before that night, and keeps asking until the night has passed. Four things may end it: a
forecast that says the night is clear, the plant going indoors or leaving, a move to another place,
or the gardener marking it done. A cover marked done is never changed and never asked for again.

The harm when it breaks: the plant dies uncovered, or the gardener who covered it is told to again.

Three behaviours are on purpose, and the walk checks that each is safe:

- A small chance of frost is not clear, so a cover already shown stays.
- "Not done" rests the cover until the next day, and never rests it on the night's own day.
- A dropped cover is written to the page with its reason, so a silent forecast can't bring it back.

## Run it

```
pnpm verify:journal-frost
pnpm verify:journal-frost every-answer two-checks-a-day
pnpm exec tsx --test packages/journal-tasks/src/frost-check/*.test.ts
```

The first runs every walk, one after another, in about three and a half minutes. Name walks to run
only those. `pnpm test` runs a small walk and the freezing-hours tests, so the gate holds those two.
Run every walk by hand before you hand off a change that touches the code above.

A walk passes only when the breaches it finds are exactly its `knownGaps` in
`packages/journal-tasks/src/frost-check/plans.ts`. A new breach fails it, and so does a known gap
that is no longer found: take that one out of the list in the change that fixed it.

## What it checks

**The walk** (`walk.ts`) is a breadth-first search over every order of these steps:

- a page check, which plans the page with `planDayPage` and stores it by the database's rule of one
  row for each job, day and asking, never written over once answered;
- an answer to a row the gardener can still see, on today's page or yesterday's;
- in one walk, an answer that lands while a page is being planned;
- in one walk, a change to the garden: a plant goes in, comes out, leaves or arrives, or the place
  moves;
- the day ending.

Each night in a forecast is one of: no row, a row with no answer, clear, a small chance, an elevated
chance, or a high chance. The whole forecast, the climate or the crop records can fail to be read.
`plans.ts` gives each walk's days, steps and limits. `BREACH_WORDS` in `promise.ts` says what each
breach means.

**The freezing hours** (`freezing-hours.test.ts`) start one step earlier. A local server answers as
Open-Meteo does, from one set of hourly temperatures, and the real forecast request reads it. The
tests compare the night on the card with the hours that freeze: the real frost of 24 October 2025 in
Minneapolis, a frost late in the evening, hours with no reading, and a clock change. The walk cannot
see this kind of mistake, because it is told each night's chance directly.

## When it fails

Each breach prints its shortest path. Read it one step at a time against the real code. Every page
is made by the real planner, so the path is a bug unless a step cannot happen to a gardener. If one
cannot, the mistake is in the check: fix it there and say what was wrong.

Do not add a breach to `knownGaps` to make a walk pass. That list is for gaps someone has decided to
leave.

## Known gaps

- After "not done", a forecast that turns clear and then back to frost asks again the same day.
- A card shared by two pots keeps naming a pot that has been taken away.
- Frost that is not already on the page can go untold while the climate or a crop record cannot be
  read. The hourly job tries again after a failed read. A stored record it cannot understand waits
  for the next of the day's check hours.

## Not covered

- The database's own write and read. The walk copies their rule in `gardenWithPage` in
  `sample-journal.ts` and `rowsOnThePage` in `covers.ts`, so a change to that SQL needs a change
  there.
- When the hourly job runs. The walk assumes an answer makes the page due again within the hour.
- The hours after midnight, when the page has moved to the next day and the frost has not come yet.
- Changing or undoing an answer.
- Plants with no crop record, which get no frost job at all.
- Greenhouses.
- More than one check a day when two nights in a row can freeze.
- Whether Open-Meteo's forecast service keeps one fixed offset across a clock change. Its history
  service does, and the test server copies that.

## The Expo app

The older phone app replans on the phone with its own code. `pnpm verify:frost-cards --forecasts=daily`
walks that, in about 20 seconds. Run it for a change to `apps/app/src/store`, `apps/app/src/season`,
or the replay in `packages/task-engine/src/pipeline`. Its bounds are in
`apps/app/scripts/frost-card-check/`.

## Proof it can fail

A check that has never failed proves nothing. In a scratch worktree, break one rule and run the walk
beside it. Each of these failed when the check was written:

| Break                                                              | Walk that fails            |
| ------------------------------------------------------------------ | -------------------------- |
| A silent forecast or a small chance reads as clear                 | `every-answer`             |
| "Not done" settles the cover, or rests it on its own night         | `every-answer`, `two-checks-a-day` |
| A cover marked done is not settled                                 | `every-answer`             |
| A dropped cover is not written, or its withdrawal is forgotten     | `two-checks-a-day`         |
| The store writes over an answered row                              | `answers-land-mid-check`   |
| A plant indoors, a frost-free place or a move is ignored           | `changes-and-failed-reads` |
| A missing crop record uncovers the plant                           | `changes-and-failed-reads` |
| Covers already shown are planned again                             | `two-pots-on-one-card`     |
| The last picking is dropped with its plants                        | `last-picking`             |

When you change the check, break the rule it watches again and see it fail.
