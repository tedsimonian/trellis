# 0040 — A container is named for what it is

Amends `decisions/0021` and `decisions/0037`. Picked on the UI audit, finding F6.

A container's name is its type, or its kind when no type was said, plus a number only where two
share the word: `Raised bed`, `Pot 1`, `Pot 2`. A space is `My garden` until the gardener names it.
`one 6 in bed` and `Planters and beds` read as machine output on a title, a plant row, a task and
the diary.

## What changed

- The name setup writes is `containerBaseName` in `packages/domain/src/container-name.ts`, in
  sentence case. Two containers with the same base are numbered in the order setup lists them. One
  alone is not.
- A container added later takes the base name if neither it nor any numbered `Base N` exists.
  Otherwise it takes the first free `Base N`, counting from `Base 1`.
- The depth and the count are no longer in the name. The container screen shows them as a subtitle:
  `3 pots · 6 in deep`. The name field on the card follows the type, not the depth or the count.
- A task sentence says `your raised bed`. `containerInASentence` writes the slot, so a template says
  `{container_label}` with no article. A name the gardener typed is used as typed, after `your`.

## Matching stays safe

`decisions/0021` put the depth in the label so two containers would not share a fingerprint in
`unmistakableContainers`. The number does that job now. Two groups of one type in a space always get
different numbers, and an added container never repeats a name already held. Nothing in
`link-space.ts` changes. A repeated name the gardener typed is still dropped, not guessed
(`decisions/0037`).

## What this rules out

Rewriting a stored name. A name is still written once and never re-derived, so a container made
before this change keeps `one 15 cm planter`. A sentence never repeats that: a label of exactly the
old machine shape reads as the type or kind alone, `your planter`. A task already written keeps the
words it was written with.

The label no longer holds the depth, so a depth change leaves the name correct. That removes the
stale-depth case `decisions/0021` listed.

## It fits the name ceiling

The longest default is `Open ground 10`, fourteen characters, well under `NAME_MAX_CHARS`.
