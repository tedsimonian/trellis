# 0037 — A container is named on its card

A gardener can name a container while setting up. The question sits on the container's card, behind
"Change it or say more", last after the other questions. Nobody has to answer it.

Picked on [Name a container while setting up](https://github.com/tedsimonian/trellis/issues/576).

## How it works

The field asks "What do you call this planter?" or "What do you call this bed?". It starts filled
with the name setup would write, `one 15 cm planter`, and follows the depth and count until the
gardener types. What they type is the container's label when setup writes the garden. Left alone,
or cleared, the label is the one `decisions/0021` derives. The field caps at `NAME_MAX_CHARS`, as
the space's name does.

## Why on the card

`decisions/0034` put everything but the one sentence behind "Change it or say more". A name is one
more thing a gardener may say, so it goes there. A step of its own would ask it of every container,
and most gardeners have nothing to say.

## A name the gardener repeats

Setup does not refuse a name another container already has. The rename screen after setup does not
either. A device id now matches a container first, so a repeat only reaches the fallback fingerprint
in `unmistakableContainers`, and that drops a repeated fingerprint rather than guessing. The cost is a
refused planting write on a second device, never a planting in the wrong container.

## What this does not change

- A label is still written once and never re-derived (`decisions/0021`).
- The card's heading stays the container's sentence, not its name.
- Changing the place to one with the other unit system clears every container answer, and a typed
  name goes with them.
