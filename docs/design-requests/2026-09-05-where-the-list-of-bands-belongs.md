# Where the list of bands belongs

**A record of what was asked on 5 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
It records a departure from two published cards so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the card and the app follows the captain.

It is the second half of `docs/design-requests/2026-09-04-where-the-list-of-hours-belongs.md`, one screen over and one day later, and every argument there holds here.
What is new is that this question is asked on two surfaces rather than one, and that the list it moves is the one the product is about to grow.

## What moved

The weekly time budget moved off both screens that ask for it and onto a sheet.

The captain, in their own words: "The selector for how many hours you have: right now we have three options and they're very generic, which is good, but allow the user to have a few more options and make it a drop-down list instead."

This is the drop-down half alone.
How many bands there are and what each one releases is a separate product decision the captain is answering, and nothing here adds, renames or reorders one.

So each screen states the band that stands on one closed row, and the list is what that row opens.
`apps/app/src/ui/time-budget-picker.tsx` is that sheet.
`apps/app/src/ui/pick-sheet.tsx` is what it is built on, which is the hours' own sheet lifted out whole on the same day so that the two questions are one arrangement rather than two: a heading, an optional line saying where the list stops, and a list that opens on the answer that stands.

Both surfaces moved together, because they are one question drawn twice.
Setting up's step 4 is `apps/app/src/screens/onboarding/plan.tsx` and the You tab's own screen was `apps/app/src/screens/time-budget-screen.tsx`, and `component-surfaces.html` already states that the second is the first "with the step counter taken off and the answer that stands today marked".
A drop-down on one of them and a row of choices on the other would be two answers to one question.
That screen went on 6 September 2026 with the settings work, because once the row stated the band the screen behind it asked a question the row had already answered: the row on the You tab opens this same sheet directly now, so the two surfaces that draw the question are setting up's step 4 and the tab itself.

## What the cards draw instead

`scenario-onboarding.html` draws step 6 as three choice controls on the screen, and `component-surfaces.html` draws its own specimen of the same question the same way.

Neither card argues for that arrangement in its own words, which is where this differs from the hours.
`screens-daily-message.html` gave four reasons for keeping fourteen hours on the screen and the app had to answer each of them.
Here the arrangement is drawn and not defended, so what the app departs from is a picture rather than a stated rule.

The one sentence either card writes about the shape is `component-surfaces.html`'s own: "the same question, the same three answers, the same reassurance underneath".
The app keeps the words of that sentence exactly and no longer draws three of anything.

## How far the departure is, measured

`onboarding-time` is the one of the two surfaces a card is judged against: `tools/visual-harness/src/coverage.ts` maps it to `scenario-onboarding.html`'s own `onboarding-6`.
`time-budget` was listed under `WITHOUT_REFERENCE` there, because `component-surfaces.html` draws the row and `scenario-onboarding.html` draws the question with its counter on, and neither of those is that screen.
That name left the catalogue with the screen on 6 September 2026 and `you-time` is the entry now, which is this same sheet opened from the tab and carries the same reason.

Measured on 5 September 2026 with `pnpm shots compare --reference cards --surface onboarding-time`, at 412, in both palettes.
Before the change the app matched the specimen at shape 0.982 light and 0.983 dark, colour 1.000 in both, with the words identical.
After it the same pair reads shape 0.712 light and 0.710 dark, colour 0.863 light and 0.987 dark, with three lines of words changed: the two band labels the screen no longer draws, and the `Next` the step gained.

The one surviving band label is the middle one, because the fixture stands on it, and that is the row the screen now states.
So the whole of the measured departure is the two labels that moved into the sheet and the control that commits the answer, which is exactly what this request stages.

## What the app did not change

**The bands themselves.**
Three, in the order the catalogue declares, with the same words on each.
`data/enums/weekly_time_budget.yaml` is untouched, and so is `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET`.

**The order, which is load bearing.**
The catalogue is ordered low to high "because an unanswered question falls to the lowest band", so the list is drawn in the catalogue's own order rather than sorted anywhere, and a gardener who never opens the list still records the lowest band.

**One press is still the whole act.**
The sheet has no confirm and nothing is announced afterwards, which is what `component-surfaces.html` already says about this screen: "the change shows where it acts".

