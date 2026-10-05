# 0047 — A plant can be set back a stage

The phone projects a plant forward from the day it entered its stage, so a plant entered long ago
can read as Flowering while it is still a seedling. The Plant screen only offered later stages, and
`advance_planting_stage` ignored a stage at or behind the recorded one, so neither the phone nor the
account could be corrected.

## What was chosen

The Plant screen offers every stage of the crop except the one the plant is projected to stand on.
Picking one records that stage and today as the day it entered it, on the phone and, through
`advance_planting_stage`, on the account. The function states where the plant stands. Only the same
stage on the same day writes nothing, so a repeated send is safe.

Going back is the only move that withdraws work. The phone moves the plant's unanswered, still-open
cards that are not weather cards into the withdrawn list and replans from today, so the earlier
stage's jobs come back as the engine would raise them. Answered cards and weather cards are left to
the rules that already govern them (invariants 7 and 12). The account closes a later stage's open
card the way it closes any card that no longer fits, through revalidation or expiry.

## What this rules out

A second write path for a backward move. The check-in on return still offers only later stages.
A stage change does not touch a task row directly (invariant 8).
