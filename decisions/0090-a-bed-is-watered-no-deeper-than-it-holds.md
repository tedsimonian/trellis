# 0090 — A bed is watered no deeper than it holds

This amends `decisions/0044`. A shallow bed in heat can now be watered more often than a planter
of the same crop at the same stage.

In desert heat a raised bed 15 cm deep was asked for 76 mm of water once a week. The evaporation
scale raised the weekly need and left the stage's cadence alone, so one watering carried the
whole week. A shallow bed cannot hold that: the water runs
through the mix and the bed is dry again in two or three days.

## What a bed gets

One watering never gives more than the bed's mix holds. The cap is 1.25 mm of water for each
centimetre of mix depth, so a 15 cm bed takes 19 mm and a 30 cm bed 37.5 mm. When the need over
the stage's cadence is more than the cap, the bed is watered more often and each watering gives
the per-day need times the new cadence, rounded down to a whole day, never over the stage's
cadence and never under 1 day. The same water goes on over the week in smaller doses. A bed
that needs less than the cap is unchanged.

The depth is the same one `decisions/0044` reads for a planter: `depth_cm`, or the volume over
the footprint. A bed with neither is not capped, because the depth is not guessed
(invariant 10). A planter keeps its own cadence by depth and is not capped again.

## Where the figure comes from

The 1.25 mm is 12.5 % of the depth, about 1.5 in of water for each foot of loam, the usual
extension figure for the water a medium-textured soil holds for plants. It is a straight
proportion, not a measured curve, and it is reasoned, not measured for raised-bed mix.
`BED_WATER_HELD_MM_PER_CM` in `packages/task-engine/src/watering.ts` is the one place to change
it.

## What this rules out

- A second dose on the same day. A bed that needs more than the cap each day is watered every
  day, at its need.
- Capping a bed by its volume of water. Only depth is read.

## What this does not settle

- Sandy or clay mix. The figure is for loam; the growing medium does not move it.
