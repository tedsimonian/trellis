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

## What it does not measure

The report names each of these where the figures would go, rather than printing a zero.
A report that prints a zero it could not compute reads exactly like one that measured a zero, and that is the failure this tool is written against.

**Notifications.** The sweep, the budget and the digest are not built.

**Engine cancellations.** Revalidation is what cancels a released task when the forecast turns, and it belongs to the scheduler.

**A superseded frost card is counted twice.** A frost card whose night or band moved under it is replaced rather than repeated, and this ledger keeps the retired card as well as the one that replaced it, because it files no retirement of its own.
So a season in which a supersession fires reports more open tasks and more `frost.protect` cards than a gardener was ever handed.
Whether the ledger should drop a retired card is a tuning question of its own; `simulateSeason` in `src/simulate.ts` says so where it declines to read `outcome.superseded`.

**User-actor expiries.** A gardener saying "no, and I will not" is heard through `observe.confirm`, which has no rule yet.
So every expiry in a run is the engine assuming, and none of them is a gardener declining.

**Every answer reaches the garden**, which was not true until 20 August 2026.
A question about a plant moves its stage, a job asking them to get something writes the mark on the plants it covered, a finished job the plant itself was waiting on either moves it along its spine or counts a day of its hardening-off run, a sowing answered Done puts that planting in the ground, and a succession sowing answered Done sows the next batch beside it.
Time moves a plant here too, along whatever part of its spine an `elapsed_days` gate covers, which is the same fold the seeded replay and the phone both run.
Every one of those moves is the engine's own, so the scripted gardener and the real one mean the same thing by an answer.
So a family on the silent list is a family this garden never asks for, rather than one an unread answer held shut.
