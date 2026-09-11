# A planting that says why it could not

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 11 September 2026, out of the playtest ticket `trellis-planting-fails-with-the-wrong-reason`.

It stages two sentences `scenario-add-planting.html` does not publish, and records why the one sentence that was being said in their place is the wrong one.
It is a correction to what the app says rather than a request to redraw anything: the card, the heading and the control are all unchanged.

## What the gardener met

A gardener ticks a crop, presses the control that ends the flow, and reads `I could not plant that` over `Nothing has been lost. Try again when you have signal.`

Nothing about that second sentence is true here.
No request was made, so nothing was lost in transit and nothing about the network has anything to do with it.
The bed will be the same bed in a minute, so pressing again gets the same answer for as long as the gardener is willing to press.

It is the dead end `docs/design-requests/2026-09-02-a-garden-read-that-is-our-fault.md` already argued about a read, said about a planting: a failure the gardener cannot clear must not be dressed as one a second press would.

## Why the flow can come to nothing at all

Two reasons, and they are different facts about different things.

The first is a crop no container in the bed can hold.
Every row of the shortlist's `will struggle here` group carries `Grow it anyway`, so a crop the bed is too shallow for can be ticked, and the write then has nowhere to put it.
That is the product suggesting rather than gating, which is the captain's own standing rule and is not the thing to fix.

The second is a crop the narrowing no longer holds at all.
The day turns over while the gardener is choosing, the narrowing is taken again, and a sowing window that shut overnight takes its crop off every one of the three lists.
The tick is still held and names a crop that is no longer on any of them.

The first is about the bed and the second is about the list, so one sentence cannot be honest about both.

## The two sentences

### 1. Nothing in this bed will hold it

`Nothing in this bed will hold radish.`

The crops are named rather than counted, and `orList` joins them because the sentence is a negative one.
Where exactly one crop was refused the row's own reason follows it, unchanged:

`Nothing in this bed will hold parsnip. Not deep enough. It wants 18 in of soil and this one is 4 in.`

Those are the words the gardener has already read on the row they pressed `Grow it anyway` on, so the card repeats the reason rather than writing a second sentence about the same crop.
Where more than one crop was refused the reasons differ per crop and the card states none of them, because a card carrying three reasons is a list rather than a sentence and each crop's own row still carries its own.

### 2. The list moved while you were choosing

`The list moved while you were choosing, so some of what is ticked is no longer on it. Tick what you want again.`

It asks for the ticks again rather than promising anything, because the list behind the card is already the corrected one.

### There is deliberately no way out in either sentence

The way out is the screen behind the card, which is the list the gardener is standing in front of: untick the crop, or take the control the bed itself now carries and add a container that will hold it.
Saying so in the sentence would be the product explaining its own screen.

The card carries no control of its own for the same reason the unit-press card carries none: `FailureCard` draws at most one action, that action is the retry, and neither of these is a thing a retry clears.

## What the app did not change

**The heading is unchanged.**
`COULD_NOT_PLANT_THAT` still reads `I could not plant that`, and the card is still the ruled `FailureCard` drawn above the control that ends the flow, which is where `FlowFoot` already draws it.

**The network sentence is unchanged and still said.**
`COULD_NOT_FINISH` is still what the write's own `catch` branch sets, because a write that really did fail on the way out is exactly what that sentence is for.
What changed is that it is no longer said about a flow that never made a request.

**The partial drop is unchanged, and that is stated rather than hidden.**
Where some ticks land and one does not, the plant silently does not appear and no card is drawn at all.
`AGENTS.md` records that as an open product decision rather than a defect to patch, on the reasoning that onboarding plants the same crop into the one container it is describing, and this change deliberately leaves it exactly where it was.
So the two sentences above speak only for a press that planted nothing whatever.

**No new component, no new token, and no new colour.**

## What the system needs to settle

**Both sentences, word for word.**
`scenario-add-planting.html` publishes the heading and the control and no failure sentence at all, so neither of these is the system's yet.

**Whether the refusal should carry the row's reason at all.**
The app carries it where one crop was refused and drops it where several were.
The system may want it never carried, on the reading that the gardener has already read it, or may want a shape that can carry several.

**Whether the partial drop should say anything.**
It says nothing today, by an older decision, and the sentence it would need is a different one again: some of what was ticked was planted and one crop was not.
That is the decision `AGENTS.md` has open, and it is the system's half of it.

**Whether a failure this dead should draw a card at all.**
Both of these are answered by the screen behind the card rather than by anything on it, so the system may prefer the refusal to be said on the row that was refused rather than over the control that was pressed.

## Baselines this invalidates

Nothing.
Both sentences are drawn only where a press planted nothing whatever, and no surface in the catalogue photographs the add-plant view at all, let alone reaches that failure on it.