**The heading, the sentence under it and the note.**
`How much time do you have?`, `It does not decide what you can grow` and the reassurance under the answers are all unchanged and all still on the screen.

**The failure card keeps its place.**
`component-surfaces.html` draws it above the answers rather than under them, "because the answers are the retry it offers".
The row is what stands in that place now and it is the way back to those answers, so the card is still above it.

## The one thing that is worse, named rather than worked around

`TIME_NOTE` stays on the screen rather than moving into the sheet, so while the list is open the note is behind the scrim.

The alternative is worse in a way that is easier to miss: the note is a statement about the question rather than about the list, so drawing it inside the sheet would put it under a heading that repeats the question and would leave the screen behind the scrim saying nothing about what the answer costs.
The note is read before the row is pressed and it is still there when the sheet closes.

It is named here because it is a real loss and the system may want to answer it, most plainly by giving the sheet a line of its own in the slot the hours' sheet uses for `hourBoundLine`.

## What the system needs to settle

**Which card gains the row and the sheet.**
Two draw this question and both would have to move together.
`scenario-onboarding.html` draws it as specimen `onboarding-6`, which is the third phone of its step 4 to 6 row, and `component-surfaces.html` draws it again as one of its own screen specimens.
What each needs is the row: what it states, whether it carries a caption, and whether the chevron is the mark.
The app draws it with no caption, because the question is the heading over it and a row repeating it would say the same thing at a smaller size, and with `PickRow`'s own chevron, because there is a destination.

**Whether the sheet is drawn once or per question.**
The product now has two sheets of exactly this shape, the hours and the bands, and one component behind them.
If that is the system's arrangement it belongs in `component-surfaces.html` beside the sentence that already gives the sheet to "a detail that should not lose its place", and the two cards can then name it rather than each drawing a list.

**What the note does while the list is open.**
Named above, and it is a question about this pair of surfaces rather than about the sheet in general: the hours' sheet has no note behind it.

**Whether a settings screen and a setting-up step may draw one question two ways.**
The app's reading is no, which is why both moved on one day.
`component-surfaces.html` already says as much, and this is the first change that tested it.

## What a fourth band would need, and what it turned out to need

Nothing in either screen, nothing in the sheet and nothing in any test.

The list is drawn from `WEEKLY_TIME_BUDGET_VALUES` and labelled from `TIME_BUDGET_ANSWER`, the row states whichever band stands, the fall-through reads the first value in the catalogue's own order, and every test sweeps the vocabulary rather than counting answers.
So a band is a value in `data/enums/weekly_time_budget.yaml`, its label, and its weekly release cap, and that is the whole of it.

**That was answered the same day rather than left as a claim.**
The captain approved five bands, the fourth and the fifth were built, and neither screen, the sheet, nor a test of any of them changed.
`docs/design-requests/2026-09-05-a-few-more-bands-for-the-week.md` is that half, and it carries the five bands, their caps and the words they are called by.

The one thing the app does check is that each band's words fit the row they are drawn in: `apps/app/src/ui/every-pick-sheet-label-fits-one-row.test.ts` measures every label in the real face against the track a `PickRow` gives it at the narrowest width a container is drawn at, and names any that would wrap.
The three bands there were on the day this was written measured 187.46, 187.46 and 175.86 against a 208.00 track, so there was room and not much of it, and the fifth band spent it.
`docs/design-requests/2026-09-05-a-few-more-bands-for-the-week.md` is where what every band measures now is recorded, along with the top band's first wording, which did not fit and had to be rewritten.
That 208.00 moved as well, because the row's own inset rose later the same day and the track is 196.00 now; see `docs/design-requests/2026-09-05-a-row-in-line-with-the-controls-beside-it.md`.
The guard derives the track from that inset rather than restating a figure, so it is the place to re-read either figure from rather than this page.

## What the app did not do

It did not add a close control to the sheet, and it did not add a confirm.
Both would answer a layout instruction by reversing a settled design decision.

It did not add, rename or reorder a band, and it wrote no migration.
That is the captain's own decision and it was held for them; they took it the same day, and `docs/design-requests/2026-09-05-a-few-more-bands-for-the-week.md` is where the two bands they added are staged.
Nothing was renamed or reordered there either.

It did not change a word of what any band is called, or of anything either screen says.
The band the captain added above it later moved the top band's own words, which that request carries.
