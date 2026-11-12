# 0097 — A day held for weather is not a missed day

Extends `decisions/0074`. Picked on scenario audit 5, N6.

A tomato's hardening off was held four days for frost and cold nights, with no card on the day
screen. Then the app asked "Did you harden off the cherry tomato?" and offered a restart at day 1.
The gardener had been given nothing to do.

## What changes

- **The count.** `missedDays` leaves out each day since the last confirmed step on which the
  weather would have held the pending step. The weather test is the one that holds today's step,
  so a night held because no model answered on frost is held, not missed.
- **Which rows.** The context carries `weatherBefore`, the rows for days already gone. The phone
  keeps each forecast row as it was issued. The server has only the past week Open-Meteo sends
  with each forecast, which is the weather as measured, not as forecast. A single day with
  no row, with a row the day before and the day after, counts as held, because the app held the
  step that day and said the forecast was silent. For yesterday, today's row is the day after. A longer run of days with no row is a gardener
  away past the stored forecast, so those days still count as missed and the gardener is asked.
- **The server's margin.** A measured day can come in just above the line its forecast held at.
  So on the server a past day also counts as held when it came within 3 C of a hold line: a day
  under 10.2 C for a daytime step, a night under 3 C for any overnight step, and a night under
  10.2 C for a tender plant. The phone reads its issued rows with no margin.
- **The answer.** "Yes, I kept going" counts the days the card asked about, not every day since
  the last step.
- **The day screen.** A held step says why: "No hardening off tonight. Frost is likely.", or the
  cold-night or cold-day line, or that the forecast doesn't say if it will freeze or be warm
  enough. It is a held note, `hardening_waits_for_weather`.

## What it rules out

- Asking about days the app held.
- Crediting a "yes" with days the app held.
- Treating a run of days with no stored row as held.

## What it costs

The server sees only the past week, so a day held longer ago than that counts as missed there. Its
margin may also count a day as held that the app let go ahead, so the server asks a little later
than the phone would.
