# 0098 — A stage check-in is never held by the volume caps

A "Can you see shoots?" or "Is it ready?" question comes when the plant is due, even when shopping
cards are still open.

## Why

- A space with 8 open supply cards refused a radish's first-shoots check-in on the open cap. The
  gardener was asked up to a week late, or never.
- Decision 0056 only starts its seven-day clock for the weekly budget. An open-cap refusal never
  started it.
- A check-in is already limited to one per space per morning, and answering it takes seconds.

## What changed

- A stage check-in (`observe.confirm` for germinated, seedling, vegetative, flowering, fruiting and
  harvest) skips the pass caps: candidates per pass, released per day and open per space. Watering
  already did.
- A stage check-in does not count toward the caps for the cards after it.

## What stays

- The weekly budget still applies to a check-in, and 0056's seven-day clock still releases it.
- The missed-job confirm (`observe.confirm.missed_job`) stays under every cap.
- One stage check-in per planting at a time, and one per space per morning.

## What it rules out

- Counting a stage check-in against the open cap.
- Letting an open-cap refusal start 0056's clock.
