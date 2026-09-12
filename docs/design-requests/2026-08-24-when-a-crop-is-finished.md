# When a crop is finished

**A record of what was asked on 24 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 2026-08-24, against `voice-is-it-finished.html`.

The card is built.
Five departures from what it draws, and one sentence it asks another card for.
Each is a local extension marked as such where it is made, and each is here for the design system to settle.

## 1. The picking period is counted from the day the plant reached its picking stage

The card counts the period "from the day the first picking was answered".
The app counts it from `stage_entered_on`, which is the day the plant reached the stage carrying the `harvest` action.

The card's own worked example is a radish nobody ever picked, and a gardener who never answers is exactly the gardener this question exists for.
An anchor that needs an answer would leave the case the decision came out of untouched.
The day the plant entered its picking stage is when the period genuinely opens, it is on every planting already, and it is the same reading `ruleHarvest` uses to decide there is anything to pick at all.

**What is asked:** confirm the anchor, or say what the card wants counted where nothing has been answered.

## 2. The date in the body is written `12 Aug` rather than `Tuesday`

The card's specimen reads "its picking time ran out on Tuesday".
The app writes "its picking time ran out on 12 Aug".

A slot is filled when the candidate is generated and `synthesise` freezes the sentence onto the task at promotion, so a phrase on a stored card is read on whatever later day the card is still standing.
This card's window is seven days, so a weekday written on the day it was raised names the same weekday name as today on the last day of that window, which is exactly where a weekday stops naming one day.
It is the frost card's own defect: `frost_night` was taken off both frost templates on 23 August 2026 for the same reason, and the design system's rule that released task content never changes is what settled it.

AGENTS.md already carries the rule in the other direction as well: a weekday names a date only where the surface it sits on is bounded to a week, and `dayAndShortMonth` is the one form for anything further out.

**What is asked:** confirm the form on this card, or say what the card wants instead.
Naming the day truthfully on a stored card would need the slot to be rendered at read time, which nothing in this product does today.

## 3. The count in the body is written `3` rather than `three`

The card's specimen reads "You have been out for it three times with nothing to pick".
The app writes "You have been out for it 3 times with nothing to pick".

Every counted sentence the engine writes states a digit.
`synthesise` pairs `{slot}` with `{slot:one|many}` and reads agreement off the rendered figure against `SINGULAR_FIGURE`, which is `'1'`, and `packages/task-engine/src/count-agreement.test.ts` is the gate over the whole template catalogue.
The word form exists on the phone, for the quiet day's rain sentence, and it spells one to seven only.
The count here is unbounded: the trigger reads _at least_ three, so a gardener who goes on answering while the question waits on the day's caps can reach any figure.

**What is asked:** confirm the digit, or publish where the word form stops and what is written past it.

## 4. The card leads nowhere

The two questions the engine already asks lead nowhere, because they are confirmations and `voice-confirmation.html` draws no detail view under one.
This is not a confirmation: it carries a real window and a real status line, which the card is explicit about, so it is an ordinary card in every other respect.

It is still drawn without a way in, for three reasons.
The whole question is in the body, so there is nothing left to explain.
There is no technique behind going out to look, and no curated figure the card cites that a figures table could draw.
And the family's own completion words are for the clearing rather than for the asking, so a detail view under it would offer _I have cleared it_ to a gardener who has been asked whether the crop is finished.

**What is asked:** confirm that this question has no detail view, or say what one would show.

## 5. The gardener's own answer files no diary entry

The card proposes the entry and marks it a Request against `timeline-diary-entry.html`:

> The radish is over. It gave you pickings from 2 June to 12 August.

Nothing is built for it, which is the card's own position: the sentence belongs to the book's second voice and that card owns it.
So a crop the gardener ends leaves nothing in the diary today.
Two entries of that voice are already lit, for a plant that came to nothing and for a sowing whose time ran out, and this would be the third.

**What is asked:** the sentence, and whether the two dates are the day the first picking was answered and the day the gardener said it was over.

## 6. The dormant spring question is not built

`Did it come back?` is drawn on the card and marked as dormant, because no curated record carries over between seasons.
Nothing is built for it, which is what the card asks for.
`CARRIES_OVER_BY_LIFECYCLE` in `packages/task-engine/src/finished.ts` is where the answer will be read from, and it already refuses to ask a crop that comes back whether it is finished, and already stops the first autumn frost ending one.

**What is asked:** nothing yet. It is recorded here so that the day the first rhubarb is curated, the shape is not invented again.
