# 0104 — A "Not yet" to a look restarts its window

Amends `decisions/0103`.

Decision 0103 left a gap. A gardener who answered "Not yet" to a stage look was still overruled
once the stage's longest typical length and one question window had passed since the stage began.

## What was chosen

The latest "Not yet" to a stage look sets the day the unanswered window counts from. `standingOn`
reads it from `Planting.look_said_not_yet`, a stage and a day, and counts from the later of that day
and the day the stage began. Only the hop into the stage the look was about reads it. A look for any
other stage, or a card that is not a stage look, changes nothing.

The phone derives the field from its answer log, the way it derives a "Done" to a look. The engine
derives it each pass from the `answers` rows of the space. On both, only the latest answer to a card
stands, and a later "Done" to the same look ends the "Not yet". Neither stores it on the account.

## What this rules out

A stored column for the answer. A change to a stage the gardener set. Delaying the next ask:
that still counts from the day the stage began.
