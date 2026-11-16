# 0118 — A look the gardener keeps refusing gives way to a way out

Amends `decisions/0104`. A gardener who answered "Not yet" to every look was asked the same look
about every four days until the season ended: 55 times for lettuce shoots.

## What was chosen

A "Not yet" to a stage look counts once it is said on or after the day the plant has stood on its
stage for the stage's longest length. `Planting.look_said_not_yet` carries that count as
`past_longest_stay`. It is derived from the answers, on the phone and on the account. The phone
keeps it in its stored season, and a stored look with no count reads as none. A count belongs to the stage the look was about and to the stay it was said in, so a plant
set back a stage starts again.

At two counted answers the engine raises one question in place of the look, a card for the same
stage with the id `observe.exit.<stage>`. For a germination look the card reads "Nothing up yet?
Sow again, or take it as failed." When `sowAgainOffered` is false it is
`observe.exit.germinated.sowing_closed` and reads "Nothing up yet? Take it as failed." Every other
stage reads "Take it as failed." The gardener answers one of two:

- Sow again, offered only when `sowAgainOffered` is true. It plans a new sowing, as it does on the
  look, and `plantingAfterResowing` clears the count.
- It failed. The plant ends as `died`, the way a frost check ends one.

There is no third answer. Leaving the card unanswered is the stop. The engine raises the way out
once: not while one released in the last `RECENT_RELEASE_DAYS` is open or lapsed, and not at all
once that many days have passed since the second counted answer. After two counted answers the
engine never assumes the plant reached the stage, so no "I think it's up" card and no tasks that
follow from it.

## What this rules out

A cap on how often a look is asked that counts answers before the stage's longest length. A count
stored on the account. Ending a plant without the gardener saying so. A "Keep waiting" answer. Taking a plant as up
after the gardener has twice said it is not.
