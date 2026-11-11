# 0094 — A seed card waits out every hold on its sowing

Reverses `decisions/0065` on what the heat limit reads, and amends `decisions/0063`.

Picked on scenario audit 5, item N3. Houston watermelon got "Get watermelon seeds", then the sowing
waited for warm soil until the window shut. Fairbanks sweet corn did the same. Boston summer lettuce
was held 49 days for heat, and the limit it was held by was a soil figure read against the air high.

## What changes

- **The seed card.** A seed card for a direct sowing is held while every day left in the sowing
  window is held by the sowing's own holds: cold soil, a run of seedling heat, or soil too hot to
  germinate. Each day is judged from that day's forecast, with its own three-day lookahead. The
  window must still end inside the forecast.
- **Too hot to sow.** `sowing.soil_temp_germination_max_c` is tested against the forecast soil
  temperature, not the air high. A day with no soil temperature is silence.

## What stays

- A window that ends beyond the forecast keeps its card.
- A day missing from the forecast is silence, not a reason to hold.
- A card already released is not withdrawn.
- Indoors, and in a heated greenhouse, nothing is held.
