# 0087 — The check-in asks before an unseen ending stands

This amends `decisions/0046`. It ends a tender plant on the night after the last clear night the
phone knew of, when the gardener was away and no forecast named a frost. The gardener saw the plant
ended and had no way to say it was still growing.

## What was chosen

A plant the autumn ended with a last clear night, and no frost night, is marked
`ending_awaits_answer`, whether the autumn ended it as failed or harvested. The away check-in, and the
check-in before a paused space resumes, list it under "I think these ended", marked Gone or Finished
as the app ended it, and the gardener can change it to Still growing. Nothing else about the check-in
changes.

- Still growing resumes the plant through `resume_planting` and clears the mark. The phone keeps
  `kept_growing_on` on the plant, and the autumn does not end it again by an unseen ending.
- Gone or Finished, left as it is or chosen, clears the mark through `set_ending_awaits_answer`. The ending
  stays the app's: the plant has no day the gardener said, so the away screen and the diary read it
  as before.
- Both answers are sent as edits owed, like the other plant edits, and are kept until sent.

An absence that began before autumn counts too: with no autumn night held, the night the gardener went
away stands as the last clear night.

The mark is set by the same ending that records the last clear night, so a plant ended on a frost
night the weather showed is never asked about. The away check-in's opening line leaves out plants it
now asks about, but still names those in a paused space, which it does not ask about.

## What this rules out

Ending a plant on a gap in the weather and giving the gardener no way to answer.

## What this leaves open

- `kept_growing_on` is kept on the phone only. A phone restored from the account has no weather
  history, so it has no unseen ending to repeat; a plant the account holds as active stays active.
- The check-in is owed after an absence of fourteen days. A plant ended in an absence of seven to
  thirteen days keeps its mark until a later check-in asks.
