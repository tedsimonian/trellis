# 0018 — The counter names the phase

The wizard's progress bar was a track filled with `text.primary`, with `3 of 5` beside it. Five
numbers covered a dozen or so screens: one number held the container questions, and another held
the shortlist, the catalogue and a screen for each crop picked. The bar sat still through the
longest stretches, so the number was a claim the flow did not keep.

The counter now says the name of the phase the gardener is in, with the count after it, over one
segment per phase. `decisions/0017` named the phases and left them in the issue and the record
rather than in the app; this puts them on the screen.

## A segment is as wide as the phase is long

A segment's width is how many screens that phase draws for the answers as they stand, so the
container stretch is visibly the widest thing on the bar, which is true. The segment the gardener
is inside fills as its screens go by, so something moves on every Next.
`apps/app/src/garden/flow.ts` already held the table that says how many screens a route draws, and
`stepProgress` reads the same table, so a phase cannot be weighted against one count and walked
against another.

A screen fills its share of the segment once it is answered and left. That is what stops the fill
running backwards: an answer can add screens to the phase the gardener is standing in, and a fill
counted from the screens behind them cannot shrink when it does.

The catalogue and the type-your-town screen are reached sideways rather than stepped into, so the
line does not count them. The table gives each of them no screens. Standing in one holds the bar
where the screen it hangs off left it.

A weight is read from the answers as they stand, so an answer that adds screens widens the phase
it is in and every other segment narrows to make room. The filled ones stay full, but they lose
pixels. That is the cost of weighting by real screens, and picking a container kind, which turns
two questions into five, is where it shows most.

## The fill is an accent

`status.growth.base`, not `text.primary`. Near-black ink on an 8px track is what read as a thin
black bar. The track is `tokens.space['2xs']` high now, because there are four or five of them.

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
