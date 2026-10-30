# 0054 — A sowing waits out a hot forecast

Picked on the scenario audit, decision D-C. Phoenix was sown with beans at 41°C and radishes at
36°C.

A crop record may state `sowing.soil_temp_germination_max_c`, the hottest soil its seed germinates
in. The record states it only where a consulted source does. Today that is the University of
California table for snap bean, beet, broccoli, cabbage, carrot, cauliflower, chard, lettuce,
parsnip, pea, radish, spinach and turnip.

## What changes

A direct sowing and a next-batch sowing are held when the forecast high is at or above that figure
on the day or on any of the next three days. The card comes back on the first day the forecast
allows it, so a cool crop stops in summer and starts again in autumn while its sowing window is
open.

The figure is a soil temperature and the forecast is an air temperature. The air runs warmer
than the soil, so the hold errs toward waiting.

## What stays

- A crop with no figure is never held for heat by this rule. Mustard has none, because no consulted
  source gives one.
- The seedling heat hold for a crop with a heat group is unchanged.
- Indoors, and in a heated greenhouse, nothing is held.
- A day missing from the forecast is silence, not a reason to hold.
