# 0048 — A Done can be changed the day it was given

After the few-second Undo, an answer could not be taken back. A written Done has already moved the
plant on: its stage, the day it was last watered, the jobs it has had done. A gardener who tapped
Done by mistake had a plant the phone thought was watered or flowering, and a plan built on that.

## What was chosen

A diary entry for a Done given today offers Change answer. The gardener picks Not today or Didn't do
it. That is a new answer to the same card, held behind Undo like any other. When it is written, the
phone puts the plant back as it was before the Done and replans from today.

To do that the phone keeps a copy of each plant the card can change, taken the moment a Done is
written and before anything acts on it: the card's own plant, the plants a supply card covers, and
the plants hardening off beside it. It also keeps the id of the batch a succession sowing would
add. The copy lives on the phone under its own key and only for the day the answer was given.
Taking the answer back restores each copied plant except its container and count, which the
gardener may have changed since, and removes the batch if that Done added it. A plant the gardener
has said is over since then keeps its ending. Every answer still standing is then applied again,
as it is whenever the log changes, so a later answer to the same plant today is not lost.

## How the diary stays append-only

Nothing in the log is edited or removed. A Done followed by a later answer to the same card can only
come from a change, because a settled card offers no other answer. So the diary draws such a Done as
it was, and after it an entry saying what it was changed to. A second phone and a restored phone
read the same two rows from the account and draw the same two entries.

## What this rules out

Changing an answer from an earlier day. The copy is kept for today only.

Changing an answer this phone did not give, or gave before the copy existed. With no copy there is
nothing to put back, so the entry offers no change.

A new kind of answer, or a new column on `answers`. The change is a Not today or a Didn't do it row,
sent the way `decisions/0045` sends every answer. The account's own plant rows and task status are
left to the edits that already follow the phone's plant.
