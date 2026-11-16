# 0120 — A stored cell takes the days it lacks, and a warm-soil crop waits for warm soil

This amends `decisions/0105` and `decisions/0113`.

Picked on audit round 7, items W1 and W2. A Boston unheated greenhouse on a cell stored before
`decisions/0105` kept the old plant-out day for good, and Fairbanks sweet corn got a seed card
for a soil that stays under its germination minimum.

## What changes

- **A stored cell takes a day it lacks.** `create_garden` and `set_space_place` fill
  `warm_nights_doy` on a cell that is already stored where it is null, and the warm soil day and
  its marker together where the marker is null. A stored day is never replaced. The first
  gardener's cell no longer fixes the fields for every gardener after.
- **Two new climate fields.** `warm_soil_day_of_year` is the median day the six-centimetre soil
  reaches 15.6 C, the germination minimum most warm-soil crops state, among the years it does.
  `warm_soil_never` says whether the soil warms that far: true where it does not in most years,
  false where the day is stored, and null where nobody has worked it out yet. The day is null
  unless the marker is false. A null day alone cannot tell "never" from "not yet".
- **The seed check.** A crop whose germination minimum is 15.6 C or more is held when the warm soil
  day leaves less than a week of its sowing window, counting the window's last usable day, and held
  outright where the soil never warms that far. The day is a median, so soil that warms two days
  before the close is still cold at the close in about half of years: Fairbanks sweet corn, warm
  soil Jun 5 in a window closing Jun 6, is held. The week counts only when the soil warms after
  the window opens. Soil warm on or before the opening day is warm for the whole window, so the
  crop is never held, however short the window.
  A cooler crop, or a cell whose marker is null, is checked against the ten-degree soil day as
  before.
- **The backfill.** `pnpm climate:backfill` derives both days for every stored cell that lacks the
  warm nights day or the marker, and writes only the null fields. It needs the secret key, so it runs outside the gate, by hand.
  A second run writes nothing it did not write the first time.

## What stays

- A stored day is never overwritten, by a client or by the backfill.
- The phone still reads the stored cell back and plans against it, so the phone and the engine date
  a sowing from the same day.
- A cell that was through `guardFrostDates` is never stored.

## What this rules out

- Replacing a stored day with a fresh derivation.
- Treating a null warm soil day as "never". Only the marker says never.
- A warm soil day taken from the few warm years of a cell that is cold in most.
- Reading the 15.6 C day as the day for a crop that wants more. It is only the nearest day
  stored, so such a crop is sent a seed card a little early rather than held wrongly.
