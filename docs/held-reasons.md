# Held reasons: what the engine declines, and what a gardener hears about it

The engine writes a reason for every rule that decides not to raise a job.
Until 22 August 2026 every one of those reasons went to a developer's terminal and nowhere else: `replaySeason` dropped `DayOutcome.held`, so the season the phone carries held released candidates and nothing about what was withheld or why.

This document is the accounting behind the change that carries some of them onto the phone.
It says what the engine really writes, which of it a gardener may be told, why the rest is silence, and what a server-side held reason will need when the scheduler lands.

## What the engine really writes

A sweep of every committed fixture, on each of the weekly time budgets it was taken over, counted **17,881 held entries in at least 102 distinct sentence shapes across 13 task families**.
There were three budgets on the day it was taken, and there are five since 5 September 2026, so it is a reading of three arms rather than of five.
Both numbers are floors: the sweep kept each run's top eight rows, so the long tail of each family is under-counted and the shape list is under-counted with it.

| Family                 | Entries | Shapes |
| ---------------------- | ------: | -----: |
| `greenhouse.condition` |    3055 |      6 |
| `water.outdoor`        |    3033 |     40 |
| `transplant`           |    2679 |      9 |
| `sow.indoor`           |    1666 |      3 |
| `observe.confirm`      |    1606 |     16 |
| `harden_off`           |    1276 |      3 |
| `sow.succession`       |    1253 |      3 |
| `acquire`              |    1166 |      3 |
| `sow.direct`           |     987 |      3 |
| `greenhouse.vent`      |     663 |      2 |
| `heat.protect`         |     402 |      1 |
| `water.greenhouse`     |      67 |     10 |
| `frost.protect`        |      28 |      3 |

A shape here is a rendered sentence with its dates and figures blanked, which is why one code path can produce many of them: `water.outdoor`'s 40 shapes are two rules, and the count is high because "watered 1 days ago and this stage wants water every 3 days" and "watered 2 days ago" are two shapes of one sentence.

Three properties of those sentences decide everything below.
They were written for a log, so none of them passes a copy cap, the folk-measure gate or the unit-token gate.
One family, `greenhouse.condition`, is the product admitting a curation hole rather than explaining a decision.
And a rule added tomorrow adds a hundred and third shape that nobody has read.

## The closed vocabulary

So the wire does not carry the engine's sentence.
It carries a closed set of facts instead, each one a value with named figures and no prose in it, attached at the moment a rule decides to hold.
`packages/domain/src/held.ts` is that set and `apps/app/src/held/spoken.ts` is the one place a member of it becomes words.

Three kinds:

- **`sowing_opens`** carries the day the next sowing opens and the last day one is taken this year.
- **`rain_covers_watering`** carries the horizon the rain was counted over, which is a span of calendar days from the pass's own day to the last row inside the stage's cadence.
  It is a span rather than a count of rows, because a day the source gave an incomplete reading for is missing from the middle of the series: three days spanned where two rows were summed is the truth, and three rows would not be.
- **`watered_recently`** carries how long since the water last went over the crop, and how often that stage wants it.

A hold with no entry in that set carries nothing at all.
That is the same rule the product already applies to a crop field marked low confidence: silence rather than a sentence.

### How much of the 102 maps in

**53 of the 102 shapes map into the vocabulary, covering 4,285 of the 17,881 entries.**
**27 of those 53 shapes are drawn on a phone**, covering 2,569 entries.

| Kind                   |                                               Shapes | Entries | Drawn                   |
| ---------------------- | ---------------------------------------------------: | ------: | ----------------------- |
| `sowing_opens`         |             3 (2 in `sow.direct`, 1 in `sow.indoor`) |    1185 | Yes, on the Garden tab  |
| `rain_covers_watering` |                          24 (all in `water.outdoor`) |    1384 | Yes, on the quiet day   |
| `watered_recently`     | 26 (16 in `water.outdoor`, 10 in `water.greenhouse`) |    1716 | No, and never by design |
| Nothing                |                                                   49 |   13596 | No                      |

