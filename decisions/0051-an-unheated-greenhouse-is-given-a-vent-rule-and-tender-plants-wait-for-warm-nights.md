# 0051 — An unheated greenhouse gets a vent rule, and tender plants wait for warm nights

An unheated greenhouse was told to hold 60 to 65 F at night. It cannot. It sits close to the
outdoor low by dawn (`decisions/0042`). A bell pepper was also told to go in on 19 April, when
Minneapolis nights were still near freezing. A third card asked for the thermometer's high and low,
and the app has no way to take a number.

## What changed

- **Heated greenhouse.** Unchanged. It keeps the day and night band.
- **Unheated greenhouse.** The condition card says "Open the vents above" the crop's day ceiling and
  "Close them before dark". It states no night figure.
- **Tender plant-out.** A plant whose frost tolerance at its stage is `tender` or `very_tender` is
  held while any forecast low in the next seven days is under 10 C. Nights the forecast does not
  reach count as silence, not as cold.
- **Thermometer read card.** Removed. The `greenhouse.read` family stays in the enum because it is a
  database type; no rule raises it. A number input is what would bring it back. A released card
  built from it is cancelled by `supabase/migrations/0086_a_retired_thermometer_card_is_closed.sql`.

## What it rules out

The 10 C line is one figure for every tender crop, taken from the usual advice to wait for nights
above 50 F. A crop that stands colder nights needs its own figure on its record first.
