# 0115 — A stored cell takes the days it lacks, and a warm-soil crop waits for warm soil

This amends `decisions/0105` and `decisions/0113`.

Picked on audit round 7, items W1 and W2. A Boston unheated greenhouse on a cell stored before
`decisions/0105` kept the old plant-out day for good, and Fairbanks sweet corn got a seed card
for a soil that stays under its germination minimum.

## What changes

- **A stored cell takes a day it lacks.** `create_garden` and `set_space_place` fill
  `warm_nights_doy` and `warm_soil_doy` on a cell that is already stored, and only where the stored
  field is null. A stored day is never replaced. The first gardener's cell no longer fixes the
  fields for every gardener after.
- **A new climate field.** `warm_soil_day_of_year` is the median day the six-centimetre soil
  reaches 15.6 C, the germination minimum most warm-soil crops state. It is null where the soil
  never does.
- **The seed check.** A crop whose germination minimum is 15.6 C or more is held when the warm soil
  day comes after its sowing window closes. A cooler crop, or a cell with no warm soil day, is
  checked against the ten-degree soil day as before.
- **The backfill.** `pnpm climate:backfill` derives both days for every stored cell that lacks one
  and writes only the null fields. It needs the secret key, so it runs outside the gate, by hand.
  A second run writes nothing it did not write the first time.

## What stays

- A stored day is never overwritten, by a client or by the backfill.
- The phone still reads the stored cell back and plans against it, so the phone and the engine date
  a sowing from the same day.
- A cell that was through `guardFrostDates` is never stored.

## What this rules out

- Replacing a stored day with a fresh derivation.
- Reading the 15.6 C day as the day for a crop that wants more. It is only the nearest day
  stored, so such a crop is sent a seed card a little early rather than held wrongly.
