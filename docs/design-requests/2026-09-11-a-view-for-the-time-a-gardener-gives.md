# A view for the time a gardener gives

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design project: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the You page.
It records every place where the time question now says or draws something a published card says differently, so that each departure is on the record rather than silent.
It is not an argument for reversing any of them: the captain's instruction overrules a card, and the app follows the captain.

The captain's own words are the whole of the brief:

> The 'weekly time' should be changed to be more comprehensive.
> Name it 'Time investment', and have it open to a new view with the following settings: Number dial (changes based on unit selector), Unit selector (hour, minute), length selector (day, week, bi-weekly, monthly, yearly).
> Basically the user should be able to have complete dynamic control over how much time they can invest into gardening, they can input 10 minutes a week, 1 hour a day, 30 minutes bi-weekly, and so on.

The design style stays; the question does not.
No token moved, no colour was invented and no spacing step was added: every departure below is the same vocabulary answering a wider question, laid out in the shapes the system already publishes.

## What moved

**The answer stopped being a band and became an amount, a unit and a period.**
`Weekly time` offered five labels and the gardener took whichever was nearest.
`Time investment` takes a figure of their own: 11 minute amounts and 12 hour amounts against five periods, which is 115 answers where there were five.
Every one of the five bands lands on the equivalent figure with nothing to do and nothing lost, so a gardener who had answered reads their own week back in the new words on the first launch.

**The row opens a view of its own, and its answer stands in the caption.**
That is measured rather than judged, and the figures are the reason the row could not keep its old shape.
`Time investment` is 124.40dp at the row's own name step against the 196.00dp track a row that opens something leaves, so a value beside the name would have 71.60dp.
The shortest answer the view can produce is `1 hour a day` at 82.64dp and the longest is `55 minutes every 2 weeks` at 173.01dp, so not one of the 115 fits beside the name.
The caption track is 208.00dp, which the longest of them clears by 34.99dp, so the row draws the city row's own shape on the same tab: the name, with its answer under it.
`ui/every-settings-row-fits-one-line.test.ts` sweeps all 115 rather than an example of one.

**The view is a pushed screen on the You stack, not a sheet over the tab.**
A sheet records without moving a flow on and carries one closed list, which is what the hours and the bands each are.
This carries three controls that answer one question together, and a gardener changing the unit is changing what the dial beside it can state, so the whole of it has to be readable at once with a bar over it and a way back that is not a scrim.
It is `PushedScreen` with `listed`, which is the frame the city question and the plant's own screen already take.

**The figure the three controls have come to is stated back in plain words.**
`1 hour a day` at `displayMedium`, at the top of the screen, which is the step `screens/change-city-screen.tsx` states the city it found at.
It is the one thing on the view the gardener came to be told, and it is the same phrase the row on the tab and the failure card say, so the view, the row and the refusal cannot come to word one week three ways.

**An impossible answer is unreachable at the control rather than refused after the fact.**
Both dial targets shut at the ends of the standing unit's own bounds, and changing the unit lands the amount on the nearest figure the new dial can really state.
So there is no answer to reject, no error to draw and no confirmation to press: every press is itself the answer.
The two dials stop at different figures for reasons a gardener can read off the screen, since sixty minutes is an hour the selector beside it already offers and twelve hours is half of the shortest period on offer.

**The dial's two controls are named for direction rather than for one.**
`Less time` and `More time` where the counting panel writes `One fewer` and `One more`, because the minute dial steps in fives, so a control promising one would be wrong at every press it makes.

**Neither stack carries a heading, and the room around them is what tells them apart.**
`tokens.space.md` between the four things on the screen and `tokens.space.xs` between two answers inside one stack, which is the gap `ui/asked-screen.tsx` already draws a closed question at.
Two headings would be two more words on a surface the captain asked for fewer of, and the marked answer in each stack already says which question it belongs to.

**One sentence says where the planner cannot honestly act on a period, and it is said on the view.**
`I plan a week at a time, so your answer becomes a share of each week rather than being saved for the day or the month you named.`
It is a `Band` in the resting hue with the clock mark, which is the pair `screens/change-city-screen.tsx` draws its own consequence on: nothing has gone wrong, and the sentence is about how the plan spends the answer from now on.
The gardener still decides, which is the product's own standing rule: the app may say a thing is a poor fit and must still let them choose it.

**A refused write is said on the tab, over the row that states it.**
`You still have 30 minutes a week and nothing has changed. Try again.`
That is the failure card `component-surfaces.html` already draws over the two unit rows, and the city row's own precedent for where it stands, which is above the `Garden` group with no control of its own.
What is new is only the middle of the sentence, which is now built from the three parts rather than being one of five labels.

**Setting up is untouched and still asks the five bands.**
That is deliberate rather than unfinished: the playtest was of the You page, and the flow the captain cut to five questions on 5 September 2026 is not one to lengthen a question on.
So `ui/time-budget-picker.tsx` survives with two readers, which are setting up's own step and the copy module behind it, and the sheet `docs/design-requests/2026-09-05-where-the-list-of-bands-belongs.md` staged is still drawn there.

