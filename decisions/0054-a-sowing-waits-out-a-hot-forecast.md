# 0054 — A sowing waits out a hot forecast

Picked on the scenario audit, decision D-C. Phoenix was sown with beans at 41°C and radishes at
36°C.

A crop record may state `sowing.soil_temp_germination_max_c`, the hottest soil its seed germinates
in. The record states it only where a consulted source does. Today that is the University of
California table for snap bean, beet, broccoli, cabbage, carrot, cauliflower, chard, lettuce,
parsnip, pea, radish, spinach and turnip. Mustard carries cabbage's figure, because no consulted
source gives one for mustard and cabbage is the closest brassica that has one.

## What changes

A direct sowing and a next-batch sowing are held when the forecast soil temperature is at or above
that figure on the day or on any of the next three days. The card comes back on the first day the forecast
allows it, so a cool crop stops in summer and starts again in autumn while its sowing window is
open.

A day whose forecast has no soil temperature is read by its air high instead. The air runs warmer
than the soil, so on such a day the hold errs toward waiting. Reading the air high every day would
hold a spring spinach or pea sowing on any warm afternoon until its window closed.

A next-batch sowing of a crop with a heat group is now also held in a run of heat its seedlings
suffer in, as a direct sowing already was.

## What stays

- A crop with no figure is never held for heat by this rule.
- The seedling heat hold for a direct sowing is unchanged.
- Indoors, and in a heated greenhouse, nothing is held.
- A day missing from the forecast is silence, not a reason to hold.
