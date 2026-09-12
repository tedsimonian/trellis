# Taking something out of a garden

**A record of what was asked on 24 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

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

**The failure card says that same second line, from 6 September 2026.**
The row is a statement rather than a gate: it keeps its press, so a gardener with one bed can open the confirmation and reach the act, and until that day the act ran, `archive_garden_space` refused nothing of the kind, and what the gardener met was the card's ordinary sentence about signal over a bed no amount of signal would ever take out.
The act is refused on the device now, and the card says the reason and the way out instead, which is `LAST_SPACE_ROW.under` read back rather than a second copy of the same words.
Two things follow and neither is a new sentence: the row and the card cannot come apart, and the card carries no retry against a refusal that trying again can never clear, which is the rule `garden/read-failure.ts` was corrected for one screen along.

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

- The field's label, which is two lines rather than one: `Type these words to be sure:`, and then `Delete my account` on its own line under it.

It was the single line `Type Delete my account to be sure` until 5 September 2026.
"Marking the phrase out of the sentence asking for it" below is what replaced it and why, and that section rather than this list is what the label is being handed back as.
The field is no longer a row of this screen at all either; "A step of its own, which the system publishes no surface for" below is where it stands now.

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

## A step of its own, which the system publishes no surface for

Added 5 September 2026, after the captain playtested the confirmation the typed name had just been built into.

Two findings, both on this one surface:

> The delete my account input is hard to read when the keyboard is up, as the keyboard overlays on top of it.
> Instead let it be a modal that pops up when they click delete my account.

> The delete my account text is hard to realise that's what you have to type in, because it blends in with the background in dark mode.
> Look at how other apps professionally do it and do the contrast and hierarchy, and apply that as well.

So the field is no longer a row of the confirmation.
Pressing the act control raises a step that carries the ask, the field and the same two answers, and the screen behind it draws neither of them while that step is up.

### The surface, and why it is not a sheet

The system publishes Canvas, Card and Sheet, and this is none of them.

**A sheet is refused by name.**
`component-naming.html` already argues it, about a field that holds far less than this one does: "a sheet in this system is dismissed by its scrim, and a scrim over a half-typed name is not a way out, it is a way to lose it".
The field on this step is the guard on the one act in the product that really deletes anything, so the reasoning holds word for word and the stakes are higher.

So the step is the action-moment frame raised one step deeper: a full-bleed opaque surface on the canvas, painted in `bg.canvas`, with **no scrim at all**.
Nothing is drawn behind it and nothing behind it can be pressed, which is what a scrim exists to say, so there is nothing left for one to do.

**It offers one labelled way out, and the gesture is one step back rather than a second one.**
The way back is the same `ChoiceButton` the confirmation already draws, carrying the caller's own `wayBack` words, and it leaves the whole flow.
The phone's own back gesture closes the step alone and gives the ask back with the words still in the field, and it refuses while the write is in the air exactly as the way back does.
That is the sentence above said about a gesture rather than a scrim: an edge swipe is at least as easy to make by accident as a scrim tap, so answering it with the way out would lose a half-typed name by the other door.
Nothing dismisses it by accident while somebody is typing, and nothing that does dismiss it costs them what they have typed.

**One pair of answers in the whole confirmation, and the whole of the frame on the step.**
The screen behind the step draws no foot while the step is up, so the act and the way back are on the glass once rather than twice and the accessibility tree holds one of each.
The step carries the rest of the frame itself: the ask, the field, the ruled block saying what the act costs, and then those two answers.

**The block is on the step because the press that cannot be undone is made there.**
It was left on the screen behind until 5 September 2026, so the last press was made on a surface that had stopped saying what the account was losing.
It is the confirmation's own block rather than a shorter account of the same garden: the same `status.due` rule, the same counted rows and the same closing sentence, so every counted thing is named again, no count is dropped and no word is reworded.
No new copy was needed for any of it: the step says what the confirmation already says.

**It stands under the field, and that is what keeps the whole of it clear of the keyboard.**
The question and the field stay at the top of the step, where a keyboard can never reach them, so a block of any height costs them nothing and the captain's finding is answered by the same arrangement it always was.
The act is pinned under the block, so it is still read before the press.

