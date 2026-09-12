# Where the list of hours belongs

**A record of what was asked on 4 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 4 September 2026, out of the captain's playtest of 3 September 2026.
It records a departure from a published card so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the card and the app follows the captain.

**Amended 6 September 2026, when the daily-message screen went.**
The settings work of that day took the screen this row and this sheet stood on: the daily message turns over on the You tab itself, and the hour is a row on that tab opening this same sheet.
The sheet, the list inside it and every argument below are unchanged by that, so what follows is kept as it was raised and every sentence in it saying what the app draws on the screen is a record of what the app drew until that day.
`docs/design-requests/2026-09-06-settings-that-read-like-settings.md` is the record of the shape that replaced it.

**Amended again 11 September 2026, when the answers moved off the tab.**
The captain's playtest of that day put every answer about being reached on a view of its own, so the row that states the hour and opens this sheet is a row of `apps/app/src/screens/notification-settings-screen.tsx` rather than of the You tab.
The sheet and everything below are untouched by that as well, and the row is still drawn only while the kind the hour governs is on.
`docs/design-requests/2026-09-11-every-notification-is-the-gardeners.md` is the record of that view.

## What moved

The fourteen hours moved off the daily-message screen and onto a sheet.

The captain, in their own words: "under the notifications you have a huge list of times, just change that into a drop-down list, you do not need to have a huge list like that, it eats up space unnecessarily."

So the screen states the hour that stands on one closed row and the list is what that row opens.
`apps/app/src/ui/hour-picker.tsx` is the sheet, built on `SheetSurface` in the shape `DayPickerSheet` and `GroupCountSheet` already take, so it is an arrangement the product already publishes rather than a new one.
The row is still drawn only while _One message a day_ stands, because with frost warnings only there is no hour to state.

## What the card draws instead

`screens-daily-message.html` draws the hours as rows on the screen, and it argues for that arrangement in its own words rather than leaving it implicit.

**One question, and a follow-up that belongs to one of its answers.**
The hour is a detail of _One message a day_ rather than a second question, which is why the question is singular, why it sits at the top in `actionTitle` and why nothing is titled above it: "a title above it would say the same thing at a smaller size".

**The list is a list rather than fourteen controls.**
"A choice control is for answers a gardener weighs against each other. A list is for targets a gardener finds", and "nobody compares nine in the morning against ten".

**The list opens on the hour that stands.**
Otherwise "a gardener who set 18:00 arrives at a screen whose answer is off the bottom and reads the list as having no answer at all".

**The screen is top aligned in both of its states.**
The card's reason names the list: with frost warnings only there is no hour list, and centring would lift the two answers a couple of hundred points up the screen the moment one of them was pressed, "which moves a control out from under the thumb that just pressed it".

## What the app did not change

**The list inside the sheet is the card's own, unchanged.**
It is still a list rather than fourteen controls, it still opens on the hour that stands, and it still says where it stops rather than reading as a list that had failed to load the rest.
That is deliberate: every one of the card's arguments for the list is about what the list is and how it behaves, and none of them is about where it stood, so moving it touched none of them.

The heading over the hours is still `When it arrives`, which the card settles.
One press is still the whole act, and the sheet has no confirm, exactly as the screen had none.
The screen is still top aligned.

## The scrim's name is staged elsewhere

`SheetSurface` requires a `dismissLabel`, so the sheet took one, which is `CLOSE_AND_KEEP_THE_HOUR`, written locally and marked as an extension where it is written.
That name is already staged in `docs/design-requests/2026-08-22-naming-the-scrim.md`, which gained a fourth row for it on the day the sheet was built, so it is not restated here.

## What the system needs to settle

**Where the list of hours belongs.**
The card draws it on the screen and the app now opens it from a row, and only one of those can be the published arrangement.
If the card is to keep the list on the screen, this is the item to say so on, and the app will need the captain's answer as well, since the move is theirs.
If the sheet is the answer, the card needs the row: what it states, what its caption says and whether the chevron is the mark, none of which the card draws today.

**Whether the top-alignment rule still reads the way it is written.**
The conclusion is unchanged and the app still draws the screen top aligned, so nothing here is a defect.
What has changed is that the card's stated reason names an hour list the screen no longer holds, and the height the two states differ by is now one row rather than fourteen.
So the rule is right and the sentence supporting it describes a screen that has moved.
That screen went altogether on 6 September 2026, so the rule now has no surface in the app to be read against: the two answers are a row on a scrolling settings list, and the height its two states differ by is the hour row alone.

**Whether one row and a sheet is the shape for every follow-up of this kind.**
The daily message is the first place a settings screen has a detail belonging to one of two answers, and the product now answers it twice: the two answers are choice controls in place, and the detail behind one of them is a row that opens a sheet.
If that pairing is the system's, it belongs beside the sentence in `component-surfaces.html` that already gives the sheet to "a detail that should not lose its place".

## What the app did not do

It did not add a close control to the sheet, and it did not add a confirm.
Both would answer a layout instruction by reversing a settled design decision.

It did not shorten the list, drop the bound or change a single word inside the sheet.
The captain asked for the list to stop taking the screen, not for the list to say less.
