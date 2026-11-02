# 0074 — A gap in hardening off asks before it resumes

After a few days with no word on hardening off, the next card said "day 5, 5 hours outside"
as if nothing was missed. A plant left indoors for two weeks was asked to take five hours of sun.

## What changes

- When more than `HARDENING_MISSED_DAYS_BEFORE_ASKING` days pass since the last confirmed day,
  the day's card asks "Have you kept putting them outside?" in place of the next step.
  `hardeningRunNeedsCheckingIn` in `packages/task-engine/src/hardening.ts` decides it.
- "Yes, I kept going" counts every missed day, the same as "I did this every day".
- "No, start again" puts the run back to day 1 on the phone, and today's card is the first day.
- Once planting out is more than `HARDENING_DAYS_PAST_PLANT_OUT_BEFORE_ASKING_IF_PLANTED` days past,
  the card also offers "It's already in the ground", or "It's already outside for good" for a
  container that stays outside. That finishes the run and the move outdoors.
- The question card is not weather-dependent, and it has its own id, so the day's real step can
  follow it on the same day.

## What this rules out

- Stepping back by a fixed rule with no question. A gardener who kept going outside would lose days.
- Counting the missed days as done when nobody said so.

## What it costs

`set_hardening_progress` only ever raises the stored count, so "No, start again" lives on the phone.
A phone set up again from the account sees the old count and asks once more.
