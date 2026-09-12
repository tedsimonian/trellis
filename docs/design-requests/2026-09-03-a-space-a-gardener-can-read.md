# A space a gardener can read

**A record of what was asked on 3 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 3 September 2026, from the captain's own playtest of the Garden tab that day.

The captain's words, in full, because every decision below is one of them:

> on the garden spaces tab It is very hard to read and very hard to navigate from the user experience Remove the SVG garden spaces.
> They just take up to much space and do not match our current design system They're clashing and they're very gimmicky looking instead.
> Just have a simplistic view of our garden spaces Also, we just have too much information shown at once on the garden spaces make it so it's easier for the user to navigate and Click on a plant again with more information If you need the user to set up things then just have simple CTA's that will say let's go to setup Instead of showing a huge list of things that they need to do it is messy hard to read and hard to follow

Three things follow, and they are one change rather than three: what the space stops saying has to be somewhere a gardener can still reach.

**The drawn scenes go.**
A space is a card with its name and the few facts that matter, and the plants in it are a plain list.
Nothing on this tab is drawn any more: the ground, the containers, the plant glyphs, the thumbnails on an index row and the mark for a plant that is chosen and not yet in are all gone.

**A plant opens for more.**
Tapping a row of that list opens the plant's own screen, which says what the plant is, what is asking for it today, and what the calendar is holding its sowing for.

**Setting up is one control.**
The list of what every plant in a bed needs to grow in is a screen rather than a block at the foot of the space, and the space carries one control reading `Let's go to setup` with one sentence under it saying setting up is not finished.

The system draws none of this, so everything below is either a string it does not publish or a shape it publishes differently.
`react-native-svg` stays in the app: `ui/app-mark.tsx`, `ui/icons.tsx`, `ui/onboarding.tsx` and `ui/window-bar.tsx` all draw through it, so the dependency is unchanged and the EAS fingerprint does not move.

## What the words say now

Every string here is written in `apps/app/src/garden/copy.ts` and marked as an extension where it is written.

| String                                                                | Where it is drawn                                  | What it says                                                                                                     |
| --------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `Let's go to setup`                                                   | The one control at the foot of an opened space     | The captain's own words of 3 September 2026                                                                      |
| `Setting this bed up is not finished.`                                | Under that control                                 | That setting up is unfinished, and never how much of it is                                                       |
| `What is growing here`                                                | The heading over a space's plant list              | What is under it, counting nothing                                                                               |
| `See how this plant is doing`                                         | What a screen reader says of a plant row           | The verb, then what is behind the row                                                                            |
| `Tasks`                                                               | The heading over the jobs open on one plant        | It read `Asking today` until 11 September 2026                                                                   |
| `Nothing is asking for this one today.`                               | A plant's own screen with nothing open on it       | That the plant is fine and there is nothing to go out for                                                        |
| The line `plantStandsIn` composes, as in `Back beds · the raised bed` | The line under a plant's own title                 | Where the plant stands, bed first and container second, and the container at every count since 11 September 2026 |
| `The bed is here before anything is in it.`                           | A space with nothing planted in it                 | One word moved, and the shape did not                                                                            |
| `What the plants are standing in`                                     | A row on a bed's own settings, under what is in it | The way to that same screen, at every count                                                                      |
| `Read the spacing and the fill, or mark off what you have`            | Under that row                                     | The two things the screen behind it is for                                                                       |

**The line under the control carries no count at all**, which is firstmate's decision of 4 September 2026.
It carried one until then and no noun could hold it.
The figure is of plantings, because `containerSpecs` writes one card per planting, so `plant` was false about what was being counted; and `group` is this repository's own word for the thing a tap acts on rather than a word a gardener uses about their own bed.
Neither is the answer, so the count is dropped rather than reworded.
The way out is the captain's own instruction of 3 September 2026, which asked for a simple call to action instead of a list of everything outstanding, and a sentence saying setting up is not finished is exactly that.
Losing the number costs a beginner nothing, because it was a preview of what the screen one press behind the control states in full, card by card and named.
It is also the second branch of AGENTS.md's own rule that a list's count is either guarded by a test or is not written as a number at all.
Should the product's voice ever need a figure here, the noun is `planting` and `plantings`, which is what the screen draws one card of and what the plan already counts.

