# 0119 — Bought plants are grouped on their longest run

This amends `decisions/0095`. It grouped bought plants on the day each would start hardening off.
Since `decisions/0106` that day moves: a bought plant's run is 9 days in settled weather and its
stated length otherwise, and the answer changes as the forecast does. Starts moved, so the groups
moved. One group could start before the next was settled, and plants that plant out two days apart
started a week apart.

## What was chosen

- **Grouped on the longest run.** Bought plants in one space are grouped on the day each would
  start on its stated run, which the forecast does not move. Plants whose days fall within a week
  of the earliest of them are one group.
- **Started on the latest own day.** A group starts on the latest day any of its plants would
  start on the run it has today. No plant starts before its own day. A plant can wait more than
  a week past its own day when a later plant in its group has the short run.

## What it rules out

- A group that splits, or gains a plant, because the forecast changed a run length.

## Not changed

Each crop still plants out on its own day, and a run under way is never moved, as `decisions/0095`
says.
