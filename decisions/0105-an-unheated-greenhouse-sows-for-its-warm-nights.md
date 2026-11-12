# 0105 — An unheated greenhouse sows a tender plant for the day its nights are warm

This amends `decisions/0051`.

Picked on scenario audit 5, item N17. Boston tomatoes were told "about 5 weeks" indoors, then
waited 11 to 12 weeks, because the sowing counted back from a frost date and the greenhouse held
the plant until nights reached 10 C.

## What changes

- **A new climate field.** `warm_nights_day_of_year` is the usual day after the last night under
  10 C before midsummer. It is the median of the thirty years, a year still cold at midsummer
  counting as midsummer, and null where that median is midsummer.
- **The plant-out day.** In an unheated greenhouse, a tender or very tender crop's plant-out day is
  the later of its frost-anchored day and that day. The indoor sowing window counts back from it.
- **Stored cells.** The migration backfills the cells in `data/climate`. A client never sets the
  field on a cell that is already stored.
- **The phone plans against the stored cell.** Cells are shared rows, and a client never rewrites
  one, so a gardener's garden may land in a cell another gardener stored first. Once signed in and
  the garden is written, the phone reads its place's stored cell back and replans against it, so
  the phone and the engine date a sowing from the same day, even when the stored cell has no value
  for the field.

## What stays

- The seven-night hold on a transplant card is unchanged.
- Without the field, the plant-out day is the frost-anchored day.
- Heated greenhouses, outdoor beds and hardy crops are dated as before.

## What this rules out

- Counting a tender crop's indoor weeks from a frost date in unheated glass.
