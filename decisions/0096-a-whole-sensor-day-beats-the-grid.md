# 0096 — A whole sensor day beats the grid

Picked on the devices design, phase 1.

A gardener with a rain gauge should not get a watering card for rain the grid invented, or miss one
for rain the grid missed. The day screen and the push both plan from the same forecast, so the
gauge's days go into it at plan time.

## What changed

- **A sensor overrides the grid for rain.** `withSensorDays` writes a whole sensor day into the
  forecast's `recent_rain`. `recentRainAsOf` already prefers that over a predicted day.
- **Order of trust, per day and quantity.** The gardener's own answer first, then the sensor, then
  the grid. This matches `weather_observation_source`, where a confirmed answer beats the grid.
- **A day counts only if it is whole.** A sensor day is used when its readings cover at least 0.9
  of the garden's local day (`SENSOR_DAY_COVERAGE_FLOOR`). A shorter day is absent and the grid
  stands. Absent is never zero: a gauge offline all afternoon is not a dry afternoon.
- **Missing is silence.** A missing sensor day falls back to the grid and never withdraws a card.
- **Bad values are dropped.** A negative or non-finite value is ignored, and the grid stands.
- **Stored as fetched.** The overlay runs at plan time. The stored forecast keeps the shape the
  grid gave it, so the phone's stored wire shape is unchanged.
- **Retention.** Raw readings are kept two weeks, enough to rebuild a week of days. Sensor days are
  kept about 400 days, since the frost history reaches back to spring.

## What it rules out

- Storing the overlaid forecast, which would hide the grid's own value and change the stored shape.
- Counting a partial day, or reading a missing day as no rain.
- A sensor day that withdraws a card because it is absent.
