# 0054 — Indoors a seedling is not potted on

Amends `decisions/0039` and `decisions/0044`. Picked on the product audit, gap 12.

0039 kept the pot-on indoors: a seedling that filled its tray first was still potted on. 0044 asked
every plant raised under cover to pot on. Under a grow light, kale then took three steps: start the
seeds indoors, move them to bigger pots, then transplant them into the planter. Indoors the planter
is in the same room, so the bigger pot is only moved again.

## What changes

- **Pot-on.** A plant whose space keeps no outdoor season, indoors or in a heated greenhouse, is
  not asked to pot on. The seedling moves from its tray straight into its own container, on the
  timing 0039 gives. `potOnHold` in `packages/task-engine/src/generate.ts` holds it.
- **The transplant card.** It no longer says "in each". With one planter, "in each" is wrong. When
  more than one planter is filled, the label names the count, as in "each of 3 pots", and never
  more planters than the gardener said they have.

## What stays

- A space that keeps the outdoor season, an unheated greenhouse included, is still asked to pot
  on, and still not when planting out is less than 14 days away.
- The sowing and thinning cards in a planter still say "in each planter".