**The control is absent where nothing is outstanding**, rather than drawn saying there is nothing to do.
That is the rule the You screen's rows already keep: a mark promising a destination is drawn only where the destination exists, and a control that leads to a screen with nothing on it is a control that does not behave.
A gardener who wants to read what their plants are standing in reaches the same screen through the bed's own settings.

**That way in is a row on the bed's own settings, under what is in it, and it is drawn at every count.**
The control above is about work that is still owed, so it goes the moment the last card is answered; this row is about the record, so it stays.
Without it one mistaken press on the last card would take away the way back to every curated spacing, fill, material and citation figure the screen states, and the ability to correct that press.
It takes the shape the containers row above it already takes, which is the row on that screen that opens a screen of its own, so this is not a second setup control and it does not contradict the rule above.

**`Nothing is in it yet` is unchanged and the sentence under it lost one word.**
`garden-planned-planting.html` writes `The bed is drawn before anything is in it`, which was a claim about the scene over it.
There is no scene, so the sentence reads `The bed is here before anything is in it` and nothing else about it moved.
The other three forms that card states were the switcher card's own line and went with the drawing: a card in a plain list carries the space's name and its facts, and a sentence counting the same plants again is the crowding the captain refused.

**Where a plant stands is the bed always and the thing in it only where the bed holds more than one.**
**Superseded on 11 September 2026 for the plant's own screen: the container is named there at every count**, because the captain played it and reported the opposite of the reading below, which is that they could not tell what the plant was in.
`containerStoodIn` is what that line reads now and `containerNameUnder` is left eliding for the two lists that really are drawn under a heading naming the bed; see `docs/design-requests/2026-09-11-a-plant-that-says-where-it-is.md`.
What follows is the record of the reading while it stood.
`containerNameUnder` in `garden/naming.ts` is that reading, and it counts container records rather than containers, so one record carrying three grow bags is one name.
The bed is named even though the gardener arrived from it, because a pushed screen has to stand on its own: a gardener who left the app on this screen and came back to it has nothing else to tell them which of four beds they are looking into.

## The shapes that are not the system's

**The space switcher is a row of pills, not a row of drawn cards.**
**Superseded on 11 September 2026: the app draws no switcher at all**, because the Garden tab opens on an overview of cards from two spaces up; see `docs/design-requests/2026-09-11-a-garden-overview-of-cards.md`.
What follows is the record of what the row was while it stood, and the row that is left under a garden of one space carries the add control alone.
`garden-plot.html` draws each space as a card opening with a thumbnail of the bed and a count under the name.
The thumbnail was the drawing, so what is left is one control per space in the pill this product already draws: `bg.sunken`, `radius.pill`, `border.meaningful`, at `touch.min` rather than at the label chip's own height, because every one of them is a control and there is no drawing beside it to keep in step with.
The mark for the space being looked at is the control's own boundary, full-contrast ink where the card used to carry a bar, and the words go with it.
A card of a derived width held the row to exactly four cards, and a control sized to its own words does not, so a garden of long names scrolls the row rather than growing it taller.

**The control that adds a space lost its dashed box.**
The system draws it as a dashed box with the plus inside it and the words underneath, and that box was the drawing this row no longer holds.
The dash is spent on a resting bed one control over, per `garden-paused-space.html`, so what tells this one apart is the glyph rather than a second meaning for one mark.

**A space is named from the space and a container from the container.**
`component-naming.html` puts a row for the bed and a row for every container in it in one block at the foot of the opened space.
A bed of fifteen containers put fifteen naming rows on one screen, which is most of what the playtest meant by too much shown at once, so the space draws the bed's row alone and a container is named from its own settings screen.
Every container is still reached, through the door `garden-containers.html` already draws, and the naming screen itself is unchanged.

**A plant's count is a pushed screen rather than a sheet.**
**Superseded on 11 September 2026: the plant's own screen draws no counted field at all**, because the captain asked for "a button to 'add more' instead of a plus and minus", so the count is a stated row there and the field is on the form that control opens, one screen further down; see `docs/design-requests/2026-09-11-a-plant-that-says-where-it-is.md`.
The argument below is why the count stopped being a sheet, and it is what that form inherits.
The counted field was reached from a chip and opened in a sheet, because a count is "a detail that should not lose its place" and the gardener was looking at the bed while they changed it.
A plant's own screen answers more than a bed can carry over the top of itself, so it takes the bar, the title and the way back that a scrim cannot give it, and the sheet is gone.
`How many of them?` is onboarding's own label over the field, reused rather than written again.

