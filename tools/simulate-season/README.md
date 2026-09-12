# Replaying a whole season

`pnpm simulate:season` runs the real task engine forward over a whole recorded season, one day at a time, with a scripted gardener in it.

```
pnpm simulate:season \
  --space fixtures/minneapolis-raised-bed.yaml \
  --recording 44.98_-93.26_2027-03-01.json \
  --behaviour realistic
```

`pnpm simulate` answers "is this task correct on this day".
This answers the question a single day cannot: is this the right amount of work across a spring, and what does the product do when the gardener only gets round to some of it.

## What makes it worth trusting

Three things, and all three are properties of the engine rather than of this tool.

The clock is injected and never read, so a day in July can be simulated in August.
The weather is real, replayed out of the archive rather than synthesised, so the runs of heat and the frosty nights are the ones that happened.
The gardener is scripted rather than assumed, so a run states which gardener it is talking about.

Every decision is seeded.
Two runs with the same seed give the same answer, which is the only thing that makes the tool useful for judging a change to a rule.
The seed is printed at the top of every report, so a surprising run can be reproduced exactly.

## The figures other files quote

Readings from this tool are quoted in `AGENTS.md`, in `packages/domain/src/constants.ts` and in this file, each with a date beside it, and a figure that goes stale is invisible until somebody re-runs the command by hand.

`tools/simulator-figures` is what stops that.
`tools/simulator-figures/src/arms.ts` declares the fifteen runs those figures rest on, with a citation per figure naming the file and quoting the sentence it appears in, and `pnpm figures:check` re-measures the lot in about four seconds and fails when one has moved, naming the sentence that has to change.
It runs in `pnpm gate`, so a moved figure is a red branch on the commit that moved it.
Quoting a new figure in prose means adding its citation there; see "The figures the simulator is quoted for" in `AGENTS.md`.

## The profiles

| `--behaviour`      | What they do                                                          |
| ------------------ | --------------------------------------------------------------------- |
| `diligent`         | Answers everything, the day it appears.                               |
| `realistic`        | Answers about seventy percent, and lets watering slip at weekends.    |
| `absent`           | Answers nothing at all.                                               |
| `reports_readings` | Answers every greenhouse reading request, and is otherwise realistic. |
| `never_reports`    | Answers none of them, and is otherwise realistic.                     |

The last two exist because the greenhouse design branches on whether the gardener answers `greenhouse.read`.
They differ in how often the request is answered and not in what the engine then knew about the house: storing a reading needs an interior temperature, and there is no honest source for one here.
The report says so beside its own figures, because the obvious reading of those two runs side by side is the wrong one.

## Recording a season

The committed recording is 245 days of observed Minneapolis weather, replayed onto 2027 dates.
Make another with the weather tool:

```
pnpm weather:record -- \
  --latitude 44.98 --longitude -93.26 --timezone America/Chicago \
  --now 2026-08-12 --observed-from 2025-03-01 --replay-as 2027-03-01 --days 245
```

Anything longer than a forecast horizon lands in `data/fixtures/weather/seasons/`, so a season recording is never mistaken for a forecast.
The dates are relabelled and the numbers are not, which the provenance line in every report states in full.

## A card a fresher one replaced, and a card the day no longer proposes

Two things a fresh pass can say about a card the gardener is already holding, and the ledger records each as an outcome of its own.

**A weather card whose event or band has moved under it is replaced rather than repeated.**
`supersededWeatherTasks` in `packages/task-engine` is the judgement, `runDay` hands it back on `DayOutcome.superseded`, and every caller then does its own half: the scheduled pass files a cancellation, the device replay moves the card off the plan it draws, and this ledger records an outcome.
It covers both weather interrupts as of 29 August 2026.
A frost card is about one night, so what moves under it is the night and the band.
A heat card is about a whole spell, so what moves under it is the day the shade is asked to stand until and the band, and both reach the sentence the gardener reads: the card states how many days the run holds for.

**A weather card today has no reason for at all is taken back.**
`unjustifiedWeatherTasks` beside it is that judgement, handed back on `DayOutcome.withdrawn`.
The frost walked back out of the forecast, the heat run broke, the rain covered the watering, or the day stopped being sunny enough to vent a greenhouse.
It was the scheduled pass's alone until 29 August 2026, so the device never made it at all.

**The ledger's answer is that a retired card is a third thing, and a withdrawn one a fourth.**
Neither is a completion, because nobody did the work, and every answer-rate share in the report is built on that count.
Neither is an expiry either, in either actor: an engine expiry is plan section 5.10's measure of the product talking to itself, a window that closed with nothing said, and both of these are the opposite of silence, because the pass spoke about its own card.
A user expiry is a gardener stating that the work will not happen, and nobody stated anything.
Counting either as an expiry would report a cadence problem, or a gardener declining work, where there is neither.
The product already has both words: the scheduled pass files them as `superseded_by_new_task` and `precondition_false`.

