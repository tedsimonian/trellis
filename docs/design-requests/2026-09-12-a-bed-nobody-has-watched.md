# A bed nobody has watched

**A record of what was asked on 12 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 2026-09-12, against `scenario-four-questions.html`, `garden-space-settings.html` and `garden-plot.html`.

The captain's standing rule for the whole product, in their own words on 12 September 2026:

> "the AI should never fabricate or synthesize data. All its job is to use the data available from the sources of truth that you have to make a decision by creating a task that's most appropriate for the user to do and also to guide the user. Other than that, it is never creating new data or synthesizing data."

An audit of every figure the app states, run the same day, found the sun question breaking it.
Question three offers five answers and the last is `I have not watched it`.
That answer was stored on the bed as the number 6, and nothing downstream could tell it from a gardener who had watched the bed and counted six hours.

Two surfaces then stated it as a fact.
The bed's own settings row read `6 hours` back to a gardener who had just said they had not watched it.
And thirty-two of the thirty-five curated records ask for exactly six hours of sun, so the catalogue drew a tick against `Sun` on almost every card in it, for exactly the gardener who had told the product they did not know.

Planning against six is allowed and is not what changed.
Stating six back as an observation is not, and a tick on `Sun` is a factual claim that this bed gets the sun this crop wants.

So the bed now carries no figure at all where nobody has watched it, and the three places the figure reached each answer the absence in their own way.
This is what that needed and where it parts from what the cards publish.

## 1. The line under question three no longer promises the middle

`scenario-four-questions.html` draws the question with `Near enough on a bright day. If you have not watched it, say so and I will plan for the middle.` under it, and its own note says of the last answer that "it plans at six hours, which is what every garden in this product was planned against before the question existed".

The product no longer plans at six, so the sentence would be a promise it does not keep, which is the same defect the sun question was introduced to fix: the facing screen promised to correct an assumed six hours as things grew and nothing anywhere ever did.

It reads `Near enough on a bright day. If you have not watched it, say so and I will not guess.`

**What is asked:** the sentence, or confirmation of it.

## 2. The bed's settings row states the band that was pressed

`garden-space-settings.html` puts the sun row at the head of the environment group, and the row stated the stored figure through the same phrase the read-back used, so it read `6 hours`, `5 hours` or `7 hours`.

A settings row says what was answered, and what was answered is a band.
The middle of `4 to 6 hours` is five, so `5 hours` stated a figure nobody gave even on a bed somebody had watched.

The row now states the band in the words question three offered it in: `Less than 4 hours`, `4 to 6 hours`, `6 to 8 hours`, `8 hours or more`, or `I have not watched it`.
The screen behind the row already marked that same band, off the same reading, so the row and the question it opens now say one thing rather than two.

**What is asked:** confirmation that the row states the band rather than a figure.

## 3. The line under a space's name drops the sun where nobody gave one

`garden-plot.html` writes `Outdoors · south · 6 h sun`, and the line carries three facts.

The bearing already drops out of it where the gardener said they were not sure, and the sun now does the same: a bed nobody has watched reads `Outdoors · south`.
The short form stays exactly as the card draws it wherever there is a figure, because the bar this line sits in shares 98dp with a back control and the card is emphatic about what a fourth part costs there.

**What is asked:** confirmation that the sun leaves the line rather than standing on it with no figure behind it.

## 4. The line still states a band middle wherever there is a figure

The same line states the figure the pressed band holds, and three of the four bands that hold one hold a middle rather than anything the gardener said.

A bed answered `4 to 6 hours` reads `Outdoors · south · 5 h sun`.
A bed answered `Less than 4 hours` reads `Outdoors · south · 2 h sun`.
Five and two are the middles of those two bands, and neither is a number anybody pressed or typed.

That is the rule item 2 above already names while fixing the settings row: the middle of `4 to 6 hours` is five, so `5 hours` stated a figure nobody gave even on a bed somebody had watched.
The settings row answered it by stating the band in the words question three offered it in, and this line still states the middle.

The row's answer will not transfer to it.
The bar this line sits in shares 98dp with a back control, and `garden-plot.html` is emphatic about what a longer part costs there: it is the card's own reason for cutting this line from four parts to three.
`4 to 6 hours` is longer than the `5 h sun` it would stand in for, and the longest of the five labels is longer again.

**What is asked:** what short form this line should state instead, or whether the sun should leave the line altogether.

## 5. The `Sun` row on a catalogue card has a third mark

`CONDITION_MARKS` publishes three, a tick, a cross and a dashed box, and the dashed box was reachable from one condition only, which is what is in the container.
The captain drew that third state themselves: a fact nobody has stated is not a fact that is false.

`Sun` is the second condition to reach it.
A bed nobody has watched gets the dashed box on every card in the catalogue, because neither other mark is available: a tick claims the bed gets the sun and a cross claims it does not, and nothing measured either.

The card's status is unaffected, because the dashed box never moves one.
What that changes in practice is one crop: celosia is the only curated record that asks for more than six hours, so it used to sit on the struggling list for this gardener and now sits with the rest.
That is the honest answer rather than a wider one, because the product has nothing to rule it out on.

**What is asked:** confirmation that `Sun` may answer the third mark.

## What is not asked

**A sixth answer, or a way to skip question three.** `I have not watched it` is already the real answer for somebody who has not, and the whole of this request is making the rest of the product mean it.

**Anything about the other two sun screens.** What is beside the bed and what is above it are unchanged, and neither can be read back off what is stored, for the reason `docs/design-requests/2026-08-24-what-a-space-lets-you-change.md` gives.

## Dated records this supersedes

A sentence recording a measurement or a decision taken on a date stays as it was written; a sentence claiming what the app does today is corrected.
These are the second kind, and they are named here rather than edited in place.

**`docs/design-requests/2026-08-25-how-much-sun-does-it-get.md:26` gives the line under question three as ending `say so and I will plan for the middle`.**
It ends `say so and I will not guess`, for the reason item 1 above gives.

**The same file at line 55 says the vague answer plans at six hours.**
It states no figure at all now, so nothing plans against one: the bed carries none, the catalogue's sunlight row answers `not_said` on every record, and the four bands that do state a figure are unchanged.

**The same file at line 133 says `sun_hours_estimate` is a figure one band was turned into, so the band is read back out of it and marked.**
That is still how the four counted bands are marked.
`not_sure` is marked off the absence of a figure instead, which is why nothing has to stand in for it any more; the row the run opens on states the same band, which is item 2 above.

## Baselines this makes stale

`garden-settings` in both palettes, which is the four frozen files counting the readings beside the pictures: the sun row states a band where it stated a count of hours.
`onboarding-sun` draws the changed line under question three and has never been frozen, so there is nothing there to make stale.
Nothing else moves, and that is read rather than assumed: every harness garden carries a sun figure, so the line under a space's name and every sunlight mark in the catalogue are what they were.
No refreeze is taken here: the wave refreezes once on `main`, and `AGENTS.md` carries the standing list.
