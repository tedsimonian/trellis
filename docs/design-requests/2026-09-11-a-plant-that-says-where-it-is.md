# A plant that says where it is, and a form for adding more

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the same day.

The design system draws no screen for one plant at all, so most of what follows is an extension rather than a departure.
Two things really are departures and both are named as such below: the heading over the jobs, and the line that says where the plant stands.

## What the captain met

In their own words, twice.

"Clean up the UI and UX a bit, right now it is hard to read what container it is in and what garden space it is apart of."

"in the plant view, we should see the following; the garden space the plant is in, the container it is in, a list of tasks that need to be done (which we already have, but should rename 'Asking Today' to something more concise and simple such as 'Tasks'), container settings, a button to 'add more' instead of a plus and minus. We need it to be more of a form so we can inform the user if adding more may cause issues with the current container or not. and once we accept the AI can take the new information into account."

## The two departures

### 1. `Asking today` is `Tasks`

`Asking today` is the design system's own label, drawn over the shortlisted plants on a space, and the plant screen took it one level down when that drawing went on 3 September 2026.
The captain asked for "something more concise and simple such as 'Tasks'", and it is also the word on the tab the same jobs are handed over on, so a gardener now meets one name for one thing.

What the word `today` carried is not lost.
The list really is today's, because what is open on this plant is whatever the day released, and a heading over a list of jobs stating the day it is about is the sentence explaining the row above it that the settings work of 6 September 2026 took off every other surface in this product.

### 2. Where the plant stands never elides

`plantStandsIn` composes the line, and it has been on the plant's own screen since 3 September 2026.
What changed is the name it is given for the container.

`containerNameUnder` says nothing at all in a bed of one thing to plant in, for a reason that is right where it is used: its two readers are lists drawn under a heading that has already named the bed, so naming the one container again would be saying one fact twice.
This screen is not a list, nothing above it has said what the plant is in, and the captain's playtest is that a gardener could not tell.
So `containerStoodIn` beside it names the container whatever else the bed holds, and the older reading is untouched.

A container with no name of its own still has a kind and a size, and both are already written: the caption under the container's own row is `containerRowFor`, which is the row the bed's own list of containers draws, read rather than written again.

## What is on the screen, in order

Where it stands, then `Tasks`, then the two days a waiting sowing is held for, then `Plants`, then `Container`.

That order is the captain's list read as an argument.
Where the plant stands is first because it is the question the playtest found unanswered and because a pushed screen has to stand on its own.
What is asking is next, because it is what a gardener who tapped a plant came to read.
The two settings blocks are last, because they are answers rather than news.

### `Plants`, and the count as a stated answer

The count was a stepper: a noun, a number and a pair of targets either side of it.
It is a `PickGroup` headed `Plants` with one row now, the crop naming itself and the number beside it, which is the shape every settings row in this product has taken since 6 September 2026.

The heading is the one the container's own settings screen already draws over the same fact, unchanged, because one thing named twice reads as two things.
`Container` below it is the same borrowing.

The row opens nothing, because the answer is changed by the control under it rather than by pressing the statement of it.
That control is `Add more`, an `OutlineButton`, standing under the group at the step this system puts between a thing and the control that changes it.

### `Container`, and where it goes

One row, carrying the chevron into the screen `garden-containers.html` already draws.
The captain asked for container settings on this view and the app reaches the routes that exist rather than drawing a second surface answering the same five questions, because two copies of one screen is two places for them to disagree about one container.

The row is absent rather than empty where the bed does not hold the container named, which is the rule that a mark promising a destination is drawn only where the destination exists.

## The form behind `Add more`

`How many more` is a pushed screen of three things: where the plant stands, a counted field, and one band saying what the container makes of that number.

It is a screen rather than a sheet for the reason the plant it was opened from is one: what it says is longer than a strip over the top of something else, and nothing is recorded until it is committed, so it needs a control to commit on and a bar to leave by.

The counted field is the one `component-inputs.html` publishes, drawn unchanged.
What is new is the sentence under it, which is the whole reason the form exists: a stepper answered a press with a number and said nothing at all about the bed it was filling.

### What the sentence can say

Five shapes, and the judgement behind every one of them is `capacityFor` in `packages/task-engine/src/capacity.ts`, which is the same reading the crop shortlist, the move and both flows that add a plant already take.

| What the container says           | The sentence                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------ |
| Room to spare                     | `Room for 6 plants here, at its own spacing. That would make 10.`                          |
| Room, but not for this many       | The same sentence, then `You can plant here anyway.`                                       |
| No room left                      | `No room left here at its own spacing. That would make 20. You can plant here anyway.`     |
| The crop does not go in this kind | `Radish does not go in a container like this one, so I cannot say how many more will fit.` |
| Not deep enough for the crop      | `This one is not deep enough for Radish, so I cannot say how many more will fit.`          |

