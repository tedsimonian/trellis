# What the stored season costs a gardener who comes back

The stored season only ever grew.
Every rebuild keeps every day behind today and plans forward from it, so a gardener who comes back each spring carries every plan they have ever held.
Measured at 183 days and 262,634 bytes after two months, and at 1,071 days and 1,315,341 bytes after five yearly returns, which is twenty-one per cent of a storage limit the app cannot raise.

This is the measurement that answers what the trim is worth.
Measured 2026-08-24.

**Result: the season stops growing, and the diary loses nothing.**
Over five yearly returns the stored season goes from 393,117 bytes to 405,261, where untrimmed it goes from 393,117 to 1,725,769.
The diary holds five entries in the first spring and twenty-five in the fifth, and every entry ever written is still there.

## What the captain settled

Keep the diary, trim plan days.
The diary is what the gardener made and cannot be regenerated.
Plan days can be rebuilt from the record at any time and are what drives the growth.
A season ends when its last standing planting ends, so plan days outside the current season go.

See `data/trellis-captain-decisions/2026-08-24-mvp-scope-and-garden-spaces.md` section 3.

## Where a season begins and ends

The boundary is the garden's, never the calendar's.
`seasonOpenedOn` in `apps/app/src/season/trim.ts` lays every planting out as a span and takes the first day of the last unbroken run of them.
A planting that is over closes its span at the end of its own growing season, which is `endOfTheGrowingSeason` and the same day `packages/task-engine/src/end.ts` reads to end a tender plant.
A planting that carries on leaves its span open.

Two properties follow from that shape rather than being cases anything tests for.

A succession batch sown in July does not open a season of its own, because the spring planting beside it is taken to have been part of the garden until the autumn frost, so the two spans overlap and are one run.

A perennial keeps its season open, because a span with no end swallows every run after it and nothing behind it is ever cut.

Nothing here reads 1 January or any other date.

## What a trimmed day keeps

A day inside the current season is kept whole.

A day outside it keeps only the candidates an answer has closed, and loses its held reasons.
That is what the diary is written from: `bookRows` resolves each completion in the answer log against the candidate the plan released, so a candidate dropped from the plan would silently delete an entry.
A day with nothing left is dropped.

The forecast is cut at the same boundary, because a weather row for a day no screen can reach is exactly as dead as the plan day it belongs to.

The cut is held back to `PLAN_CARRY_DAYS` behind today, which is 35: the longest window any family is given, at 28 days, plus the week the volume cap counts.
Both of those readings reach backwards out of a rebuild, so a boundary landing inside them would take work the gardener really was given out of the count and let the next rebuild promise more than the week holds.

## The measurement

Five springs of the same garden, walked in `apps/app/src/season/five-yearly-returns.test.ts`.
Nothing in it is a stand-in: the recording is the committed `data/fixtures/weather/seasons/44.98_-93.26_2027-03-01.json` moved a year at a time, the rebuild is `season/replan.ts`, the growth is `season/grown.ts`, and the book is `diary/book.ts`.

Each spring the gardener sows two tender plants into one bed, the plan is rebuilt from that morning, they work through the first three cards, and the season runs on to the frost that ends what they sowed.

| Spring | Trimmed days | Trimmed bytes | Untrimmed days | Untrimmed bytes | Diary entries |
| ------ | ------------ | ------------- | -------------- | --------------- | ------------- |
| 2027   | 245          | 393,117       | 245            | 393,117         | 5             |
| 2028   | 246          | 395,221       | 490            | 725,581         | 10            |
| 2029   | 247          | 399,189       | 735            | 1,058,977       | 15            |
| 2030   | 248          | 402,225       | 980            | 1,392,373       | 20            |
| 2031   | 249          | 405,261       | 1,225          | 1,725,769       | 25            |

Serialised byte length under `JSON.stringify`, which is what `SeasonProvider` writes.

The untrimmed column is reconstructed rather than measured through a second code path, because the trim runs inside `rebuiltSeason` and there is deliberately no way to turn it off.
It is the accumulation `rebuiltSeason` made before the trim existed: every day and every weather row behind today, kept from the last time, with this rebuild's own days and rows after it.

Growth over four returns is 12,144 bytes trimmed against 1,332,652 untrimmed, which is a hundred and ten times less.
Five springs trimmed cost less than two springs did untrimmed.

## Why it still grows at all

One day a year, which is the morning the gardener answered something on.
That day is what the diary is written from, so it is exactly the thing the captain's decision keeps.
A gardener who answers on more mornings keeps more of them, bounded by how many mornings there are in a year.

## What the trim does not do

It does not shrink the curated crop records, which are the larger half of a single season at 12 to 24 KB each.
Nothing here changes what one season costs; it changes how many seasons are stored at once.
`docs/season-write-cost.md` is the measurement of the first of those two.

It does not touch a day inside the current season, and it does not touch a day in the 35 behind today.
So a gardener still carries a whole plan, which is the point.

## When to measure again

Three changes would move the answer.

A family whose window grows past 28 days, because `PLAN_CARRY_DAYS` is derived from `WINDOW_BOUNDS_BY_FAMILY` and the stretch kept behind today grows with it.

A season that carries written language rather than candidates, because a stub day would then carry a sentence per answered job rather than a wordless candidate.

A reader of the plan that reaches further back than the diary does, because the trim keeps what the diary reads and nothing else.
