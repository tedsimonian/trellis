# A unit press waiting for signal: two gaps the queue ran into

**A record of what was asked on 29 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 29 August 2026, building the queue behind the two unit rows on the You tab.

## What changed under the card

A press of either unit row used to be sent to the account and, where the send did not land, put back.
The rows went back to what the account still held and the failure card said so.

That was wrong in the one place it mattered most.
A garden is a place with no signal in it, so the ordinary case for these two rows is a press that cannot reach the account at all, and putting it back threw away the gardener's own answer for nothing.
So the press is now kept on the phone and offered to the account again when signal comes back and when the app returns to the gardener's hand.

Two things follow that the design system has not drawn.

## 1. The card's own sentence can no longer say the press went back

`component-surfaces.html` draws the failure card over a settings row with a fixed construction: what could not be done, and what is still true.
Its own specimen is the daily message row:

> You still get one message a day and nothing has changed. Try again.

Both halves are false here now.
_Nothing has changed_ is false because the rows read the press, which is the gardener's own latest answer and is still theirs.
_Try again_ is false because pressing the row a second time is not the retry: the app already holds the press and offers it again on its own.

The app therefore writes its own sentence, marked as an extension where it is built, in `couldNotSaveUnitsSentence` in `apps/app/src/you/copy.ts`:

> You read Metric and Celsius here. Your account has not taken that yet, and I will keep offering it.

It keeps the card's first half word for word in shape, which is the rows' own words for the answer they are showing, and replaces the second half with where that answer has got to.
It carries no action, which the card already allows.

What the system is being asked for is the published second half for a setting whose press is queued rather than reversed, and a ruling on whether that is one sentence or a state of the card.

## 2. The card is drawn for one failure out of two, and the system draws one

The card used to be drawn whenever a write did not land, because there was only one thing that could go wrong with a press: it did not reach the account.

There are two now and they are not the same fact.

A write that stopped in front of the account says nothing about the units.
It is a phone in a garden, it is expected, and the app says nothing at all about it: the press is kept and the rows are exactly as the gardener left them.

A write the account itself judged and refused is the account answering.
That is worth saying, and it is said once rather than on every retry, so the card stands while that press is still owed and goes the moment the account takes it or the gardener presses again.

`component-states.html` gives the failure card no notion of a failure worth withholding, so the app decides which of the two draws it, in `apps/app/src/use-unit-preferences.ts`.
The system is being asked whether that split is right and whether the silent half should say anything at all.
The app's own answer is that it should not: a gardener told about every unreachable write would be told about most presses they ever make outdoors, and there is nothing for them to do about any of it.