**The named convention is Material Design's full-screen dialog**, which is what that system publishes for a dialog that requires text entry on a phone, for the reason the captain met: a dialog that floats over the middle of the screen is a dialog a keyboard covers.
It is also the shape GitHub, Vercel and Stripe each take for the same act on a phone.

### The shape inside it

The naming card's own arrangement, which is the card that already answered the keyboard question for a field of this kind: the question at the top, the field under it, and the controls pinned at the foot.
The one thing on the step that the naming card has no counterpart for is the ruled block saying what the act costs, which stands between the field and those controls; the paragraph below says why it is there and why it is under the field rather than over it.
`component-naming.html` states the reason and it is the captain's finding in the card's own words: "a keyboard takes the bottom half the moment the field is touched, and a question centred in the whole screen is a question centred behind a keyboard".

The confirmation's own screen keeps its centred block, because no field stands on it any more.

### Holding the foot clear of the keyboard, and what was measured

The step lifts its own foot by however much the keyboard covers, so the field and both controls stay on the glass with the keyboard up.

**That is measured rather than asserted.**
The step's column is laid out 800 tall, the keyboard is raised with its top edge at 540, and the column gives up exactly 260 and takes it back to 0 when the keyboard goes.
The field, the act control and the way back are all still on the step while it is up.
`apps/app/src/screens/removal-screen.test.tsx` holds it.

**Both platforms' behaviour is the same reading taken at two moments.**
Android emits `keyboardDidShow` and `keyboardDidHide`, which is what the suite drives, and iOS subscribes to `keyboardWillShow` and `keyboardWillHide`; both read the same keyboard frame through the same arithmetic, so what differs is when the lift starts rather than what it comes to.

**Why the lift is needed at all is a finding about the platform rather than about this screen**, and it is written up under "Two cards that are now wrong" below.

## Marking the phrase out of the sentence asking for it

The label over the field was `Type Delete my account to be sure`, one line, every word of it one ink at one weight, so the phrase a gardener has to type was indistinguishable from the instruction around it.

**The phrase now stands on a line of its own, directly over the field.**
The label reads `Type these words to be sure:` and then `Delete my account` under it, and the field under that.

**The line is the half of the hierarchy ink cannot carry**, and it is why the answer here is layout rather than a token.
The two inks separate by 2.14:1 in light and 1.70:1 in dark, measured below, so a mark made by ink alone is faintest in exactly the palette the captain reported.
Position does not vary by palette at all, so the phrase alone on a line reads as the thing to copy in both.

**The mark is still ink and never weight**, which is the captain's decision of 24 August 2026 about the figures table, said about a sentence rather than about a row.
Its reason carries over exactly: the scale publishes no semibold body step, so marking by weight would mean drawing the phrase at a heading step and larger than the words it sits inside.
So the instruction stays `text.secondary`, the phrase alone takes `text.primary`, and `titleSmall` carries both, which keeps the weight and the size one throughout.
No weight, no size and no token was added; the line is the whole of what was.

**The lines are derived rather than written.**
`typedNameFor` builds the label around the phrase, so splitting it back into the words before, the phrase, and the words after invents nothing and changes no word the gardener types.
`typeToBeSure` closes its sentence on the phrase for that reason, so the split gives the instruction and then the phrase rather than a third line trailing under the words to copy.

**The whole sentence is still the field's accessibility name**, so the break is seen and never heard, and a screen reader reads one label rather than two fragments.

**The named convention is GitHub's delete-repository dialog**, which writes the instruction, puts the words to type on their own line under it, and then the field.
Vercel's project-deletion dialog and Stripe's account-closure dialog draw the same shape.

### The contrast, measured in both palettes

Held to the design system's own published floor rather than to a general standard.
`packages/design-tokens/src/generated/sunlight-results.json` publishes `model.floors.body` as 7:1 unveiled, which is WCAG 2.2 AAA for body text, plus a sunlight-veiled floor of 2.6 measured at each palette's own gate case, which is overcast in light and open shade in dark.