## Design system catch-up

Every entry below now states something the app does not do, and this list is the running record of that.
None of them is a defect in either half: the captain's instruction of 11 September 2026 is what moved the app, and the cards were drawn before it.

**`component-surfaces.html` draws the weekly time row with a band beside its name.**
Its own You tab specimen reads `About 30 minutes a week`, and the app draws `Time investment` with the gardener's own figure in the caption under it.
The card's stated rule survives the change and is the reason for it, which is that every row states its current answer in words; what could not survive is the answer fitting on the row's own line, and the measurement above is why.

**The same card draws three choice controls for this question and states the words for them.**
`docs/design-requests/2026-09-05-where-the-list-of-bands-belongs.md` had already raised that picture against a sheet of five; this supersedes the question rather than answering it, because the You page no longer draws a list of bands at all.
The question the card's picture was drawn for is still asked, in the same three choice controls, on setting up's own step.

**No card draws a number dial, a unit selector or a period selector.**
The dial is `ui/counted-field.tsx`, which `component-inputs.html` publishes as a stepper rather than a number pad and calls the product's answer to every count a gardener owns, read here for an amount of time rather than a count of containers.
Both selectors are `ChoiceButton` stacks, which is the drawing the system publishes for a question with a closed set of answers.
So nothing is new; what the system has not settled is whether three controls answering one question want headings over them, and the app has answered that with room for now.

**No card publishes a period vocabulary, so the five words are extensions.**
`Every day`, `Every week`, `Every 2 weeks`, `Every month` and `Every year` on the controls, and `a day`, `a week`, `every 2 weeks`, `a month` and `a year` inside the phrase.
The captain asked for `bi-weekly` and the product says `every 2 weeks`: the word means every two weeks in one reading and twice a week in another, and a setting that changes how much work a gardener is handed cannot be stated in a word half its readers will take the other way.

**The two dial controls are named against the counting panel's own words.**
`component-inputs.html` writes `One fewer` and `One more` on that panel, and this view writes `Less time` and `More time` for the reason above.
The question for the system is whether the panel's labels belong to the panel or to a count, and this is the first surface to read it for something that is not one.

## Dated records this supersedes

A sentence recording a measurement or a decision taken on a date stays as it was written; a sentence claiming what the app does today is corrected.
These are the second kind, and they are named here rather than edited in place.

**`docs/design-requests/2026-09-05-where-the-list-of-bands-belongs.md:34` says the row on the You tab opens the bands sheet directly.**
It did from 6 September 2026 until this change; the row opens the Time investment view now, and the two surfaces that draw the bands question are setting up's step and nothing else.

**The same file at line 51 says `you-time` is the sheet opened from the tab.**
`you-time` is a pushed route on the You stack now, titled `Time`, and it photographs the view rather than a sheet.

**The same file at line 112 says a band is a value in `data/enums/weekly_time_budget.yaml`, its label and its weekly release cap, and at line 64 that `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET` was untouched.**
That table is gone: a band names a figure of minutes a week in `TIME_INVESTMENT_BY_WEEKLY_BAND` and the curve answers the cap from that figure, so what a new band needs is its own week rather than its own number of jobs.
The five numbers are unchanged, which is what makes the move a migration; `AGENTS.md` holds what adding a band costs today.

**`docs/design-requests/2026-09-06-settings-that-read-like-settings.md:47` says the weekly band opens the sheet that offers the bands.**
It is one clause of a sentence about four rows, and the other three are unchanged.

**The same file at line 77 says the app draws `Weekly time` and `30 minutes`.**
It draws `Time investment` and the gardener's own figure.

**The same file at line 81 says the app gives the weekly band a sheet where the card gives it a screen.**
The app gives it a screen now, which is not the card's screen: the card's is setting up's step with the counter taken off, and this one asks a question setting up does not ask.

**The same file at line 269 is not superseded and needs no correction.**
It records that `city`, `you-time`, `you-hour`, `you-message-off` and `you-notifications-off` have no frozen baseline at all, and all five still have none.

**`docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md:131` names `SHORTLIST_SIZE_BY_TIME_BUDGET` as one of the two jobs the time question does.**
It does both of them still, and the shortlist reads `SHORTLIST_SIZE_CURVE` at the minutes a week the answer comes to, because the length of the list moved onto the same curve reading the release cap did.

## Baselines this invalidates

`pnpm shots baseline` refreezes every surface or none, so this branch names what it makes stale rather than refreezing.

`you` is stale in both palettes, which is four frozen files counting the readings beside the pictures: the second row under `Garden` changed its name and gained a caption.

Nothing else is made stale, and that is measured rather than assumed.
`you-time` is re-shaped from a sheet over the tab into a pushed route titled `Time`, and `you-message-off` and `you-notifications-off` each draw the renamed row; none of the three has ever been frozen, which `docs/design-requests/2026-09-06-settings-that-read-like-settings.md:269` already records.
`onboarding-time` is untouched, because setting up still asks the five bands.
