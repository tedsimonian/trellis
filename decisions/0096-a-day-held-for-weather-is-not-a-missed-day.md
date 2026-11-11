# 0096 — A day held for weather is not a missed day

Extends `decisions/0074`. Picked on scenario audit 5, N6.

A tomato's hardening off was held four days for frost and cold nights, with no card on the day
screen. Then the app asked "Did you harden off the cherry tomato?" and offered a restart at day 1.
The gardener had been given nothing to do.

## What changes

- **The count.** `missedDays` leaves out each day since the last confirmed step on which the
  forecast would have held the pending step. The weather test is the one that holds today's step,
  so a night held because no model answered on frost is held, not missed.
- **Which rows.** The context carries `forecastBefore`, the forecast rows for days already gone.
  The phone keeps them. The server builds them from the past week Open-Meteo already sends with
  each forecast. A day with no row still counts as missed.
- **The day screen.** A held step says why: "No hardening off tonight. Frost is likely.", or the
  cold-night or cold-day line. It is a held note, `hardening_waits_for_weather`.

## What it rules out

- Asking about days the app held.
- Treating a day with no forecast row as held.

## What it costs

The server sees only the past week, so a day held longer ago than that counts as missed there.