`sowing_opens` is written only where the crop's record also states a last sowing for the year.
Both dates or neither, because the sentence names both ends and half of it is not a sentence.

### What the other 49 shapes are, and why each is silent

| Family                 | Shapes | Entries | Why the app says nothing                                                                                                                                                                                                                                                                                                       |
| ---------------------- | -----: | ------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `greenhouse.condition` |      6 |    3055 | "No curated greenhouse target for the seedling stage, so the engine has no number to state." That is a curation gap, and the answer to it is curating the target rather than telling a gardener the product has a hole in it.                                                                                                  |
| `transplant`           |      9 |    2679 | Stage-spine bookkeeping and the hardening-off count. Where the plants have got to is what the Garden tab's plant list already says, in a form a gardener can act on.                                                                                                                                                           |
| `observe.confirm`      |     16 |    1606 | Two things, and neither belongs on a wire. "One question about a plant is enough for one morning" is a fact about the product's own pacing rather than about the garden. "The radish typically takes 10 more days to reach harvest" is a growth fact whose home is the design system's nine-day rest card, which is not built. |
| `harden_off`           |      3 |    1276 | Run bookkeeping: which day of the run is next, and whether the run is done. The run itself is a card a day, so the gardener is already being told.                                                                                                                                                                             |
| `sow.succession`       |      3 |    1253 | Chain bookkeeping: when the next sowing falls due, and that one is already on the list.                                                                                                                                                                                                                                        |
| `acquire`              |      3 |    1166 | Lead-time bookkeeping, counted back from the job the item is for.                                                                                                                                                                                                                                                              |
| `sow.indoor`           |      2 |    1306 | The window that has shut. `garden/sowing-closed.ts` already draws that ending on the plant's own row and files it in the diary, derived on the device from the same judgement, and a copy on the wire would be a second answer to one question.                                                                                |
| `greenhouse.vent`      |      2 |     663 | Weather bookkeeping about a structure rather than about a plant. It is also the one family that reasons over the whole house and then names one planting to speak for it, so the note would hang off a plant that had nothing to do with the decision.                                                                         |
| `heat.protect`         |      1 |     402 | "The shade over these plants is already up until 3 July." The gardener put it up, so they know.                                                                                                                                                                                                                                |
| `frost.protect`        |      3 |      28 | Lookahead bookkeeping: a frost beyond the band's own horizon. Saying it would be the product warning about a frost it has decided not to warn about.                                                                                                                                                                           |
| `sow.direct` (soil)    |      1 |     162 | "Soil temperature 8.9 C is below the 10 C minimum for this crop." The design system publishes no sentence stating a soil temperature to a gardener, and this one would put two temperatures through the unit layer to say a plant is not late.                                                                                 |

The general rule behind that column: a held reason is worth saying when it answers "why is nothing happening" with something the gardener could not see for themselves and might otherwise read as the product being broken.
Bookkeeping, pacing and facts the Garden tab already states are none of those.

## What is drawn, and where

**A plant's own screen.**
A crop the gardener has chosen and cannot sow yet reads `Cantaloupe to plant`, which is a promise with no date on it.
The plant's own screen states the two dates the engine is waiting on beside it, in the crop shortlist's own sentence: "I will not sow it until 3 May, and I will take no sowing after 5 May."
It is a statement rather than a control, so it carries no mark and opens nothing.
`apps/app/src/garden/sowing-opens.ts` decides it and `screens/plant-screen.tsx` draws it.
It was a block under the chip row on the opened space until 3 September 2026, when the captain's playtest took the drawing off the Garden tab and a plant opened for more; see `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.

This is the other end of the ending PR 246 built.
That one speaks for a plant the calendar has run past; this one speaks for a plant the calendar has not reached yet.
Between them `to plant` is silent about the calendar only in the weeks when a sowing really is open.

The two ends reach their dates differently, and deliberately.
A shut window is a judgement about a crop and a cell, so the phone derives it through `sowingOutlookFor` with nothing plumbed.
The day a sowing opens is the sowing rule's own window: `ruleSowIndoor` counts it back from a frost-guarded planting-out date through the crop's lead weeks, and a second reading of that on the device would be a second copy of the rule.

