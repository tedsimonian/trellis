# 0036 — The same questions after setup

Adding a container after setup asks what setup asks, in the same words, and lets the same things go
unsaid. A container's own screen labels its rows the way the setup card does.

Picked on [Ask the same questions after setup](https://github.com/tedsimonian/trellis/issues/577),
part of [Say what you are growing in](https://github.com/tedsimonian/trellis/issues/570).

## Adding a container

- The type is asked right after the kind, with the setup card's heading and choices.
- The type, the depth, a bed's length and width, and whether a bed has soil in it can each be
  skipped. The floor is a kind and a count, the same as setup, where a gardener finishes with only
  a kind. Material keeps its own "I would rather not say".
- Whether it has soil in it is asked of a bed and not of a planter, as setup does. A planter nobody
  answered is read as empty, so it still gets a task to fill it.
- The name carries the depth when one was given: `one 15 cm planter`, as setup writes it. This
  closes the gap `decisions/0021` left open. With no depth the name is the count phrase alone, as a
  setup container with no depth already is.

## A container's own screen

- Rows use the setup card's labels: What it is, Most like, Made of, Length, Width, Depth, Soil in it
  already. Soil answers read as setup's choices do.
- Most like shows the type, or Not said yet.
- Depth always shows, and so do a bed's length and width. An unsaid one reads Not said yet and opens
  the same question as a said one, so a depth left out of setup can be given later.

## What this does not settle

- Changing the kind, the type or the material after the container is written. None of the three
  could be changed there before this, and the type is a label like the material
  (`decisions/0031`). Changing the type needs its own write to the account.
- Showing a container as one plain sentence. That arrives in setup with
  [The containers step becomes a row per plant](https://github.com/tedsimonian/trellis/issues/582),
  and the container list should read the same sentence once it does.
