# 0028 — Sun narrows the list only where it was answered

Sun narrows the crop list again. It does so only where the gardener gave an answer. A gardener who
says they do not know is never narrowed on it: the crop stays on the list and sunlight is not judged.

This amends `decisions/0017`.

## What 0017 said that no longer holds

`decisions/0017` split the eight suitability checks in two. Four run on place and exposure alone and
stay filters: `season_length`, `space_type`, `starting_route` and `sowing_window`. Three need a
container and are marked not said until one is described. Sunlight was in neither group. It was
asked with the containers, after the plants, so nothing was known about it when the list was drawn.

`decisions/0025` moved sun ahead of the plants. So sunlight now joins the first group, on one
condition: the gardener answered it.

## An unknown sun is not judged

`sunlightMet` in `apps/app/src/garden/conditions.ts` marks sunlight not said when there is no count
of hours, and a not said mark is never a struggle. "I don't know" gives no count, and neither does a
sun question not yet reached. So the crop keeps its place on the list.

Nothing may fill that gap with a figure. Six hours would clear almost the whole catalogue, for
exactly the gardener who said they did not know. This is invariant 10.

## A list sun empties offers the nearest

Fewer than four hours fails every curated crop on sunlight. Under "Not much sun here" the list then
offers the plants that need the least sun, each marked "May struggle", with "These may struggle, but
they come closest". A plant whose only problem is sun comes before one that also misses its sowing
time, and a plant already in the space is not offered again. It is the same pattern as
`decisions/0053`. Only if none suits the gardener's goal does it offer
nothing and say the reason is sun. Every plant stays open to pick.

## What this does not change

Adding a space still asks sun after the plants. There the list is drawn with sun not said, and it is
only narrowed if the gardener walks back to it after answering.

A pick is still not withdrawn when the sun answer changes after it was made. That stays open on
[Setup a first-timer understands](https://github.com/tedsimonian/trellis/issues/547).
