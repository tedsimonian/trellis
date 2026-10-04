# 0039 — A planter is watered and spaced by its size

A task read the same for a 5 cm tray and a 45 cm pot. Watering gave a depth of water over the
planter, thinning and planting out gave a distance between plants, and pot-on named the planter
the plant was already standing in.

## What a planter gets

A plant in a container of the `container` kind is told to water until water runs from the bottom,
never a depth of water. A bed keeps its depth.

Its cadence is the stage's cadence, capped by how much the planter holds. Under 10 cm deep it is
every day, under 30 cm every other day, and deeper than that the stage's own. A planter that gave
no depth falls back to its volume, under 2 litres and under 15 litres. One that gave neither keeps
the stage's cadence, because absent is not a default (invariant 10). `cadenceForContainer` in
`packages/task-engine/src/watering.ts` holds the figures.

A planter holds one plant to each of its objects (`decisions/0023`), so sowing, thinning and
planting out say one plant in each planter, and never a distance. A bed keeps its distance.

Pot-on says "the pot it was raised in", not the planter the plant now stands in, and a bought
plant already standing in its final planter is not asked to pot on.

## What this rules out

- Reading the container type. It stays a label (`decisions/0031`); the kind, the depth and the
  volume decide.
- Stating a volume of water. No consulted source gives one for a planter of a known size.

## What this does not settle

- The depth and volume cut-offs above are a judgment, not a published figure. They set how often a
  task is asked and appear on no card.
