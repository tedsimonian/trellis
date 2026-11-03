# 0078 — An unsized bed shows no plant count

This changes `decisions/0058`. The row no longer shows a plant count for a bed it cannot measure.

## The question

A bed with no length or width has no area to fill. The engine still counts its plants, one for
each container (`decisions/0023`). Does the row show that number?

## What we chose

- A bed whose capacity comes from the `one_for_each_container` basis shows each plant with no
  number, then asks for its size: "Radish, Basil · Add its size so I can count plants".
- A sized bed and a planter still show the number the stored planting reads.
- The bed sheet asks Length and Width first, then soil depth, most like and "Soil in it already?".

## What this does not change

The engine fallback in `decisions/0023` is unchanged, so the stored planting still holds its
count. Finishing still needs only a kind for every group (`decisions/0033`); a missing size does
not block Done.
