# 0104 — An unheated greenhouse sows a tender plant for the day its nights are warm

This amends `decisions/0051`.

Picked on scenario audit 5, item N17. Boston tomatoes were told "about 5 weeks" indoors, then
waited 11 to 12 weeks, because the sowing counted back from a frost date and the greenhouse held
the plant until nights reached 10 C.

## What changes

- **A new climate field.** `warm_nights_day_of_year` is the usual day after the last night under
  10 C before midsummer. It is the median of the thirty years, and null where no year has one.
- **The plant-out day.** In an unheated greenhouse, a tender or very tender crop's plant-out day is
  the later of its frost-anchored day and that day. The indoor sowing window counts back from it.
- **Stored cells.** A stored cell with no value for the field is filled from the next cell sent
  for it. A stored value is never replaced.

## What stays

- The seven-night hold on a transplant card is unchanged.
- Without the field, the plant-out day is the frost-anchored day.
- Heated greenhouses, outdoor beds and hardy crops are dated as before.

## What this rules out

- Counting a tender crop's indoor weeks from a frost date in unheated glass.
