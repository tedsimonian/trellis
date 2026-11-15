# 0112 — A frost ending is asked about too

This amends `decisions/0087`. After a nine-day trip with a frost the weather showed, the plants the
frost ended were not in the check-in, so the gardener who had covered one had no way to say it lived.

## What was chosen

Every plant the autumn ends is marked `ending_awaits_answer`, whether the weather showed the frost
night or only a last clear night. The check-in lists it under "I think these ended", and the
gardener can change it to Still growing. A frost ending shows the line "Frost on" and the frost day,
where a gap in the weather shows "Ended some time after" and the last clear night.

Still growing, from `kept_growing_on`, counts as kept for every night before the day it was said:
no frost or gap on those nights ends the plant again. A frost or freeze after that day still ends it,
and is asked about at the next check-in.

The away check-in's opening line now leaves out the plants it asks about, frost endings included.

## What this rules out

Ending a plant on a frost the gardener was away for and giving them no way to answer.

## What this leaves open

A plant a frost ended while the gardener was home is asked about too, at the next check-in.
