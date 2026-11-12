# 0103 — An unanswered look is taken as seen

A stage that waits on a look advanced only on an answer. A gardener who did every job but left the
questions had a plant stand on one stage all season, with no harvest, thinning or second sowing.

## What was chosen

`standingOn` projects past a look once the stage's longest typical length and one question window
(its longest minus its shortest) have passed since the stage began. The plant is taken to have
reached the stage the look was about. The projection is stateless, like a timed stage.

For a week after the plant is taken to have moved on, the engine raises one `observe.assumed.*`
card saying so. `standingOn` reports the last stage it assumed, so a stage the gardener set is never
announced. In that week the phone does not store the assumed stage, so the mark is still there to
read. The card is a question about the plant: it skips the pass caps as a stage check-in does
(decision 0098). Its one answer, "Not yet", sets the plant back a stage through decision 0047, which
restarts the count. On a germination card it first offers a second sowing, since the seed is past
its longest germination time.

## What is not settled

A "Not yet" answer to the look does not restart the count, so the projection can overrule it. That
is a gap, not the choice. Closing it needs the answer history in `standingOn` on the phone and on
the account, and the account reads answers only for cards still open.

## What this rules out

A stored marker that a stage was assumed. A second write path for the stage.
