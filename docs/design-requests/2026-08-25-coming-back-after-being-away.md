# Coming back after being away: the sentence, once a real garden has to fill it

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 25 August 2026, building `scenario-coming-back.html`.
Both halves of the captain's decision of 24 August 2026 are built: the Tasks screen shows today with no fallback to the plan's last day, and the day says how long the gardener has been away, in the card's three shapes.
Everything below is a place where the card's own specimen and the app's own data cannot both be right, or where a nearby surface was found saying something the card's arrival makes wrong.

## 1. The bed's name is the subject of a verb, and a gardener types the name

`scenario-coming-back.html` publishes the opening clause as `Your back beds have been on their own`, and rules that the sentence names one bed where one bed was being tended.

A bed's name is user-owned text.
Onboarding derives the first one from the gardener's own answers and `component-naming.html` lets them change it afterwards, so the app has no way to know whether a given name is singular or plural.
The seeded garden's bed is called `Back yard raised bed`, and the published clause draws it as:

> Your Back yard raised bed have been on their own for 11 days. Nothing has gone wrong.

Two things are wrong there and neither is fixable in code.
The verb does not agree, and the name carries a capital into the middle of a sentence.

This is the same hazard the repository already holds a gate against.
`packages/task-engine/src/container-plurality.test.ts` renders every task template against a singular and a plural label and fails any template that makes the label the subject of a verb, because a gardener who answered "three grow bags" has a container labelled exactly that.
The cure there is always to rephrase so the label sits in a prepositional phrase: `Sow thinly in the {container_label}` rather than `The {container_label} needs`.

The app follows the card as published and does not rephrase, because rephrasing would be inventing product voice.
What is asked for is one of three, and the system is better placed than the app to choose:

- A wording where the bed's name is not the subject, in the shape the template catalogue already uses.
- A rule that the garden shape is used wherever the tended bed is one the gardener named, keeping the bed shape for a name the product wrote.
- Confirmation that the published clause stands and the disagreement is accepted.

## 2. `eleven days` in the published string, against voice rule 3

The card's first specimen draws `for eleven days` and its second draws `for 34 days`.
`voice-rules.html` rule 3 publishes the rule outright: inside a sentence a count of things is a word up to nine and digits from ten, "and ten is where spelling one stops being shorter than reading it".

Eleven is above the boundary, so the two specimens on one card disagree with each other and the first disagrees with the rule.
The app follows rule 3, so it draws `for 11 days` and `for nine days`, which agrees with the card's own 34-day specimen.
The 77-character string is carried over word for word from `scenario-onboarding.html`, where it has stood since before rule 3 was written, so the correction is owed to that card as well as to this one.

## 3. The stale-forecast and offline bands named a bare weekday

Not the card's, but found by it and fixed with it.

Both freshness bands on the quiet strip dated what the app last knew with a bare weekday, and `screens-season-today.html`'s own specimens for them read like `yesterday morning`.
A gardener who has been away for ten months therefore read `last Monday`, which is true of a date fifty weeks ago and says nothing.
Seven days ago is the same weekday as today, so a weekday stops naming one day at exactly a week.

The app now writes the weekday inside the week either side of today and the day and the short month past it, which is the ladder AGENTS.md already records for the rest of the product: "a weekday names a date only where the surface it sits on is bounded to a week".
`day/calendar.ts` holds it as `nearDayName` and the same reading covers the next dated thing on a quiet day and the day a diary entry was filed on.

No new string and no new threshold: both halves are shapes the system already publishes.
It is raised because the sentence a gardener reads has changed on two bands the card owns.

## 4. The empty garden's quiet day is proposed and not drawn

The card proposes `Your beds are empty. Put something in one and I will start planning again.` to `scenario-quiet-day.html`, whose reason line is a closed set on its own card.

The app draws nothing for it, which is the same silence every other unmapped held reason gets.
So the second phone specimen on the coming-back card is drawn today with its band and its heading, and with no reason line under `Nothing to do today.`
It lands when the quiet-day card publishes the sentence.

## 5. The returning sign-in specimen

The card already records this as a correction owed, and the app now makes it visible.

`scenario-onboarding.html` still draws the sentence on the returning sign-in screen, and `apps/app/src/screens/sign-in-screen.tsx` already departs from it in a comment saying why: a signed-out app has read no garden, so it can name no bed and count no day.
With the sentence drawn on the day, the app now says it in exactly one place and the specimen is the only drawing of it that cannot be sourced.
