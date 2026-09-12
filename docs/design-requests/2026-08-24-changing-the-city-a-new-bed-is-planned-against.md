# Changing the city: four gaps the built screens ran into

**A record of what was asked on 24 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 24 August 2026, building `screens-your-city.html` and the corrected first row of `component-surfaces.html`.
Both screens are drawn and both were followed; these are the places the drawings do not reach and the app had to decide something.

## 1. The give-back says nothing where the new season is shorter

`screens-your-city.html` publishes one closing clause for the give-back:

> That is a longer season than the one you have been gardening in.

It publishes no clause for the other two cases, which are a season that is shorter and a season that is the same length.

The app therefore says nothing at all in those cases.
The card is drawn, the zone is stated, both frost dates are stated and the season is stated in days, so a gardener moving from Portland to Minneapolis reads every figure and reads no sentence about them.
That is deliberate: writing the opposite clause here would be inventing product voice on the one screen the system has just drawn in full.

What the system is being asked for is either the missing clause or a ruling that silence is right.
Silence is defensible: the two figures are side by side and the shorter season is not a warning, because nothing about it has gone wrong.
It is worth settling all the same, because a gardener who moves north is the case the sentence would matter most in.

`A_LONGER_SEASON` in `apps/app/src/you/copy.ts` is the one string, and the branch it hangs on is one line in `foundRecordLine` in `apps/app/src/screens/change-city-screen.tsx`.

## 2. The band on the give-back has no published mark

The card draws the give-back's band as a resting weather band carrying:

> Your 5 beds keep Minneapolis. New beds will use Portland.

`scenario-add-space.html` gives this app's band component a rule the drawing cannot express on its own: a band is a hue **and** a mark, because "a coloured rectangle with no boundary and no mark is not this component" and two bands in the resting hue say entirely different things.
The published vocabulary is four marks, in `apps/app/src/band.ts`: the alert, the clock, the cloud and the question.

None of the four is written for a statement about what a change reaches.
The app draws the clock, because the sentence is about what happens from now on and the clock is the resting mark the system already gives to a plan that has moved.
It is the least wrong of four rather than the right one.

The ask is a mark for this band, from the published set or as a fifth.
A fifth would be a real addition to the iconography and is the captain's call rather than something the app should mint quietly.

## 3. The count in the give-back's sentence is published only in the plural

One sentence on these screens counts the gardener's beds:

> Your 5 beds keep Minneapolis. New beds will use Portland.

A gardener with one bed is the common case on a first season, and "Your 1 beds" is not a sentence.
The app inflects the count, which is the cure `count-agreement.test.ts` already states:

> Your bed keeps Minneapolis. New beds will use Portland.

It is marked as an extension where it is written, in `apps/app/src/you/copy.ts`.
The system publishing its own singular would retire the item.

There were two such sentences until 3 September 2026.
The city screen carried the other, at the foot, saying what changing the city would and would not reach, and the captain's playtest took it off with everything else that screen stated beyond the city and its zone.
So the plural is now a question about the give-back alone.

## 4. The city screen has no published failure state

`screens-your-city.html` publishes six strings and none of them is a failure.
Its own React Native note is why: it has the change writing a column on the profile, where every write path in this product already says what it could not do.

The app cannot write that column today, for the reasons `AGENTS.md` records against `0033` and `0035`, so the change is kept on the handset and the one thing that can refuse it is device storage.
A press that is refused and says nothing would be a press dropped in silence, which is the one thing every other account setting in this product is built not to do.

So the app carries the card `component-surfaces.html` already draws over the two unit rows, to the same rule: over what the answer is given on, with no control of its own, naming what is still true.
The city screen carried it until 6 September 2026, when that screen went and the row on the You tab began opening the question itself; the You tab draws the card now, above the group the answer is in.

> I still plan a new bed against Minneapolis, and nothing has changed. Try again.

`couldNotSaveCity` in `apps/app/src/you/copy.ts` is the one string and it is marked as an extension where it is written.
It is in the agent's own first person, unlike the three sentences it is built beside, because the planning is the product's where getting a message and reading a figure are the gardener's.
The ask is whether that is the right voice for this card, and the whole item retires the day the answer lives on the account.
