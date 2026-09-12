# A garden overview of cards

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the same day.
It records three departures from published cards so that each is on the record rather than silent.
It is not an argument for reversing any of them: the captain's instruction overrules the card and the app follows the captain.

## What moved

The Garden tab opens on an overview of every garden space, drawn as cards, with a card that adds a space among them.
A garden of one space skips the overview entirely and opens on that space.

The captain, in their own words, on the Garden tab: "When clicking on garden view, it should show an overview or dashboard of all garden spaces, in card format, with a add space card in there as well."

And on the control the Tasks screen draws: "Have the 'Look at the garden' button bring you to the new garden overview, but if you only have one garden space it will just bring you to that view automatically to save a click."

So the single-space case is settled by routing rather than by rendering a list of one.
`spaceRung` in `apps/app/src/garden/scale.ts` answers `single` for a garden of one and the overview for every count above it, and the Garden tab draws whichever shape that answer names.
The "Look at the garden" control is unchanged: it moves to the Garden tab, and the tab's own landing shape is what satisfies both halves of the captain's sentence.

## The switcher rung is gone

`garden-scale.html` publishes a ladder of four rungs, and the second of them is the switcher: a garden of two or three spaces opened on one of them with a row of controls under it, one per space, for moving between them.

That rung no longer exists.
A garden of two spaces opens on the overview, exactly as a garden of seven does, so there is nothing left for a row of two controls to do: the overview is the switcher, and it says more about each space than a control sized to its own name ever could.
The ladder is three rungs now, which are the space, the overview, and the overview with the field that finds one bed over it.

`garden-plot.html` draws the switcher row under the space it belongs to, and `garden-scale.html` draws the whole four-rung ladder.
Both still publish it.

## What is left under a garden of one space

The row under a single space is the add control by itself, which is what `garden-scale.html`'s own ladder already answers for one space: "The space. It is the garden, with the add card alone in the row under it."

The captain's decision of 13 August 2026 that the way in to adding a space begins at one space is unchanged, and this is what still satisfies it: a gardener who has just finished setting up has exactly one space, and the overview they would find the add card on is the screen they are not being shown.

It is drawn as the pill this product already draws under a bed, at the touch floor, with the plus and the words on it.
The design system draws the add control as a dashed box with the plus inside it and the words underneath, and that box is on the `Design system catch-up` list in `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md` rather than being drawn twice here.

## A space card is a control, and the system publishes no such card

`.card` in `ds-shared.css` is a raised surface inside a hairline boundary at `radius.md`, with `12px 16px 16px` of padding and a heading over a line of secondary ink.
It is a box that holds something, and every specimen of it in the bundle is read rather than pressed.

A space on the overview is that card with a press on it: the whole card opens the bed.
So the app draws `.card` and adds the one state the card does not publish, which is what it looks like while a finger is on it.
It steps to `bg.sunken`, which is the step `component-sign-out.html` already publishes for a boundary control being pressed.

What the card says is held to what the captain asked for, which is enough to choose between spaces at a glance and no more: the name, what is actually in it, and the one word on the right saying whether it wants the gardener today.
Those are the same three pieces the ruled row it replaces carried, because the question a gardener opens this screen with has not changed.
The word on the right is the index row's own pill, on its own status surface, and a bed that is asking for nothing states when it will next want something in muted ink on nothing at all.

**Asked of the system:** whether a card that is a control is a variant of `.card` or a component of its own, and what its pressed and focused states are.

## The card that adds a space, among the cards that open one

The captain asked for the add card in among the space cards rather than under them, so it is the last card in the list rather than a control at the foot of the screen.

The system publishes no such card.
It is drawn as `.card`'s own geometry with a dashed `border.strong` boundary at `border.meaningful` on `bg.canvas`, holding the plus and the words on one line at the touch floor.
The dash is the mark this product already spends on a box that is an offer rather than a thing, and the glyph is what tells it from a resting bed, which is dashed for a different reason one tab over.

**Asked of the system:** the whole card, including whether the dash is the right mark for it beside the resting bed's.

## What this replaces at the foot of the overview

The overview carried an outlined control at the foot of its list from 22 August 2026, which was the way in to adding a space on the two rungs that opened on the index.
That control is gone, because the card among the cards is the way in now and two offers of one flow on one screen is one too many.

The sentence that closes the list is unchanged and still stands under everything.

## The baselines this invalidates

`pnpm shots baseline` refreezes every surface or none, so the refreeze is filed as work of its own and this branch names what it leaves stale rather than taking one.
Four surfaces, each in both palettes:

- `garden-index` and `garden-index-foot`, where every row of the list is a card now and the control at the foot of it is gone.
- `garden-space` and `garden-plant`, which stand on the three-space fixture: that garden opens on the overview now, so both are reached by pressing the back beds card, and the space behind them draws no row of other spaces under it.

`garden`, `garden-allotment`, `garden-waiting`, `garden-crowded` and `garden-setup` all stand on a garden of one space, which is the shape that did not move, and none of them is stale.