**The first three moved on 12 September 2026, and this is the side that moved.**
They read `Room for 6 plants here, and that would make 10.` and closed on `You can add more anyway.` when this landed, and the shortlist row that states the same judgement one screen along could say neither half: a row carries no typed number, so it has no total to name, and it plants a crop for the first time rather than adding more to a group.
Two surfaces inventing two wordings for one judgement is what was refused, so both now read one vocabulary, which is `ROOM_BY_BASIS` and `NO_ROOM_BY_BASIS` in `apps/app/src/garden/copy.ts`, and this form appends the half only a form can say.
**The clause naming the basis is what the sentence gained**, which is the captain's own ask of 11 September 2026 that a gardener know how many they can plant "based on the container restrictions and the plant guide": `capacityFor` already answered which fact it counted the room from, this form had `capacity.basis` in hand and dropped it, and a bare number says how many and never why.
`at its own spacing` is a bed's measured ground divided by the square one plant stands in, and a pot or a grow bag reads `one in each`, because neither states ground to divide.
`docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md` is where the row's own half of it is staged.

**A warning is never a refusal**, and that is a property of the judgement rather than a rule this screen keeps.
`capacityFor` has two hard gates, which are the material and the depth, and a container that is merely full trips neither: the room condition it answers is one that never refuses.
So the band says the bed is full or crowded and the control pinned under it still plants them, which is the captain's own standing rule that the app may say a plant is a poor fit and must still let them plant it.

The last two shapes withhold the figure, on `capacityFor`'s own instruction about its count: a container the crop does not go in is still a container of some area, so the arithmetic answers, and stating it would be the product telling a gardener how many of something will fit somewhere it has just said it will not grow.

### What the band is

The band is `scenario-add-space.html`'s own component, hue and mark, drawn on a form rather than on the day's quiet strip.
That is the extension: the card states the component on the day and publishes no use of it inside a question.
It was chosen over the ruled failure card because nothing here has failed and there is nothing to retry, and over plain prose because a fact about the garden the gardener is not in trouble over is exactly what that component says.

The hue is the resting one with the leaf where the container has room for what is being asked for, and the due one with the alert everywhere else, which is a container with nothing left, a container with less room than the gardener typed, and a crop that cannot go in the container at all.
This document said a crowded container kept the resting hue, and `roomNote` in `apps/app/src/garden/add-more.ts` has drawn it due since the form was built, so the sentence is corrected here rather than the code being changed to match it: the due hue is a figure the gardener is about to go past, which is what a crowded container is, and neither hue shuts anything.

## What did not change

**The count reaches the planner the way the stepper's count did.**
Committing folds `countAfterStep` through `store.setCount` into `withPlantingCount`, and the account hears it as the `count` edit through `set_planting_quantity`, exactly as before.
The plan is deliberately not rebuilt on a count change, which is the seam's own stated limit; the next flow that fetches a forecast rebuilds around the counts then standing, so "the AI can take the new information into account" is already true.

**No new component, no new token and no new colour.**
The form is `PushedScreen`, `CountedField`, `Band` and `PrimaryButton`.
The plant screen adds `PickGroup` and `OutlineButton`, both of which it now shares with every settings surface in the product.

## What the system needs to settle

**Whether `Tasks` is the label, here and on the space.**
The app renamed the heading on the one surface that still draws it.
The system still publishes `Asking today`.

**Whether the where-line should elide at one container after all.**
The app names the container at every count on this screen and leaves `containerNameUnder` eliding in the two lists.
The system may prefer one rule for all three.

**Where the count belongs now that it is not a stepper.**
The app states it as a settings row with the act under the group.
The system may want the row and its act drawn as one thing.

**Whether the band is the right surface for a judgement inside a form.**
It is the one component in this system that says a fact nobody is in trouble over, and no card draws one inside a question.

**Whether a gardener needs a route down.**
The stepper's minus was the only way to take a group from twelve plants to four, and it is gone with the stepper.
`GROUP_FLOOR` is 1, and the only other producer of a smaller garden is taking the plant out altogether.
So a gardener who adds more than they meant has no way back short of removing the plant and describing it again.
The captain asked for a button to add more and said nothing about taking any away, so the app did not invent one; what shape a route down takes, and whether the form should be able to say a smaller total, is the system's and the captain's to settle.

## Baselines this invalidates

`pnpm shots baseline` refreezes every surface or none, so this branch names what it makes stale rather than refreezing.

`garden-plant` and `garden-waiting` are stale in both palettes, which is four frozen pictures and the four readings frozen beside them.
Each is a picture of one opened plant: the heading over the jobs reads `Tasks`, the counted field is gone, and `Plants` and `Container` stand under it with `Add more` between them.
`garden-waiting` also holds the two days a sowing is waiting on, which have not moved.

The form has no frozen picture at all, because the catalogue holds no surface for it, so the refreeze takes none for it either.
