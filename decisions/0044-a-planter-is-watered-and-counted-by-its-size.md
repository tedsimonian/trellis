# 0044 — A planter is watered and counted by its size

A task read the same for a 5 cm tray and a 45 cm pot. Watering gave a depth of water over the
planter, thinning and planting out gave a distance between plants, and pot-on named the planter
the plant was already standing in.

## What a planter gets

A plant in a container of the `container` kind is told to water until water runs from the bottom,
never a depth of water. A bed keeps its depth.

Sowing, thinning and planting out in a planter say how many plants to leave in each planter, and
never a distance. A bed keeps its distance.

Pot-on and its wording are unchanged. A plant raised under cover is asked to pot on, including a
bought seedling waiting to be planted out. A plant not raised under cover is already in its final
container and is not asked.

## How often a planter is watered

A planter holds less mix than a bed, and the water it holds goes with the depth of that mix. Every
planter is watered more often than a bed of the same crop at the same stage. A planter's cadence
is the stage's cadence times its depth over 30 cm, rounded to a whole day, at least one day
under the stage's cadence, and never under 1 day. The 30 cm is the depth of the raised bed in the
fixtures, the depth the stage cadences were written for. The cap holds the deep pots below a bed:
a 45 cm pot of a 6-day stage is watered every 5 days, a 15 cm pot every 3, and a 5 cm tray every
day. A 1-day stage stays at 1 day, because no planter is watered twice a day.

The depth is the container's `depth_cm`. Without one, it is the volume over the footprint when the
length and width are given. With neither, the planter is watered one day sooner than the stage's
cadence, the same as a planter at the cap. A planter of unknown depth is still a planter, so it is
still watered more often than a bed; the depth is not guessed, as invariant 10 asks. The rule is a
straight proportion, not a measured curve. No source consulted gives watering days by pot depth,
so the figure is reasoned from the mix holding water by depth, and `mixDepthCm` and
`planterCadenceDays` in `packages/task-engine/src/watering.ts` are the one place to change it.

One card waters every planter that is due. A shallow planter on its own card each day would take
a space's 3 daily cards from the other crops, as each crop in each planter was its own job. The
planters of a space are now one job for each of `water.outdoor`, `water.indoor` and
`water.greenhouse`. When one crop in one planter is due, its card reads as before. When more than
one is due, a single card, `water.outdoor.planters` or its two siblings, names the plants and
asks for each planter to be watered until water runs from the bottom. The card carries the ids of
the plantings it covers in its `planting_ids` slot, and answering it marks each of them watered.
A planter not yet due is not on the card and is not marked. An open card holds back a new one only
when it already names every planting the new one would water, so a planter that falls due while
another planter's card is open is asked that day. A planter already named by an open card is left
off the new one, so no planter is asked twice. When every planter due is already on an open card,
only the first is proposed, and that open card holds it back.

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
- A daily watering card for each shallow planter.
- Stating a volume of water. No consulted source gives one for a planter of a known size.
- A planter with no plant in it. The depth gate decides whether a crop suits it; the count does
  not.

## What this does not settle

- Whether the container type changes the cadence beyond the kind. A terracotta pot or a fabric
  grow bag dries faster than a plastic one of the same depth. The kind and the depth are the only
  inputs, and no consulted source puts a figure on the type.
- A watering card for a mixed garden. The planters share one card, and the beds keep one card for
  each crop in each bed.
