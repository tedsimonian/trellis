# 0083 — The crop bounds rest on published extremes

## What was chosen

A numeric bound on a crop record sits just clear of the most extreme figure an extension source publishes,
converted to metric. A bound that is not the extreme of a source is a unit guard, and its hint says which
unit slip it catches. The sources and the arithmetic for each bound that rests on one are in
`research/crop-bounds.md`. The code keeps one pointer line per table and no arithmetic.

## Why

The arithmetic sat in comments beside the figures. `AGENTS.md` bans a measurement in a comment, and a
comment is not where a reviewer looks for what a figure rests on.

## What it rules out

- **Evidence arithmetic in a comment.** It goes in the research note.
- **A bound with no source and no unit slip to catch.** Add the source to the note, or make it a unit guard.
