# 0114 — A card names the gauge when it decided

Extends `decisions/0096`. Picked on sensor audit round 7, S6.

A gardener with a rain gauge had a watering card held for rain, or brought back, and nothing said
the gauge was why. The day screen spoke of rain as if the forecast had measured it.

## What changes

- **The held note.** `rain_fell` carries `measured_by`: `gauge` when every day it counted was a
  whole sensor day, otherwise `forecast`. One missing gauge day makes it `forecast`, so the app
  never credits a gauge for a day it did not read.
- **The rest line.** A gauge note reads "Your gauge measured enough rain in the last 3 days."
- **The water card.** When the gauge measured every day of the window, the "Why now?" line reads
  "Your gauge didn't measure enough rain in the last 3 days, and there isn't enough in the
  forecast." It uses no figure, so a change of units cannot leave it stale.
- **Stored notes.** A `rain_fell` note stored before this reads as `forecast`. The stored wire
  shape is lifted on read, so `SEASON_KEY` stays.

## What it rules out

- A diary line for a skipped card. The diary is written only on a status change.
- A gauge credit for a window the gauge only partly covered.
- A "Why now?" line on the planter and bed round cards, which have no weather clause.
