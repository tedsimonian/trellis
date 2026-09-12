# A shortlist row that reads, and a row that says how much room there is

**A record of what was asked on 12 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 12 September 2026, out of the captain's playtest of 11 September 2026.
It records what the app now draws where `scenario-plant-list.html`, `scenario-onboarding.html` and `scenario-add-planting.html` draw something else, so every departure is on the record rather than silent.
It is not an argument for reversing any of it: the captain's instruction overrules the card and the app follows the captain.

## What the captain said

> When we select a plant to grow, the following ui is hard to understand and the UX is confusing.
> Remove the 'Already ticked', instead on the list item, show a remove icon, we will assume anything on that list is what they want to plant.

> Also the list item is hard to understand since we don't know at a glance what the progress bar is for, make that more clear and easy to understand for absolute beginners.

> Do not make the whole list item clickable to remove as that is bad ux and the user might accidently remove something they didn't want.

> Remove the description, and show the list of conditions instead

> The 'plant the one i ticked' button should be renamed to 'Add plants' or 'Add plant' based on how many are selected

> The list of plant items added should be easy to navigate, filter and see.
> This means that if we go to add more plants, the plants we already added should be disabled or highlighted in some way to show we already added it.
> Or we can just grey it out and show a watermark saying already added.

> The same with when we add a plant to a container, we need a way for them to add it to a container, and know how many they can plant based on the container restrictions and the plant guide.

## One list, and a control per row

`scenario-plant-list.html` draws the shortlist as a list of offered rows with a second headed group, `Already ticked`, holding the crops carried in from the screen in front of it.
There is one list now, and `shortlistRows` in `apps/app/src/onboarding/chosen.ts` is it: a crop the gardener took on the catalogue stands among the offered rows rather than under a heading of its own.

What the heading said in words, each row now says by carrying the control that takes it off.
`ALREADY_TICKED` is deleted rather than reworded.

**The question for the system is whether a list a gardener composes ever carries a heading for the part they composed**, or whether a row that can be taken off is the whole of that statement.

## The control is an icon, and that is the one departure this makes on its own authority

The card draws a 24dp tick box at the head of a row, which is a mark of state rather than a control with an act on it.
The row now carries a 24dp bordered control in that same place, holding a 20dp plus where the crop is not on the list and a 20dp minus where it is.
It is `icon.size.md` for the box and `icon.size.sm` for the glyph, `radius.xs`, `border.hairline` in `action.outline`, stepping to `bg.sunken` while pressed, with the difference up to `touch.min` spent as `hitSlop` on every side.

Nothing was minted for it: `PlusIcon` and `MinusIcon` are the icon set's own, and every token above is one the system already publishes.

The departure is that the system publishes no icon-only control at this size with no label beside it.
The accessible name carries the words instead, and it names the crop rather than the act alone: `Add radish` and `Remove radish`, written by `addPlantLabel` and `removePlantLabel` in `apps/app/src/onboarding/copy.ts`.
A list of rows all labelled `Add` reads aloud as one control repeated, and a gardener hearing it cannot tell which row they are on.

**The question for the system is what an icon-only control on a row is drawn as**, and whether the plus and minus pair is the right vocabulary for adding and removing a plant.

## The row is not pressable at all

The card makes the whole row the tick target.
The row is a plain `View` now, on the captain's own reasoning, and the one press on it is the control above.

Opening the plant from the row was considered and refused: the catalogue one control away is where a crop is read about, and a second way in would be a second answer to where that happens.

## The season bar says what it measures

The bar stays and is labelled, rather than being replaced by the figure it stood in for.
That is the choice the captain left open, and `apps/app/src/onboarding/span.ts` is why the bar is what stays: the row's whole argument is that every bar fits inside your season, and a count of days cannot make that argument, because it leaves the gardener to do the arithmetic against two frost dates they read one screen ago.

Two new strings, both extensions:

| String         | Where it is drawn                                              |
| -------------- | -------------------------------------------------------------- |
| `Time to grow` | The leading end of a legend row under the bar, naming the fill |
| `Your season`  | The trailing end of the same row, naming the track             |

Both take `legend`, both take `status.growth.ink`, and the row is the window bar's own two-ended row read across: the bar already borrows `layout.windowBarTrack`, so it borrows the row under it along with it.
Two labels rather than one, because the bar states two things at once and a single label over the fill would leave the track unexplained, which is the half a beginner has no way to guess.

**The question for the system is whether the window bar's legend row is publishable for a season bar**, and what the two ends are called.

## The description goes and the conditions take its place

The card draws a written sentence under each crop's name.
The row draws the same condition marks the catalogue draws, from the same report: `ShortlistRow.report` carries the answer the narrowing already made, so the two surfaces cannot come to hold two opinions about one crop.

**The named loss is the two sowing dates.**
The row used to say "I will not sow it until 14 August, and I will take no sowing after 4 September" as part of that sentence, and no row a crop can be chosen from says it now.
The sowing-time condition on the same row still states whether the timing is met, so the fact survives and the two days do not.
Putting the days back is a row on the condition list rather than a sentence returning, and that is the system's to settle.
The sentence still reaches a gardener on one surface, word for word: the plant's own screen says it for a plant whose sowing is still ahead, off the engine's own held reason.
So the two days are readable after a crop has been added and not while one is being chosen, and it is that second half the system is being asked about.

## The foot takes its name from the count

