# 0115 — The short run is read from the day it starts and never steps the hours down

This amends `decisions/0106`. It read the next `FORECAST_HORIZON_DAYS` nights from the day the card
was drawn. The buy card is drawn the day before hardening starts, so it read one night the run
never sees and left out the last one. A frosty night in only the first window gave a card that said
14 days and a run of 9.

## What was chosen

- A bought plant that has not started hardening off has its nights read from the day the short run
  starts, or from today when that day has come, to the end of the forecast. The short run starts
  `BOUGHT_PLANT_SHORT_HARDENING_DAYS` before the plant-out day, or on the later start it shares with
  the other bought plants in the space, as `decisions/0095` says.
- When that start is beyond the forecast, no night of the run is known, so the full run applies.
- No day of a run asks for fewer hours outside than the most a card in that run has asked for.
  The longer ramp climbs more slowly, so a run that lengthens holds its hours until the ramp
  catches up. The hours asked for are stored on the planting with each answer, beside the run
  length, and cleared when the run starts again.
- A run that has reached its nights out keeps its length. A cold night that enters the forecast
  after the first night out does not lengthen it, so the plants are never sent back to daytime
  hours after a night outside.

## What it rules out

- A card that promises 9 days from nights the run does not see.
- A card that asks for fewer hours outside than the day before.
- A daytime card after a night out.

## Not changed

A run still lengthens until its first night out and never shortens, as `decisions/0106` says. The buy card does not know the
night after the forecast ends, so a cold night there can still lengthen a run once it has started.
