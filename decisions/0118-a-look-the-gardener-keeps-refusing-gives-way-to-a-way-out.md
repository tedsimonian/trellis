# 0118 — A look the gardener keeps refusing gives way to a way out

Amends `decisions/0104`. A gardener who answered "Not yet" to every look was asked the same look
about every four days until the season ended: 55 times for lettuce shoots.

## What was chosen

A "Not yet" to a stage look counts once it is said on or after the day the plant has stood on its
stage for the stage's longest length. `Planting.look_said_not_yet` carries that count as
`past_longest_stay`. It is derived the way the day is, on the phone and on the account, and is not
stored. A count belongs to the stage the look was about and to the stay it was said in, so a plant
set back a stage starts again.

At two counted answers the engine raises one question in place of the look, a card for the same
stage with the id `observe.exit.<stage>`. For a germination look the card reads "Sow again, or take
it as failed". The gardener answers one of three:

- Sow again, offered only when `sowAgainOffered` is true. It plans a new sowing, as it does on the
  look, and `plantingAfterResowing` clears the count.
- It failed. The plant ends as `died`, the way a frost check ends one.
- Keep waiting. It is a "Not yet" like the others, so the count reaches three.

At three the engine raises neither card. The way out is raised again only while it stands
unanswered.

## What this rules out

A cap on how often a look is asked that counts answers before the stage's longest length. A stored
count. Ending a plant without the gardener saying so.