**The quiet day.**
A day with nothing on it now states the whole of the reason the design system calls load-bearing: "Rain in the next three days covers the watering, and nothing has a window closing this week."
`restReasonLine` in `apps/app/src/day/copy.ts` is the one place the halves are joined, and `restReasonFor` in `day/day.ts` decides which of them the day can stand behind.
Each half is drawn on its own where the other does not hold, so a day with rain ahead and a window closing this week says the rain half alone, and a day with neither says nothing at all.
The tense and the horizon are the section below.

## The gate

Held prose passed no gate at all before this change, because none of it had ever left a terminal.
It now passes four, in `apps/app/src/held/spoken.test.ts`.

1. **Every kind in the vocabulary has an entry in the sentence table.**
   The compiler enforces it through `satisfies`, and the test enforces it again against `HELD_REASON_KINDS` at run time, because a table annotated more loosely later would still have to face the test.
   Silence is an entry too: a kind the app says nothing about is written as `null` with the reason beside it.
2. **The card body's cap**, `renderRule.cardBodyMaxChars`, read from `@trellis/design-tokens` and never restated, so moving it in the design system moves the gate.
   Measured at what a gardener really reads rather than at one example: a sentence naming two days is built at the longest day and month there is, and the rain clause is measured inside the quiet day's joined line, at every horizon the curated catalogue can produce.
   Those horizons are read off `CROP_CATALOGUE` rather than written down, so a record curated to want water less often re-runs the gate at its own figure instead of leaving the longest sentence unmeasured.
3. **The folk-measure and hardcoded-unit vocabularies**, through the same two functions the crop schema runs over curated prose.
   Amendments A5 and A6 apply to a held sentence exactly as they apply to a task.
4. **The three words `voice-rules.html` bans**, because a held reason is the agent explaining something that did not happen.

There is no second rendering in imperial to compare against, and that is a property of the vocabulary rather than a gap in the gate: no entry in the table takes unit preferences, and nothing in the vocabulary carries a measurement to convert.
That is why `rain_covers_watering` carries the horizon in days and not the depth of rain.

The ESLint half is the file list in `eslint.config.mjs` that carries `NO_FOLK_MEASURES` and `NO_HARDCODED_UNITS`.
`apps/app/src/held/spoken.ts` is on it, beside the nine copy modules that were already there.
The visual harness names this module too, because `day-resting` is recognised by a held sentence: that surface says in `tools/visual-harness/src/surfaces.ts` which module writes the line it waits on, and `tools/visual-harness/SURFACES.md` is where the rule behind that is written.

## The quiet day's rain sentence, and why it is in the future tense

`scenario-quiet-day.html` publishes one sentence for a day with nothing on it: "Monday's rain covered the watering, and nothing has a window closing this week."
The card calls it "the whole load-bearing sentence" and says both halves are facts the engine holds, naming this one **a measured rainfall**.

The engine holds no such fact.
`waterFacts` sums the rain over the forecast counted from the day being planned, so what stopped the watering is rain that is **forecast** and still ahead of the gardener rather than rain that fell on Monday.

**The captain settled it on 22 August 2026 in the engine's favour, and firstmate is correcting the card.**
Skipping today's watering because rain is due is itself a forward-looking decision, so the engine is right and the card's past tense is wrong.
The horizon is named for the same reason the tense was changed: without it a gardener cannot tell a rainfall from a forecast, which is the ambiguity being removed rather than moved.
Neither kind leaves the vocabulary, because `rain_covers_watering` and `watered_recently` are the forward and backward halves of one question and the pair is correct.

