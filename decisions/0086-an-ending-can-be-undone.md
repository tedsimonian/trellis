# 0086 — An ending can be undone

After the few-second Undo, a plant marked died, pulled out or finished could not come back. The
account refused to amend an ending (`supabase/migrations/0029`), so the phone had no way to follow.

## What was chosen

A plant the gardener said had ended can come back the day they said it. Its menu offers Bring it
back until midnight on the phone, then only Remove. The plant returns active, on the stage it
had. The phone replans from today, and the diary line for the ending goes with it.

The account follows through `unend_planting`. It writes only where the gardener said the ending
(`ending_said`) and the day sent is the day the ending was given, within a day of the server's own.
Anywhere else it answers without a write, as `set_planting_unsown` does. The phone sends it as a
step back, kept and dropped the way the others are, and forgets that the ending was sent so a second
ending is sent again.

## The absence ending

The same migration gives the work that asks before ending a plant the app did not see die. A plant
the app ended is resumed through `resume_planting`, on any day, and only where the ending was not
the gardener's. `plantings.ending_awaits_answer` records that such an ending waits for the answer,
and `set_ending_awaits_answer` sets and clears it. Nothing on the phone reads or writes either yet.

## What this rules out

Bringing a plant back after the day it ended. The plant's plan is rebuilt from today, so an old
ending reopens nothing.

Bringing back a plant removed after it ended. A removal is not an ending, and the removal writes the
same status the pulled-out ending does, so the account cannot tell them apart.