| Run                               | Against     | Light       | Light, veiled | Dark        | Dark, veiled |
| --------------------------------- | ----------- | ----------- | ------------- | ----------- | ------------ |
| The phrase, `text.primary`        | `bg.canvas` | **15.79:1** | 3.37          | **15.23:1** | 6.44         |
| The instruction, `text.secondary` | `bg.canvas` | 7.39:1      | 2.85          | 8.96:1      | 4.04         |

Both runs clear the body floor in both palettes, unveiled and veiled.

**So the defect the captain met was hierarchy rather than a contrast failure against the background**, and the two are worth keeping apart: the instruction already cleared the floor in dark before this change, and the phrase inside it still read as part of it.

### One finding for the system, which this change works around rather than closes

The separation between the two inks is not the same in the two palettes.

| The phrase against the instruction | Ratio      |
| ---------------------------------- | ---------- |
| Light, `#191715` on `#524D46`      | **2.14:1** |
| Dark, `#f1eadf` on `#bdb5a9`       | **1.70:1** |

The ink ramp gives measurably less separation in dark than in light, so a mark made by ink alone is a fainter mark in the dark palette, everywhere in the product rather than only here.
That is the measurement behind the captain's own words, "it blends in with the background in dark mode".

**This surface answers it with position**, which is what a line of its own is and what the step around it already does: the phrase and the field are alone on a surface of their own, which is what a full-screen dialog is for.
What that does not answer is the general case, which is what the system is being asked for.
Nothing is invented here for it, because the answer would be a token: either a published floor for one run of text against another, or a third ink on the ramp that clears it in both palettes.
Until there is one, any other surface marking a run of text by ink alone has the same weakness in dark and has no line of its own to fall back on.

## Two cards that are now wrong

Named rather than corrected, because every write to the design project is firstmate's.

**`component-confirm-destructive.html`**, the sentence: "no bar, no back control, no status line, no countdown and no typed name".
The typed name half was already staged on 3 September 2026 and is superseded again rather than merely contradicted: the field has now left this screen entirely, and the card draws nothing at all for the step that carries it.
What the card is being asked to settle is the step as a surface, the shape inside it, whether the screen behind it keeps its own foot, where the block saying what the act costs stands on the step, how the phrase is marked and lined up in the label, and what the phone's own back gesture does to a step carrying a half-typed name.

**`component-naming.html`**, which `apps/app/src/screens/naming-screen.tsx` carried with it until 12 September 2026.
The card carries this premise and the screen carried it too: "on Android the window itself resizes, so the field scrolls into view and the pinned control sits directly over the keyboard".
It is false on the version this app ships.

React Native 0.86.2 turns edge-to-edge on unconditionally where the app targets SDK 35 or later and the device runs Android 16 or later: `WindowUtil.kt` sets its own feature flag on that pair of conditions and then calls `enableEdgeToEdge()` on the activity's window.
An edge-to-edge window is not resized for the keyboard, so `adjustResize` is inert on it however the manifest is written.
A modal is in the same position rather than a way out of it: `ReactModalHostView.kt` does set `SOFT_INPUT_ADJUST_RESIZE` on the dialog's own window, and then enables edge-to-edge on that window too, because both of its translucency getters read the same feature flag.

So the keyboard really does cover a pinned control, which is exactly what the captain met, and it is the platform rather than this screen.

**The naming screen had the defect and was deliberately not corrected here**, because it is a different surface and outside what was asked for.
It is a finding to act on rather than a note, so its own docblock stopped recording the false premise as the reason it draws no keyboard handling and recorded the standing defect instead.

**That fix landed on 12 September 2026 and the card's own sentence is what is left.**
The lift this step already spent was lifted out of `screens/removal-screen.tsx` into `apps/app/src/ui/keyboard-clear.tsx` rather than written a second time, and both shared frames are drawn in it: `PushedScreen`, which is the naming screen and the catalogue search on the screen that adds a plant, and `OnboardingFrame`, which is both onboarding screens that take a typed answer and setting up's own catalogue search.
Nothing was invented for it, no token moved, and no sentence a gardener reads changed.
So what is being asked of the system is unchanged and is the card's premise alone, which is still `component-naming.html`'s to correct.
