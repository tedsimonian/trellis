# Nothing a gardener builds is capped by a drawing

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 25 August 2026, while building the captain's ruling of the same day.

The ruling: the only thing that may ever cap what a gardener builds is the plan they are on, and no plan caps anything today because everything has to be testable.
A limit that comes out of a drawing, a ladder rung, a fixed box or an answer set that stops counting is a defect rather than a policy.
Where a very large garden is genuinely hard to draw, the drawing changes; nothing becomes unreachable because there is a lot of it.

Four ceilings were found in the app and none of them was a plan.
Each is answered below with what the app now draws, and every string named here is written locally and marked as an extension where it is written.
They are proposals rather than settled copy.

**Two of the four were answered again on 3 September 2026, by the captain's playtest rather than by a drawing that grows.**
The drawing itself went that day, so items 2 and 3 below describe a picture and a folded panel the app no longer draws: a bed draws one row per plant at every count, which is nothing to fold and nothing for a frame to run out of room for.
`The ones not in the picture` and the sentence under it went with the picture they were about.
`What is growing here` survived and now heads that plain list on every bed rather than a panel on the largest ones; `apps/app/src/garden/copy.ts` says so where it is written, and it is staged again in `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
Items 1 and 4 are untouched, and the ruling above holds either way: what a gardener builds is still capped by nothing.

## 1. The count question could not express a real number

`scenario-four-questions.html` draws the fifth question, _how many of them_, as four choice controls: one, two, three, and `Four or more`.
`garden-containers.html` reuses the same three questions when a container joins a bed that already has one.

So a gardener with seven pots pressed `Four or more`, and four is the number that was stored and planned against.
The open-ended answer was also dropped the moment any plan set a ceiling, which left three as the largest exact answer a gardener could give.

**What the app draws now.** The counting panel `component-inputs.html` publishes, which that card calls "the product's answer to every count a gardener owns".
Both surfaces draw it, through one component, because a container joining a bed is described in the words setting up describes the first one in.
Nothing else about either screen moved: the kicker still counts to five and to three, the question keeps its ordinal and its label, and the four other questions are still lists.

Two consequences the system may want to look at.

- **The count is the one question at setting up with a Next under it.** A choice is its own way forward; a panel records without moving, so the screen needs a control that says the number is right. The word is the flow's own `Next`, unchanged.
- **The panel needs a ceiling state it has never been drawn in.** No plan sets one today, so it is unreachable, and it is built because the ruling says the plan stays the only gate. Where a plan does set one the plus target is drawn shut and a card above the panel says what is left. `component-controls.html` already draws a shut control; what the system has not drawn is a counting panel with one shut target.

The confirmation on a container's own count row, which is the row a gardener presses to change how many of a thing there are, reads:

- `That is how many`

## 2. A crowded picture stopped drawing rows, and only counted them

`garden-plot.html` fixes the picture at 348 by 230 and never grows it, which is right: a July scene is drawn in the same box as an April one.
A garden too big for the box re-packs into more, smaller columns, and stops when a plant glyph would fall under the floor its growth stages can be told apart at.
What was left over was counted in the caption under the picture and named nowhere, so a container the frame could not fit was a container the gardener could not reach from that screen.

**What the app draws now.** The count stays exactly where the card puts it, and the containers it counts are named under the picture in the folded panel the card already draws for the quiet ones.

- Heading: `The ones not in the picture`
- Sentence: `The picture ran out of room for them, not the bed. Every one of them is here.`

The sentence says whose limit it was, because a gardener who reads that three containers are missing has been told something about their bed unless the screen says otherwise.
The panel never overlaps the quiet one: a container already spoken for there is not repeated here.

## 3. Changing a plant count was out of reach past twelve containers

The counted field is reached from a chip and from nowhere else, and the captain's decision of 18 August 2026 gives a shortlisted space no chip row at all, on the measurement that fifteen chips over five rows was most of a screen of scrolling.

That decision is kept and the reach is not.
Fifteen chips are still not stacked under the picture; they are folded into the disclosure panel this screen already uses twice.

- Heading: `What is growing here`
- Sentence: the space's own summary, unchanged, which already carries every count there is.

So the rung is quiet by default, exactly as the card asks, and one press reaches every group in a space of forty containers.
`garden-scale.html` draws no chip row on this rung and so publishes no words for one folded; both strings above are the extension.

## 4. Finding one bed in a garden of forty

`garden-scale.html` asks for three things at the largest rung and the app drew none of them.
The rung was named `largeIndex` rather than `searchableIndex` to admit it.

**What the app draws now.** The field, and only the field.

- Label: `Find a space`
- Where nothing answers: `Nothing here is called that`
- The line under it: `Every space you have is still here. Clear the field and they are all back.`
- The sentence under the rows while it is narrowing them: `Showing three of your 40 spaces.`

It matches the gardener's own name for a bed and nothing else.
The row also carries a line naming what is in it, and matching that would find a bed by a crop, which sounds helpful and is not: that line is cut to what fits the row's own track, so the same typing would find different beds on a fold and on a phone.
Nothing is re-sorted, and the three published groups are drawn in their own order with the rows that do not answer taken out.
The published sentence under the rows counts the whole garden, so while the field is narrowing them it is replaced rather than left standing.

**The other two are deliberately not built**, and are the request.

- **The outdoor and indoor split.** It regroups the three groups the index publishes, which are what is asking, what is quiet and what is resting, and the card does not say whether the split sits above those groups or replaces them.
- **A list of the asking spaces alone with a count for the rest.** The same question, and one more: whether a resting bed is in the count for the rest or outside it, which `garden-paused-space.html` answers in the other direction for the summary sentence.

Both are a decision about what the index states before they are a drawing, so nothing here guesses at them.

## One the sweep found and this branch did not fix

The two size questions have the same shape the count question had, one step further out.

A length is answered from bands, and the top band is open: `Longer than 4 m`, `Deeper than 24 in`.
An open band is planned at its boundary, deliberately, because a bed reported shallower than it is costs a crop off the shortlist while one reported deeper costs a crop that does not fit.
So a gardener with a ten metre bed is planned for as having four.

It is not a ceiling in the sense the ruling is about: nothing becomes unreachable, every crop is still offered, and the read-back says `Longer than 4 m` rather than a flat figure, so the gardener is not told something false.
It is an understatement rather than a cap, and the fix is a question about how a measurement is asked for rather than about how many of something there are.
The counting panel cannot answer it: `component-inputs.html` publishes it as a count, the free-text field is for a name and a city, and nothing in the system asks for a number with a unit.

So the request is what a size question looks like when the band it lands in is open at the top, and whether the product should ask for the real figure there or keep planning at the boundary and say so.

## What did not change

The plan is still the only gate and it still gates nothing.
`MVP_ALLOWANCES` sets no ceiling on spaces, containers or plantings, `PLANS_ARE_IN_FORCE` is still false, and a null ceiling still means no ceiling.
Every refusal the app draws for a plan ceiling is built, wired and unreachable, which is the state the captain's direction of 18 August 2026 put it in.
