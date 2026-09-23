# 0033 — A gardener can finish without a depth

Setup now finishes once every group of plants has a container of a kind. Depth, material, size and
fill are still asked, and none of them holds the finish button.

This amends `decisions/0025`.

## What 0025 said that no longer holds

`decisions/0025` made the containers screen the last one, and said its finish button stays off
until every container is described. Described meant a depth for every container, and a depth, a
length, a width and a fill answer for every plot. Before that move the gate blocked nothing, because
the last screen was time. After it, a gardener who did not know how deep their bed was could not
finish setup at all. Nobody chose that.

The floor is now a kind. [Say what you are growing in](https://github.com/tedsimonian/trellis/issues/570)
settled it as a kind and a type. The type does not exist yet; it arrives with
[A container type, carrying no behaviour](https://github.com/tedsimonian/trellis/issues/571), which
adds it to this floor.

## An unknown depth is not judged

Depth is the one fact that refuses a plant a home (`decisions/0019`). A container with no depth
cannot run that check, and a check that cannot run is silence, never no. `decisions/0028` settled
the same shape for sunlight, and invariant 10 is the rule under both.

- `rooting_depth` is marked not said when a container the plant could go in has no depth, and none
  with a depth is deep enough. A measured container that is deep enough still passes.
- Capacity's depth condition is not known, so it never refuses the plant.
- A plant that needs a depth goes into a container measured deep enough before one with no depth.
- Nothing fills the gap with a figure. A guessed depth is how a tomato ends up in a seed tray.

## How many plants fit

A container with no depth still gets one plant per object, as every container always has. A plot is
counted by its growing area, and that area does not need a depth:

- A plot with a length and a width is counted from them.
- A plot with a volume and a depth, as every fixture has, is counted as before.
- A plot with neither still falls back to one for each container, as `decisions/0023` says.

## What this changes underneath

`containers.depth_cm` may be null. A depth band still needs a figure beside it, as a length band and
a width band already did. The stored season only widens, so every phone's stored garden still reads
and `SEASON_KEY` does not move.

## What this does not change

A container with no depth cannot yet be given one from its own card. That is
[Ask the same questions after setup](https://github.com/tedsimonian/trellis/issues/577). Adding a
container after setup still asks for a depth.
