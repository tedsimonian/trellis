# 0016 — The order a gardener walks

Setup asked its questions in the order they were written, not the order a gardener thinks in. The
whole catalogue came before the narrowed shortlist, five container questions ran under one step
number, and the time question sized a list the gardener had not seen yet.

The line is now five named groups: where you are, your space, your plants, your containers, your
time. `apps/app/src/model/steps.ts` holds the groups and `apps/app/src/garden/flow.ts` walks them.

## Each group asks what the next one needs

Place gives the climate cell. Exposure and a structure say what faces the outdoor night. Those two
answers are all four of the suitability checks that stay filters need — `season_length`,
`space_type`, `starting_route` and `sowing_window` — so the crop list can be narrowed before a
container exists. The container is asked after the plants, because the picks are what should size
it. Time is asked last, where it sizes how much of each to grow rather than how long the list is.

## The shortlist comes first and the catalogue is an escape hatch

The shortlist is the screen the space questions were asked for, so it comes before the catalogue.
The catalogue is reached forwards, by the shortlist's own button, and returns to it. It is no longer
`flow.back`, which made the narrowed list look like a step past the full one.

## Before a container exists, three checks are unasked

`container_kind`, `rooting_depth` and `growing_medium` need a container. Drawn before one is
answered, they are marked not said rather than unmet, so no crop is refused for a container nobody
has described. They are asked again, with an answer, once the container questions have run.

## The shortlist offers six until the gardener has said their time

`SHORTLIST_SIZE_CURVE` turned minutes a week into a number of crops, and there are no minutes yet
when the list is drawn. Six is what the curve gives an hour a week, which is the middle of the five
bands the app has ever offered. Assuming the ten minutes the time control opens at would offer two
crops to everyone, which is a thinner answer than the question deserves.

## What this leaves open

The container step is still the old five questions. Recommending a kind, a depth and a count from
the picks, grouped where the picks disagree, is the rest of the decision on
[tedsimonian/trellis#524](https://github.com/tedsimonian/trellis/issues/524) and it has not been
built.

Sun sits with the container questions because it is a fact about where the container stands, and
because it can no longer narrow the crop list from there. Whether it belongs beside the container
recommendation instead is worth watching once that is built.

The step counter still counts screens. The groups are named here and in the issue, not in the app.
