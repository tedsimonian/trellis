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

Sowing, thinning and planting out in a planter say how many plants to leave in each planter, and
never a distance. The count is the one capacity gives a single planter (`decisions/0044`). A bed
keeps its distance.

A bought seedling already standing in its container is not asked to pot on. The pot-on wording
changes only from "compost" to "potting mix".

## What this rules out

- Reading the container type. It stays a label (`decisions/0031`); the kind, the depth and the
  volume decide.
- Stating a volume of water. No consulted source gives one for a planter of a known size.

## What this does not settle

- The depth and volume cut-offs above are a judgment, not a published figure. They set how often a
  task is asked and appear on no card.
