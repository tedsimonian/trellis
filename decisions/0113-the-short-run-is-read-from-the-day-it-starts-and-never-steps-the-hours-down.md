# 0113 — The short run is read from the day it starts and never steps the hours down

This amends `decisions/0106`. It read the next `FORECAST_HORIZON_DAYS` nights from the day the card
was drawn. The buy card is drawn the day before hardening starts, so it read one night the run
never sees and left out the last one. A frosty night in only the first window gave a card that said
14 days and a run of 9.

## What was chosen

- A bought plant that has not started hardening off has its nights read from the day the short run
  starts, or from today when that day has come, to the end of the forecast. The short run starts
  `BOUGHT_PLANT_SHORT_HARDENING_DAYS` before the plant-out day.
- When that start is beyond the forecast, no night of the run is known, so the full run applies.
- A run that lengthens keeps today's hours at least as high as the hours the card showed yesterday.
  The longer ramp climbs more slowly, so without this the hours step down on the day it lengthens.
  The hours shown yesterday are read from the run the plant was on, stored with the last answer.

## What it rules out

- A card that promises 9 days from nights the run does not see.
- A card that asks for fewer hours outside than the day before.

## Not changed

A run still lengthens and never shortens, as `decisions/0106` says. The buy card does not know the
night after the forecast ends, so a cold night there can still lengthen a run once it has started.