**The horizon is read, never chosen.**
`wateringHorizon` takes the forecast rows standing inside one `task_cadence_days` of the day being planned, and the note carries the calendar days those rows span rather than the cadence it asked for, so a day near the end of a recording names the days the engine really read instead of days the forecast never covered.
A span and never a count of rows, because a day the source gave an incomplete reading for is missing from the middle of the forecast.
The figure is `ForecastSpan.daysReached`, stated by `ForecastDays.spanning` in `packages/domain/src/forecast-reading.ts`, and it is a span of calendar days from the day being planned to the furthest forecast row really counted, so two rows spanning three days are said as three.
The rule's own log sentence names the same figure, so the line a maintainer reads in a terminal and the line a gardener reads on a phone cannot disagree about the window.
Across the whole curated catalogue that figure is one to seven, so `countWord` always spells it and the sentence never shows a numeral.

**Where a day holds several rain holds, the sentence names the furthest horizon.**
It is the only figure true of every plant one sentence speaks for: each of them had its rain inside its own horizon, so each of them had it inside the longest.

**Two values read differently, and neither is special-cased away.**

A one-day horizon names the day rather than counting it: "Rain today covers the watering."
"In the next one days" is not English, and "in the next one day" is not what anybody says, so the clause takes the idiom `daysLeftSentence` already uses at the small end of the same file, which writes today and tomorrow rather than nought and one.
A span of one is the day being planned and nothing after it, so today is the honest word for it.
Exactly one curated stage asks for it, sweetcorn at harvest.

A seven-day horizon reads as a weaker claim than the others, and that is left standing rather than fixed.
`FORECAST_HORIZON_DAYS` is seven, so "rain in the next seven days covers the watering" can be leaning on rain forecast at the very edge of what the forecast reaches, which is the least reliable day in it.
Six curated stages ask for it.
Narrowing the sentence at that value would be the app second-guessing a decision the engine already made on the same figures; if a seven-day rain forecast is not good enough to skip a watering, the fix is in the rule rather than in the words describing it.

**`watered_recently` is what stops the sentence overclaiming.**
A watering held because a can covered it is not a watering held because the rain did, and the engine checks the can first, so a day carrying any `watered_recently` note is a day where rain is not the whole story.
The rain half is said only on a day that carries a `rain_covers_watering` note and no `watered_recently` note.
It is withheld whole rather than narrowed, because "rain covers the watering" is a claim about the watering, all of it.

**None of it is reachable in the app's own season**, which is why `day-resting` exists in the visual harness.
The seeded recording is a week of August whose rain never covers what a crop needs: it holds one watering back for a can and none for rain.

## What a server-side held reason will need

Nothing in the database holds a held reason today.
The task tables carry what the engine released; a hold has no row anywhere, because until now it had no reader.

When the scheduler lands, the three things a held reason needs are:

**A table, and it is not `tasks`.**
A held reason is the absence of a task, so a row in `tasks` with a "not raised" status would put something on every surface that reads that table and would need excluding from all of them.
It wants a table of its own, keyed on the profile, the planting and the day, holding the kind and its figures.
The figures are a small closed set of shapes rather than free JSON: `0001_enums.sql` already makes each closed vocabulary a Postgres type, so `held_reason_kind` is one more of those, and the columns are the union of what the three kinds carry.

**A lifetime, and it is short.**
A held reason is true of one day and one plan, unlike a task, which a gardener answers days later.
The row for yesterday's hold is worth nothing once today's plan exists, so it is replaced per run rather than appended to, which makes it the first per-person table in the schema that is neither append-only nor edited by a gardener.
That also decides its privilege model: the signed-in role reads it under row level security and writes nothing, like everything else, and the engine writes it as the `SECURITY DEFINER` function that writes the plan.

**A join the app can afford.**
The Garden tab reads the day's holds for one space, and the day's rest card reads them for the whole garden, so the natural read is "every hold for this profile on this day", which is the same shape the app gets off the wire now.
`seasonFromWire` is still the seam, so the change is one query and no new decision module: `SeededDay.held` is already the shape a row set has to arrive in, with both dates as `YYYY-MM-DD` strings.

One thing to know going in: **the wire is faithful rather than deduplicated.**
The engine writes one note per hold, and the app is what decides that two sowings of one crop in one bed are one line.
Keeping it that way is deliberate, because the day's rest card has to count `watered_recently` notes to know whether rain is the whole story, and a wire that had already folded them would have thrown that away.
