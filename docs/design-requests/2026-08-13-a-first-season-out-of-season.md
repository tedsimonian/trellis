# A first season started out of season: what the design system does not yet cover

**A record of what was asked on 13 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 13 August 2026, narrowing the crop shortlist to what can still be sown today.

The captain settled the decision that produced this: "Narrow the shortlist to what can still be sown today, and plan the rest of this year from there.
Some months the list will be short.
That is the honest answer and the captain chose it knowingly."

## 1. The system writes no sentence for a shortlist the calendar emptied

**Blocking for any garden started after high summer.**

`scenario-plant-list.html` writes one empty state and it is about the catalogue rather than about the date.
"Curated only, and never generated. Every crop on this screen has a curated record.
A crop with no record does not appear, which is the honest failure."
The app already says that, as `NOTHING_SUITS_YET`, and it is the right sentence for a bed the curated set has nothing for.

It is the wrong sentence for a bed in November.
Every crop in the catalogue suits a Minneapolis raised bed, and the shortlist is empty because the year is over rather than because the research is missing.
Saying `NOTHING_SUITS_YET` there would be the agent blaming its own library for the calendar.

Every card was read for the words a season that has run out would use.
`scenario-onboarding.html` writes the give-back screen, which states both frost dates, and `scenario-plant-list.html` writes the overrun as a drawn bar with two numbers under it.
Neither writes what the agent says when today is past the last day anything can go in.

So the app extends the system with two strings, marked as an extension where they are written, in `apps/app/src/onboarding/copy.ts`.

| String                           | What it is built from                                                                                                                                                                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Nothing left to sow this year.` | Voice rule 3, a number rather than an adjective, and the states card's shape for a heading that reports rather than apologises.                                                                                                                   |
| The line under it                | Voice rule 1, the action first and the reason behind it; voice rule 4, which is why the frost date is named rather than the season being called over; and voice rule 5, which is why it ends by pointing at the full list rather than at nothing. |

It reads:

> Nothing left to sow this year.
> Sown today, nothing that suits this bed would be ready before your first frost around 14 October. Every plant is still open to you.

The escape route is drawn under it, which it was not under the old empty state.
`voice-rules.html` states that as a rule of the product rather than of a screen: "A shortlist that cannot be escaped is a decision in disguise. Every narrowing screen carries a way through to the full curated set."
The old empty state said "Look at everything that does grow here" and gave the gardener no control to do it with.

## 2. The shortlist's own line names a month, and the card does not say where the month comes from

`scenario-onboarding.html` draws the sentence in full.
"Picked for a south-facing bed in zone 8b that you want food from, starting in April, and every bar fits inside your season."

The app was reading that month off the median last spring frost, which is a fact about the place rather than about the list.
A gardener setting a garden up on 13 August therefore read "starting in April" under four crops they could not sow.

The app now takes the month from the earliest day any crop on the list can actually go in.
In April that is the same April the specimen draws, so the drawn card is unchanged.
In August it reads "starting in August", which is the sentence being true rather than the sentence being different.

This is recorded rather than raised as a gap, because the wording is the system's and only the source of the figure moved.
It is worth an answer only if the system intended the month to be the season's opening rather than the list's.

## 3. A shortlist of one or two is undrawn

`scenario-onboarding.html` draws the shortlist at four rows and heads it "Four that suit this bed", and step 7 of the same card states the range as "1 to 5".
So the count is allowed to be one and no specimen draws it.

The app heads a list of one "One that suits this bed" and draws the single row in the same shape as any other.
Nothing else changes and nothing is added, so this is a note rather than a request.
It is here because "some months the list will be short" is now a state a real gardener reaches, and a screen with one row on it is a quiet screen.

## 4. A crop whose year has gone needs a reason of its own

`scenario-plant-list.html` requires a reason on every row, including the ones left off, and gives one of them in full.
"Watermelon. Runs past your season. It needs 100 days of warmth and you have 74 before the first frost."

That sentence is about the place and it reads the same in March.
A lettuce on 13 August is a different fact: the place suits it, and in March it is on the shortlist.
Saying "Runs past your season" about it would be the agent telling a Minneapolis gardener their season is too short for lettuce, which is untrue.

So the app writes a second reason in the same shape, with the same two numbers, under a short label of its own.

> Too late this year. It needs 80 days from sowing and you have 62 before the first frost.

The shape is the card's own and nothing about the row changes.
The words _Too late this year_ are the part with no source in the system.

## 5. Where the forecast ends and the estimate begins is still unmarked

Out of scope for the change that raised this, and recorded so it is not lost.

The plan a gardener gets now runs to the first autumn frost rather than to the end of the forecast.
Past the seventh day the dates are estimates and they will move as the weather arrives.
That is expected and is not a defect.

No card draws the mark that would say so.
`timeline-window-bar.html` draws a window and its now marker, and `screens-season-today.html` draws the season sheet, and neither has a treatment for a date the product is less sure of.
Until the system draws one the app states nothing, because a mark invented here would be the silent one-off the system exists to prevent.
