# 0102 — Sun hours scale the water an outdoor planting is given

This amends `decisions/0044` and `decisions/0090`. Sun hours used to choose only the plant list. A
tomato in 4–6 hours of sun was given the same water as one in full sun.

## What changes

The weekly need is first scaled by evaporation, kept inside the existing 0.5 to 2 range, so cool,
wet weather still asks for half at least and a desert summer for twice at most. That result is then
multiplied by a factor from the space's `sun_hours_estimate`: 0.6 under 4 hours, 0.8 from 4 up to
6 hours, 1 from 6 hours up. The factor sits outside the range, so less sun always means less
water, in a hot spell and in a cool one. A space with no sun answer is unscaled (invariant 10).
Only outdoor spaces are scaled; an indoor space and a greenhouse are not watered against the
weather.

When the forecast has no evaporation figure, the reference rate stands in, so a part-sun space
is still scaled. A full-sun space with no figure is unchanged.

## Where the figure comes from

The factors are reasoned, not measured. Shade cuts the energy that drives evaporation, and the
bands follow the app's sun answers. `SUN_EVAPORATION_SCALE_BANDS` in
`packages/domain/src/constants.ts` is the one place to change them.

## What this rules out

- Moving ripening or any stage date for part sun. Only the water amount changes.
- Scaling by `shade_level`. Only the sun hours are read.

## What this does not settle

- Whether 0.6 and 0.8 are right for a given crop. No crop record states a part-sun water need.
