# Taking something out of a garden

Recorded 24 August 2026, while building the one confirmation screen the captain's ruling of the same day asks for.

Section 5 of `data/trellis-captain-decisions/2026-08-24-mvp-scope-and-garden-spaces.md` says that every destructive option in the application gets a confirmation screen.
`component-confirm-destructive.html` draws that screen in full, and the app now follows it: one surface, four callers, and nothing on it that a caller may set beyond the thing being named, the counted rows, the closing sentence and the two labels.

This file is what the card left open, and what the captain has since asked for over the top of it.
Several wordings are written locally and marked as extensions, two doors the card names are not built because the screens they hang off do not exist yet, and one thing the card refuses by name is now built because the captain asked for it.

## Sentences the system does not publish

Each is written in the product's own voice and gated by `apps/app/src/removal/copy.test.ts`, which holds every one of them to the voice rules and to `renderRule.cardBodyMaxChars`.
They are proposals rather than settled copy.

### 1. The confirmation was opened about something that has already gone

The screen is pushed over a tab that goes on rebuilding its own garden behind it, and the same bed can be archived on another handset while it is open.

- Heading: `It has already gone`
- Sentence: `I could not find it in your garden, so there is nothing here to take out.`
- The one control: `Go back to your garden`

The hue is the rest one rather than the rust, on the reasoning `timeline-task-detail.html` settled for the day moving on from a job: nothing has failed here and nothing of the gardener's has been lost, the thing they came to take out is simply already out.
The control is inside the card, for the reason `GardenOutOfReachScreen` puts its own there: this route has no bar over it and no other control on it.

### 2. The removing row on a gardener's only garden space

- Label: `Delete this space`
- Second line: `This is your only garden space. Add another and this one can go.`

**A season names at least one garden space.**
`spacesOf` in `apps/app/src/day/season.ts` states that as a type rather than as a check, so a season with none cannot be read back at all and the last space cannot be taken out on the device.
The row keeps its place and says the reason and the way out, which is the shape `garden-containers.html` publishes for the last container in a bed: a row that vanishes teaches nothing, and a gardener who came looking for it needs to be told where to go.

**The open question is whether that is the right answer at all.**
The alternative is that deleting a last space lands the gardener back at setting up, with their account and their diary intact.
That is a second exception the card does not name and it changes what the whole product does on one press, so it is the captain's rather than firstmate's, and it is not built here.

### 3. What a screen reader says of the removing row

- `Asks first, then takes this space out`

The same shape `changeWhatYouCall` and `CHANGE_WHAT_THIS_BED_IS_FOR` already have, which is the verb and then what it acts on.
It names the asking because that is what the press really does: a hint promising the space was gone would be the row lying about its own destination.

### 4. The row on the Account screen

- Label: `Delete my account`
- Second line: `Everything goes, and none of it comes back`

The card draws this row as a fragment and leaves the screen it sits on to `component-sign-out.html`, which is open to growing.
The counts are deliberately not on the row: a row that counted would be a row whose words changed every time a plant was sown, and the counts are on the screen it opens.

## A typed name, which the card refuses by name

Added 3 September 2026, after the captain playtested the account screen.

`component-confirm-destructive.html` says in as many words that this screen carries "no bar, no back control, no status line, no countdown and no typed name".
The captain asked for one anyway, and where the captain and a card disagree the captain wins:

> when they click on delete my account it shows a confirmation dialog where they have to type in Delete my account in there and press ok to accept it This is to double make sure that account isn't deleted by accident

So the account caller now draws a field above the two controls, and the act control is drawn shut until what is in it matches.
Nothing new was invented for it: the field is the one `component-inputs.html` already publishes and the act stays the choice control the confirmation already draws, because the token set names no destructive colour role and inventing one here would be inventing a role rather than following the system.

**It is the account and no other caller.**
Deleting an account is the one act in this product that really deletes anything, which is what `0037_before_something_is_gone.sql` is built around; a space, a container and a plant are archived, keep their diary and can be described again.
So the typed name is what separates the irreversible act from the three reversible ones rather than a tax on all four.

**The phrase is the act control's own label read back**, which is `Delete my account` today, so the field can never ask for words no control on the screen names.

**Case and surrounding whitespace are forgiven and nothing else is.**
The captain's reason is that a phone keyboard capitalises the first letter on its own and failing a gardener for that is a trap rather than a safeguard, and the space a keyboard leaves after a word it completed is the same kind of keystroke.
A partial match is refused, because forgiving that would make the field a formality.

**The keyboard's own go key does nothing but put the keyboard away.**
The captain asked for the words and then a press on the confirming control, and a return key that ran the act would put the most destructive thing in the product one keystroke from a gardener who was still reading.

- The field's label: `Type Delete my account to be sure`

What the system is being asked to settle is the field's place in the frame, its label, whether it carries a placeholder, how the shut act control is drawn on this screen, and whether the other three callers stay exactly as they are drawn today.

## Two doors that are owed and not built

The removal act is built for all four callers and is proved for all four.
Two of the four have no way in yet, because the screens the card hangs them off do not exist in the app.

**A container.**
`garden-containers.html` puts `Take these out` on a container settings screen, reached from a `What is in it` row on `garden-space-settings.html`.
Neither screen is drawn in the app: a space's own block holds the naming rows, the purpose row and now the removing row, and there is no per-container screen anywhere.

**A plant.**
`voice-is-it-finished.html` owns that door.
The Garden tab's chips open the counted field and nothing else, and tapping a plant deliberately opens nothing, because a per-plant log is the diary broken up again.

Both are wiring rather than new work on this screen: `useOpenRemoval` in `apps/app/src/navigation.tsx` takes either removal today, `removalAsk` already counts both, and `0037_before_something_is_gone.sql` already holds both writes.

**Both doors were opened on 24 August 2026 and neither is owed now.**
The two screens the card hangs them off were built that day: `Take these out` is the last row of a container's own settings, and taking a plant out is what follows the gardener answering that a crop is finished.

**A plant also opens now, and it is not that door.**
The captain's playtest of 3 September 2026 took the drawing off the Garden tab, so a plant is a row in a plain list and pressing it opens the plant's own screen; `The Garden tab's chips open the counted field and nothing else` above describes a surface the app no longer draws.
What has not changed is the reason it opens no book: that screen states what the plant is and what is asking for it today, and a log of everything that has happened to it would still be the one diary broken up again.
`docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md` is what the Garden tab draws now.

## One consequence worth stating

A diary entry filed against a space that has been deleted keeps its entry and loses its place line.
`DiaryEntry.place` is already `string | null` and `placeOf` reads the space out of the garden, so an entry whose space is gone simply draws no line under its headline.
That is the honest drawing and it is what makes `Your diary keeps everything that happened there.` true rather than nearly true, but the design system has not been asked whether a place line should say something instead.
