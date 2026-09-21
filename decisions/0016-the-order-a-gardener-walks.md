# 0016 — The order a gardener walks

Setup asked its questions in the order they were written, not the order a gardener thinks in. The
whole catalogue came before the narrowed shortlist, and the time question sized a list the gardener
had not seen yet.

A first garden is now five named groups: where you are, your space, your plants, your containers,
your time. Adding a space is four: the place is already known, and it ends with the space's name
instead. `apps/app/src/model/steps.ts` holds the groups and `apps/app/src/garden/flow.ts` walks
them.

## Each group asks what the next one needs

Place gives the climate cell. Exposure and a structure say what faces the outdoor night. Those two
answers are all four of the suitability checks that stay filters need — `season_length`,
`space_type`, `starting_route` and `sowing_window` — so the crop list can be narrowed before a
container exists. The container is asked after the plants, because the picks are what should size
it. Time is asked last, and it no longer decides how long the crop list is. What it decides is how
much work a week the season asks for, which is what `replaySeason` reads it for. Sizing how much of
each crop to grow is what issue #524 wants it to mean, and nothing derives a quantity from it yet.

## The shortlist comes first and the catalogue is an escape hatch

The shortlist is the screen the space questions were asked for, so it comes before the catalogue.
The catalogue is reached forwards, by the shortlist's own button, and returns to it. It is no longer
`flow.back`, which made the narrowed list look like a step past the full one.

## Before a container exists, three checks are unasked

`container_kind`, `rooting_depth` and `growing_medium` need a container. Drawn before one is
answered, they are marked not said rather than unmet, so no crop is refused for a container nobody
has described. Walk back to the shortlist after answering them and it is drawn again with the
container and the sun in hand, so the marks are real there. Nothing walks the gardener back on its
own, so a pick made before the container was described is never revisited unless they go looking.
What is written reads them either way: `spaceFrom` calls `struggleFrom` with the full facts, so the
struggle still decides whether a pick starts as seed or seedling.

## The shortlist offers the same number to everyone

`SHORTLIST_SIZE_CURVE` turns minutes a week into a number of crops. Setting up never feeds it
minutes: `shortlistFrom` passes none, so the offer is the figure the curve gives an hour a week,
which is six. The five bands the app has ever offered run from ten minutes to three hours, and an
hour sits in the middle of them. Sizing the list by the ten minutes the time control opens at would
offer two crops to every gardener, which is a thinner answer than the question deserves.

Sizing how much of each crop to grow is #524's intent and is not built.

## What this leaves open

A pick is no longer withdrawn when the container or the sun answer turns out to be wrong for it.
Both are asked after the picks are made, and nothing brings the gardener back to the list to show
them. The gardener is left with a planting the space does not suit and is never told. The container
recommended from the picks in
[tedsimonian/trellis#524](https://github.com/tedsimonian/trellis/issues/524) is what closes that,
and it is not built.

The container step is still the old five questions. Recommending a kind, a depth and a count from
the picks, grouped where the picks disagree, is the rest of the decision on
[tedsimonian/trellis#524](https://github.com/tedsimonian/trellis/issues/524) and it has not been
built.

Sun sits with the container questions because it is a fact about where the container stands, and
because it can no longer narrow the crop list from there. Whether it belongs beside the container
recommendation instead is worth watching once that is built.

The step counter still shows a number rather than a name. It counts groups, and one group can be
six screens. The groups are named here and in the issue, not in the app.