**The row stays rather than being dropped**, which is where this parts from nothing at all any more.
This output is a record of what a season did, and what it did was release the card: it went out, it was on the gardener's screen, and it spent a slot of that week.
So `tasks released`, the per-family counts and the trailing week the volume cap reads all keep it, which is also the account's own reading, since `countReleasedThisWeek` counts task rows by the day they were created and asks nothing about their status.
The device replay reached the same answer on 29 August 2026; before that it was the odd one out, and handed the week's budget straight back.

What either outcome does end is the card standing.
It leaves the open set, so it stops refusing its own replacement as a duplicate; it leaves the set the scripted gardener answers from, so nobody answers a card that is no longer on the plan; and no confirmation is asked about it and no engine expiry is filed for it.

### What a recording cannot show

**A committed recording can barely reach a withdrawal, and that is a property of a recording rather than an absence of evidence.**
A withdrawal needs the weather to change its mind while the card is still replaceable, and a recording is observed weather replayed as a forecast: each day's slice is a suffix of the same fixed truth, so a job proposed yesterday is proposed again today unless the rule's own lookahead has slid past the thing that justified it.
Measured on 29 August 2026 over fifteen runs across eight space fixtures, which is every run AGENTS.md's own figures rest on: one withdrawal, in `minneapolis-raised-bed` and `minneapolis-greenhouse` walked together under `realistic` and `hour_plus`, and nought in the other fourteen.
Re-measured on 12 September 2026, when the two sowing rules stopped both claiming one planting and the basil in that bed took the gardener's own route: two withdrawals in that arm, two in the bed walked alone, and nought in the other thirteen.
A live forecast is what breaks the assumption, which is exactly the case the judgement was written for.

**The frost family measures nought supersessions on every committed recording**, on all thirteen space fixtures, all five profiles and all four weekly budgets, measured on 25 August 2026 and unchanged on 29 August.
Those four are the bands `data/enums/weekly_time_budget.yaml` held that day and no band answered, so the budget axis of that reading is narrower than the vocabulary the catalogue declares now; what the claim rests on is the argument under it rather than the breadth of the sweep.
A frost supersession needs the night or the band a card names to move while the card is still replaceable.
The band is the forecast row's own and a recording holds one fixed row per date, so it never moves.
The night the generator picks is the earliest protective night in the slice: an earlier night held for being beyond its band's lookahead can never be overtaken by a later one, because that would need `FROST_BAND_LOOKAHEAD_DAYS` to be larger for the later band and the two distances to fall between 2 and 3 whole days, and there is no such day.
So the night moves forward only when the night it named has passed, and by that day `frostNightHasGone` has already taken the card out of what may be replaced.

Both of those hold only while a recording is fixed and while the lookahead for the high band is no wider than the one for the elevated band.
Moving one figure in `FROST_BAND_LOOKAHEAD_DAYS` breaks the second.
The ledger's rule is proved in `src/a-card-a-fresher-one-replaced.test.ts` rather than through a walk, for that reason.

**The heat family does reach it on a fixed recording, and the reason is worth knowing.**
A heat card's window runs to the last hot day the forecast can see, and that is capped by the forecast horizon rather than by the weather, so on the second morning of a long spell the horizon has slid one day and the card really is wrong about when the cloth can come off.
Measured on 29 August 2026: 28 supersessions over the 2027 Minneapolis season on `minneapolis-raised-bed` under `realistic` and `hour_plus`, and 19 on that bed and the greenhouse walked together.
Re-measured on 12 September 2026 for the same reason as the withdrawal above: 23 and 28.
Every one of them is a correction the gardener needed, and each also spends a slot of the week, which the figures in `AGENTS.md` state.

## What it does not measure

The report names each of these where the figures would go, rather than printing a zero.
A report that prints a zero it could not compute reads exactly like one that measured a zero, and that is the failure this tool is written against.

**Notifications.** The sweep, the budget and the digest are not built.

**User-actor expiries.** A gardener saying "no, and I will not" is heard through `observe.confirm`, which has no rule yet.
So every expiry in a run is the engine assuming, and none of them is a gardener declining.

**Every answer reaches the garden**, which was not true until 20 August 2026.
A question about a plant moves its stage, a job asking them to get something writes the mark on the plants it covered, a finished job the plant itself was waiting on either moves it along its spine or counts a day of its hardening-off run, a sowing answered Done puts that planting in the ground, and a succession sowing answered Done sows the next batch beside it.
Time moves a plant here too, along whatever part of its spine an `elapsed_days` gate covers, which is the same fold the seeded replay and the phone both run.
Every one of those moves is the engine's own, so the scripted gardener and the real one mean the same thing by an answer.
So a family on the silent list is a family this garden never asks for, rather than one an unread answer held shut.
