# Reaching a cap: what the design system does not yet cover

**A record of what was asked on 13 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 13 August 2026, building the entitlement model and the free-tier caps.

**Nothing below is reachable today, and item 1 is no longer blocking anything.**
The captain's direction of 18 August 2026 is that no feature is locked behind a plan while the MVP is being tested, so no plan is in force and no gardener meets a ceiling.
`MVP_ALLOWANCES` in `packages/domain/src/entitlements.ts` carries the direction and the reasoning.
Everything this document asks for is still wanted, because plans arrive once the MVP settles and the app is one word away from putting them back.
It is left as it was raised, with what that direction changes noted under each item it lands on: items 4, 5 and 6.

## 1. The system writes no tier voice at all

**Blocking for anything beyond the three sentences below.**

Every card was read for the words a plan, a ceiling or an upgrade would use.
The only match in the whole project is an iOS time-sensitive entitlement in `scenario-notifications.html`, which is a platform permission and not a plan.
So there is no card for what a plan holds, no component for stating a ceiling, no drawing of the moment a gardener reaches one, and no wording for what comes next.

That is a real gap rather than an omission the app can fill quietly.
The captain settled the numbers on 10 August 2026 and the money decisions on 9 August 2026, and both are decisions about the product rather than about a screen, so the screens have never been drawn.

Two rules already constrain whatever gets drawn, and the app is built to both.

`voice-rules.html` rule 7 bans a price, a currency mark, a total and a shop outright, and lists all four under Never.
The rule is written about garden supplies, but nothing in it is about garden supplies: "a figure a shop sets is wrong within a month, wrong across two countries, and turns advice into a sales pitch".
So a cap sentence may name the paid plan and may never name what it costs.
`entitlement/copy.test.ts` holds that as a gate over every sentence the app can say.

`component-states.html` gives a failure card the shape of a message the agent has to deliver: the agent's own heading, the reason under it, and at most one action.
A cap is not a failure, so the app does not use that card for one, but the placement rule it sets is the one the app follows: the message goes above the control it is about, never under it.

## 2. Three strings the system does not write

Each is built out of vocabulary the system already publishes rather than written fresh.
They sit in `apps/app/src/entitlement/copy.ts`, each marked as an extension.

| String                               | Where it is                                | What it is built from                                                                                                                                                         |
| ------------------------------------ | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `... is what your plan holds`        | The screen the add card opens at the cap.  | Voice rule 3, a number rather than an adjective, and the states card's shape for a heading that reports: the agent's own words, stating the position rather than apologising. |
| `... is what your plan has room for` | Over the count question and the shortlist. | The same, said about what is left rather than about a total, because a gardener part way through describing a space would otherwise have to do the subtraction themselves.    |
| The three bodies under them          | The same three surfaces.                   | Voice rule 1, the action first and the reason behind it; voice rule 5, which is why the shortlist offers unticking rather than telling the gardener to stop.                  |

They read:

> One space is what your plan holds.
> Adding a space comes with the paid plan. Everything you already have carries on as it is.

> Three containers is what your plan has room for.
> So I am offering no more than that. A bigger garden comes with the paid plan.

> 10 plantings is what your plan has room for.
> Untick one to swap it. A bigger garden comes with the paid plan.

The words _the paid plan_ are the part with no source in the system.
Nothing else in the product names a plan, so this is the first surface that does and the wording is the captain's to settle.

## 3. A cap is stated with the card, because the system has no other component for it

`component-surfaces.html` publishes the card as a heading and a line on the canvas, and `apps/app/src/ui/onboarding.tsx` already draws it on both onboarding screens and the plant list.
The app states every cap with that card and adds no component.

The one place that feels thin is the screen the add card opens: a whole screen holding one card.
The card carries a line under its heading, so the system's own rule gives it the smaller heading step, and a screen that is one card at that step is a quiet screen.
It may be right.
It is recorded here because the alternative, a new component for a cap, is exactly the silent one-off the system exists to prevent.

## 4. The add card is drawn at the cap and refuses when pressed

`garden-plot.html` makes the add card the way into the flow.
When the plan holds no more garden, the app draws the card as the system draws it and the screen it opens states the cap instead of asking the first question.

The alternative is to stop drawing the card, which the repository's own rule of 12 August 2026 argues for: a mark that promises a destination is drawn only where the destination exists.
That was not taken, because a card that quietly disappears tells the gardener nothing, and being told is the whole point of a cap.

This was the path a free gardener actually took between 13 and 18 August 2026.
The captain settled the add card at one space on the first of those days, so the row under the plot draws it from the first space up, and the plan's ceiling was met on the screen the card opens rather than at question one.
Since the second, no plan is in force, so the card opens the flow at every count the row is drawn at and this screen is unreachable.
It is still built and still walked by `apps/app/src/screens/add-space-walkthrough.test.tsx`, which presses the real card with a plan put back behind the route.
What the ceiling was hiding is now visible instead, and it belongs to `garden-scale.html` rather than here: see item 5 of `2026-08-13-add-a-space.md`.

## 5. The count question cannot express a ceiling above three

`scenario-four-questions.html` gives question one four answers: One, Two, Three and Four or more.
The last is open ended, so no finite ceiling holds it, and the app drops it whenever a plan sets one.
That leaves three as the largest answer the question can give.

Three was exactly what the free plan held, so nothing was lost by it.
Since 18 August 2026 no plan sets a ceiling at all, so `Four or more` stands and the question offers every answer it has for the first time.
That leaves the open-ended answer doing real work: it is stored as the number it opens at, which is four, so a gardener with seven pots still describes four.
Asking them for a number, or offering more answers, is the system's to write and is tracked as `trellis-ds-container-count-answers`.

## 6. Nothing states what plan a gardener is on

`component-surfaces.html` gives the You screen a Your garden section whose rows state a value in words.
A row naming the plan would sit there naturally and is not built, because no card draws one and the wording would be invented twice over.

Until it exists, a gardener learns what their plan holds only by reaching a ceiling, and since 18 August 2026 there is no ceiling to reach.
So nothing in the product names a plan at all today, which is the honest state while there is nothing to buy.
