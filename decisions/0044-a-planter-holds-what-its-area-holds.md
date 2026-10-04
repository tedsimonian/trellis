# 0044 — A planter holds what its area holds

`decisions/0023` left containers untouched: a planter held one plant to each of its objects, the
`one_for_each_container` basis. A 60 cm grow bag of lettuce was then thinned to one plant, and the
room count said one in each.

A planter is now counted the way a narrow plot is. Its growing area is its length by its width, or
its volume over its depth. The footprint is the narrow ladder of `decisions/0023`:
`block_spacing_cm` squared, then `spacing_in_row_cm` squared, both on `.max`. A planter holds the
area over the footprint, and never fewer than one. Sharing divides it as it divides a plot.

`plantsPerContainerFor` in `packages/task-engine/src/capacity.ts` gives the count for one planter.
The room count is that figure times the number of planters.

The cards for sowing, thinning and planting out in a planter say the planting's own `quantity`
over the number of planters, rounded up, and never more than that room.

## What stays

- A planter that holds one plant, or gave no size, reads as `one_for_each_container`, as before.
- A planter never takes the wide ladder. It is reached across, whatever its width.
- A stored `quantity` is not rewritten, as in `decisions/0023`.

## What this rules out

- A planter with no plant in it. The depth gate decides whether a crop suits it; the count does
  not.
