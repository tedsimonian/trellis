# 0101 — An unanswered look is taken as seen

A stage that waits on a look advanced only on an answer. A gardener who did every job but left the
questions had a plant stand on one stage all season, with no harvest, thinning or second sowing.

## What was chosen

`standingOn` projects past a look once the stage's longest typical length and one question window
(its longest minus its shortest) have passed since the stage began. The plant is taken to have
reached the stage the look was about. The projection is stateless, like a timed stage, so the stored
planting is unchanged.

On the day of the projection the engine raises one `observe.assumed.*` card saying so. Setting the
plant back a stage (decision 0047) restarts the count.

## What this rules out

A stored marker that a stage was assumed. A second write path for the stage.