**A plant row is the index row, one level down.**
`GardenRow` draws both: the name, the one line under it, and the one word saying whether it wants anything.
So a plant list and a space list are the same shape at two grains, which is one thing for a gardener to learn rather than two.
The row carries no chevron, because `garden-scale.html` draws none on the index row it is the same component as.

## What a wider index row now says

The thumbnail at the head of an index row was 56dp, and that width is width the line under the name now gets.
`rows.ts` spends it on naming more of a bed's crops before it counts the rest, which is the ladder the captain settled on 21 August 2026 rather than a new rule.

The captain's own example that day was `Back beds`, a bed of four containers holding lettuce, radish and a cherry tomato, which read `4 containers · lettuce, radish, ch…` before that ladder and `4 containers · lettuce and 2 more` after it.
On the reference phone it now reads `4 containers · lettuce, radish, cherry tomato`.
The example the captain settled it on falls at the narrowest window this app supports, which is 360dp.
Both figures are measured in `apps/app/src/garden/rows.test.ts` against the real face rather than counted.

## Design system catch-up

Every card below now draws something the app does not.
This list is the running record of that, and none of it is a defect in either half: the captain's judgement of 3 September 2026 is that the drawn garden goes, and the cards were drawn before it.

| Card                           | What it still draws                                                                                                                                                 | What the app draws                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `garden-plot.html`             | The whole garden scene: the ground, the sun, the containers in their own materials, the plants standing in them, the asking ring, the captions under each container | A card with the space's name and its facts, and a plain list of the plants in it                                         |
| `garden-plot.html`             | The switcher card, with a thumbnail of the bed and a count under the name                                                                                           | Nothing. The overview's own card per space is what a gardener switches with from 11 September 2026                       |
| `garden-plot.html`             | The add card as a dashed box with the plus inside it and the words underneath                                                                                       | A pill with a plus glyph before the words under a garden of one space, and a dashed card among the cards on the overview |
| `garden-plot.html`             | The chips under the picture, one per planting, saying how far along each plant is                                                                                   | One row per plant in the list, which opens the plant                                                                     |
| `garden-scale.html`            | The container ladder: 1 to 6 at full size, 7 to 12 scaled, 13 upward a shortlist of what is asking                                                                  | Nothing. There is no drawing left for a rung to be an answer about                                                       |
| `garden-scale.html`            | A thumbnail at the head of every index row                                                                                                                          | Words alone, and the 56dp that drawing took is spent on naming more crops                                                |
| `garden-scale.html`            | `14 containers · 3 asking` on a big space's index row and on its own app bar                                                                                        | `14 containers` and the crops, with what the space wants as the word on the right                                        |
| `garden-planned-planting.html` | The planting site mark, which is the dashed outline for a plant that is chosen and not yet in                                                                       | The plant's own row, whose line says it is to plant                                                                      |
| `garden-planned-planting.html` | Three of the four forms of what a space holds, which were the switcher card's line                                                                                  | Nothing. The card in the list already carries the name and the facts                                                     |
| `component-naming.html`        | A naming row for the bed and one for every container, in one block on the space                                                                                     | The bed's row alone, with a container named from its own settings                                                        |
| `garden-containers.html`       | The list of what each plant needs to grow in, as a block at the foot of the space                                                                                   | The same list, on the screen `Let's go to setup` opens                                                                   |
| `component-naming.html`        | `It went while this screen was opening, so there is nothing here to name.` as the line for a thing the bed no longer holds                                          | The same line over a plant that went, on a screen that opens one rather than names it                                    |

The screen comparison will report every garden pair as drifting, and that is correct rather than a regression: every frozen picture of this tab draws the scene, so the whole of each pair is a difference rather than one block of it.
`tools/visual-harness/src/known-wrong.ts` carries one entry saying so, and `tools/visual-harness/README.md` records that it is a deliberate exception to the register's own rule about when an entry leaves.
