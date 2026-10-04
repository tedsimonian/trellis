# 0044 — A planter is watered and counted by its size

A task read the same for a 5 cm tray and a 45 cm pot. Watering gave a depth of water over the
planter, thinning and planting out gave a distance between plants, and pot-on named the planter
the plant was already standing in.

## What a planter gets

A plant in a container of the `container` kind is told to water until water runs from the bottom,
never a depth of water. A bed keeps its depth.

Its cadence is the stage's cadence, as a bed's is. A shallow planter is not asked more often,
because each watering card counts against the space's daily cap and a daily one crowds out the
other crops' cards.

Sowing, thinning and planting out in a planter say how many plants to leave in each planter, and
never a distance. A bed keeps its distance.

Pot-on and its wording are unchanged. A plant raised under cover is asked to pot on, including a
bought seedling waiting to be planted out. A plant not raised under cover is already in its final
container and is not asked.

## How many a planter holds

`decisions/0023` left containers untouched: a planter held one plant to each of its objects, the
`one_for_each_container` basis. A 60 cm grow bag of lettuce was then thinned to one plant, and the
room count said one in each.

A planter is now counted the way a narrow plot is. Its growing area is its length by its width, or
its volume over its depth. The footprint is the narrow ladder of `decisions/0023`:
`block_spacing_cm` squared, then `spacing_in_row_cm` squared, both on `.max`. A planter holds the
area over the footprint, and never fewer than one. Sharing divides it as it divides a plot.

The room count is that figure times the number of planters, divided among the crops sharing them.
`plantsPerContainerFor` in `packages/task-engine/src/capacity.ts` spreads that room count over the
planters, rounded up, and never fewer than one.

The cards for sowing, thinning and planting out in a planter say the planting's own `quantity`
over the number of planters, rounded up, and never more than that room. When that fills fewer
planters than the row holds, the card names the row by its usual label and then the count it
fills, as in "your pot 1: 1 of its 2 pots", and never tells the gardener to fill every planter.

## What stays

- A planter that holds one plant, or gave no size, reads as `one_for_each_container`, as before.
- A planter never takes the wide ladder. It is reached across, whatever its width.
- A stored `quantity` is not rewritten, as in `decisions/0023`.

## What this rules out

- Reading the container type. It stays a label (`decisions/0031`); the kind, the depth and the
  volume decide.
- Stating a volume of water. No consulted source gives one for a planter of a known size.
- A planter with no plant in it. The depth gate decides whether a crop suits it; the count does
  not.

## What this does not settle

- How often a small planter should be watered. It dries faster than a bed. The dry-spell card
  says so, and the cadence does not follow it.
