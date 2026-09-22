# 0023 — Capacity reads the spacing for the system the plot is in

`footprintCm2` squared `spacing_in_row_cm` for every plot, which says the gap between rows equals
the gap along one. `decisions/0022` put both published figures on the crop record. This record is
capacity reading them.

A plot's `width_cm` decides. Under 122 cm the plot is reached across and block-spaced, so the
footprint is `block_spacing_cm` squared. At or over it the plot is walked between, so the footprint
is `row_spacing_cm` × `spacing_in_row_cm` and the path is inside the number. The width is read off
the container rather than asked for: `containerSchema` guarantees a container answered a width band
states the width that band means.

## The ladder never runs out

A narrow plot falls back to `spacing_in_row_cm` squared. A wide one falls back to
`block_spacing_cm` squared, then to `spacing_in_row_cm` squared. Every one of the 35 crops carries
an in-row figure, so a footprint is always reachable once a width is.

Both ends stay on `.max`. Under-promising room is the safe direction: a gardener told they have
room for 8 and fitting 10 is fine, and one told 20 who fits 12 has already bought the seeds.

## A borrowed figure reads as one

`CAPACITY_BASES` gains `the_ground_at_a_borrowed_spacing`, for a count off any rung below the
first. It changes the sentence on the card — "at the nearest spacing I have" rather than "at its
own spacing" — and nothing else. It is not a warning and it does not hold the count back, because
`plantCountFor` floors at 1 and its result is written as the planting's quantity, so silence would
hide a number the product has already committed to.

## A plot with no width

It never reaches a footprint and falls back to `one_for_each_container`. A plot migrated from
`ground` by #533 already did that, because `bedGrowingAreaCm2` returns null without `volume_l`.

A plot that states a volume and no width now does it too, and that is a change. The app only ever
writes `volume_l` from a length and a width together, but a stored plot need not have come from
the app: `back-raised-bed` in `data/fixtures/minneapolis-app-seed.yaml` is 340 litres at 30 cm
deep with no width, and its cherry tomato count falls from 3 to 1.

The count is not kept. Without a width there is no saying which system the plot is in, and a count
from the wrong system is the thing this record exists to stop.

The gardener cannot supply the missing width either. `sizeAnswerFor` returns null for a dimension
that was never stored, so `howBigItIs` leaves the width row off the container screen and `sizeAsk`
refuses to ask it. Such a plot stays on `one_for_each_container` until something else gives it a
width. Letting a container be asked a dimension it never had is its own change and is not in this
one.

Containers are untouched; a pot never had a footprint.

## A garden set up before this

Nothing is rewritten. `plantCountFor` is called when a planting is written, at `add-planting.ts`,
`already-growing.ts` and `space.ts`, and a stored `quantity` is the gardener's own number from
then on. So a carrot planting created in a wide plot before this change keeps the count it was
given, and the same plot offers the new count the next time the gardener adds to it. Correcting
what a gardener was told is not something this product does: the diary is written, not derived.

## What this rules out

Arithmetic that assumes a block figure is at least the in-row one. NC State thins kale tighter in
a block than Utah State stands it in a row, so the two ladders pick a rung and never compare
across them. `decisions/0022` has why the linter does not pretend otherwise either.
