# 0018 — The counter names the phase

The wizard's progress bar was one full-width track filled with `text.primary`, under `3 of 6`. Six
numbers covered eleven or more screens: one number held the five container questions, another held
the shortlist, the catalogue and a screen per crop picked. The bar sat still through the longest
stretches, so the number was a claim the flow did not keep.

The counter now says the name of what the gardener is doing, with the count after it, over one
segment per phase. `decisions/0017` named the phases and left them in the issue and the record
rather than in the app; this puts them on the screen.

## A segment is as wide as the phase is long

Each segment's width is how many screens that phase draws for these answers, so the container
stretch is visibly the widest thing on the bar, which is true. A screen fills its share of the
segment once it is answered and left, not while it is on screen. So an answer that adds screens to
the phase the gardener is standing in cannot shrink the fill under them. Where the walk already
taken is longer than the plan, the segment is as wide as the walk: the catalogue is not on the
line the flow steps along, so the phase holding it is measured by the screens the gardener has
been through. The catalogue is a detour off the shortlist, so it holds the bar where the shortlist
left it rather than counting as a screen of its own. `apps/app/src/garden/flow.ts` already held
the table that says how many screens a route draws, and `stepProgress` reads the same table, so a
phase cannot be weighted against one count and walked against another.

A weight is read from the answers as they stand. So an answer that adds screens widens the phase
it is in, and every other segment narrows to make room. The filled ones stay full, but they lose
pixels. That is the cost of weighting by real screens. Picking a container kind turns two
questions into five, and that is where it shows most.

A phase that draws no screens is a zero-width segment rather than an empty one. Nothing in either
flow draws none today.

## The fill is an accent

`status.growth.base`, not `text.primary`. Near-black ink on an 8px track is what read as a thin
black bar. The track is `tokens.space['2xs']` high now, because there are five or six of them.

## `labelSmall` is no longer the step counter

Its usage note in `packages/design-tokens/src/index.ts` said the setup step counter was one of its
jobs. The phase name and its count are `label`, one step up and the size the name needs, so the
note moved to `label` with the counter. The phase names are prose a gardener reads and
`apps/app/src/model/steps.ts` holds them, so that file joins the copy allow-list in
`eslint.config.mjs`.

## What this rules out

There is no honest total number of screens on the bar. Counting them was take B on
[tedsimonian/trellis#510](https://github.com/tedsimonian/trellis/issues/510): it reads as a chore,
and the total grows when a crop is picked. A gardener who wants to know how much is left reads it
off the segments rather than off a number.