| Before                          | Now                            |
| ------------------------------- | ------------------------------ |
| `Plant the two I ticked`        | `Add plants`                   |
| `Plant the one I ticked`        | `Add plant`                    |
| `Tick at least one to carry on` | `Add at least one to carry on` |
| `Tick one this bed can hold`    | `Add one this bed can hold`    |
| `Tick the ones you want.`       | `Add the ones you want.`       |

The count itself is no longer written out: what the press will really plant is the list above the control, which the gardener is looking at, so a figure here was a second statement of something already on the screen.

## A crop already added reads as already added

On the catalogue, a card whose crop the gardener has taken is greyed out and says `Already added` where its control stood.
It keeps its place in the list rather than being filtered out of it, which is the captain's own instruction.

The grey is `bg.sunken` at `elevation('flat')`, which is the role the system already uses for a spent surface and the ground a boundary control steps to when it is pressed; the shadow comes off with it, because a card cannot be sunken and raised at once.
The word is `Added` rather than `Ticked`, because nothing in this step is ticked any more.

**The question for the system is whether a spent card is the sunken ground**, and whether the statement belongs where the control was.

## How much room the container has for the crop

The captain's last ask is the one thing on this list the design system draws nothing for at all.
A row on the flow that adds a plant to a container now states, under the crop's name, how many of that crop the container has room for.

Four new strings, all extensions, written by `roomOnTheRowLine` in `apps/app/src/garden/copy.ts`:

| String                                                                   | When it is said                                                    |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `Room for 54 plants here, at its own spacing.`                           | A bed, whose measured ground the crop's own planting guide divides |
| `Room for 3 plants here, one in each.`                                   | A pot or a grow bag, which states no ground to divide              |
| `No room left here at its own spacing. You can plant here anyway.`       | The same bed with nothing left                                     |
| `No room left here, they are already shared. You can plant here anyway.` | The same pots with nothing left                                    |

It takes `labelSmall` in `text.secondary`, under the name and over the season bar, because that step's own published `usage` names "a note on a crop row".

**The two surfaces say it in one voice, and the side that landed first is the side that moved.**
`ROOM_BY_BASIS` and `NO_ROOM_BY_BASIS` in `apps/app/src/garden/copy.ts` are that vocabulary: one wording per basis over a total `Record`, read by this row and by the `Add more` form on a plant alike, so a third basis is a compile failure rather than a sentence one of the two surfaces forgot to write.
`roomHereLine` and its neighbours landed on `main` in #380 stating no basis at all, and that form had `capacity.basis` in hand and dropped it, so the form is where the vocabulary is now read from and `roomNote` in `apps/app/src/garden/add-more.ts` carries the basis through.
The reason is the paragraph below rather than which side landed first: a bare number says how many and never why, and naming the fact a figure was counted from is the captain's own ask of 11 September 2026.

**The form keeps the half only a form can say**, which is `That would make N.`
A form asks about a figure the gardener typed, so it can close on what that figure would make; this row carries no typed number at all, because `plantCountFor` derives what the press really plants.

**One promise sentence covers both acts**, which is `PLANT_HERE_ANYWAY`.
It read `You can add more anyway` until 12 September 2026, when this row began stating a room figure of its own and that wording stopped being true of a row planting a crop for the first time.

**A row a container will not hold carries no figure at all**, which is `capacityFor`'s own rule about its count read on this surface.
`roomForPicks` in `apps/app/src/garden/add-planting.ts` asks `holdsTheCrop` and states nothing where it is false, because the arithmetic answers for a container of any area and stating it would say how many of something fit somewhere the product has just said the crop will not grow.
The row is where this parts from the form: the condition marks already on this row name the unmet gate and name it about the crop, and the form draws no marks, so the form keeps two gate sentences of its own instead.
A row the space can place no container for carries none either, and `unplacedIn` is what says so at the foot of the screen.

**The figure names the fact it was counted from, and that is the departure worth reading.**
The captain asked for a figure resting on "the container restrictions and the plant guide", which reads as two figures with the smaller binding.
There are not two figures.
`capacityFor` in `packages/task-engine/src/capacity.ts` divides one thing by another: a bed's measured ground by the square one plant stands in, or, where the container states no ground, the container's own count.
So what the row carries is one figure and the name of which of those two it came from, and `CAPACITY_BASES` is the closed vocabulary of the two.
Reading `suitability.container_volume_min_l` as a second occupancy figure is refused, because it is the smallest container a crop grows in rather than how much of a bed one plant takes, and treating it as one would put a hundred lettuces in a raised bed.

**It is a statement and never a refusal.**
The row that carries it also carries the control that adds the crop, because the app may say a bed is tight and must still let the gardener plant in it.
A full bed says it is full and the press goes through all the same.

**The question for the system is how a container's room is stated on a row**, whether a full container states it at all, and what a figure the product derived rather than measured is allowed to claim.

## Where this leaves the cards

| Card                         | What it now draws that the app does not                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| `scenario-plant-list.html`   | The `Already ticked` group, the tick box, the pressable row, and the written description under each name |
| `scenario-onboarding.html`   | The same shortlist row, and the foot reading `Plant the two I ticked`                                    |
| `scenario-add-planting.html` | A row with no statement of the container's room on it                                                    |

## Baselines this makes stale

`onboarding-shortlist` in both palettes, which is the row this whole document is about.
`onboarding-plants` in both palettes, for the greyed card and the words in place of its control.
No refreeze is taken here: the wave refreezes once on `main`, and `AGENTS.md` carries the standing list.
