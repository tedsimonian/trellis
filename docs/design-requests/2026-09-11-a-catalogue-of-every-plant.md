# A catalogue of every plant there is

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the same day.
It records what the app now draws where `scenario-plant-list.html` draws something else, so the departure is on the record rather than silent.
It is not an argument for reversing any of it: the captain's instruction overrules the card and the app follows the captain.

## What moved

The screen the escape route reaches was a list of three groups with a written sentence under each crop's name.
It is a catalogue of every plant the curated set holds, searchable, filterable, drawn as a grid on a wide screen and a list on a narrow one, and every card is ticked and crossed against this garden instead of being described in prose.

The captain, in their own words:

> Clean up this view, the UI and UX is aweful and cramped.
> Make the item cards shorter and make it a grid format so we can see more at one time, but on smaller screens make it a list.

> Have a dynamic list / grid view option, and have it filterable and searchable.
> We should have different statuses and groupings for the plants based on if they will struggle to grow, if it is impossible to grow, what has a chance at succeeding, etc.
> We want to list every plant there is, and allow the user to make the decision.

> THe descriptions on each cards are incorrect most of the time and do not make sense.
> Instead of it being dynamic, have a list of conditions and show a checkmark, and a x mark based on which conditions your garden and environment meet with the plant.
> So at a glance the user knows what is missing and what works.
> Think of how we do pricing plants and we show what the plan comes with and what it doesn't.

## The condition matrix is the subject, and the layout falls out of it

Eight conditions, the same eight on every card, in one order: season, this space, starting, container, depth, fill, sun, sowing time.
`apps/app/src/onboarding/conditions.ts` is the whole of it, and it is one comparison rather than a ladder: the status, the grouping, the colour down the card's edge and the ticks and crosses on it are four readings of one report.

The set is closed and every table over it is total, so a ninth condition cannot be added without somebody saying how it is checked, and a crop cannot invent one.

## Four conditions the captain named are not in the set, and each is a curation question

The captain's own list was "climate, moisture, sun, shade, wind, and many other conditions".
Four of those cannot be answered honestly today, and the system is being told rather than the app inventing a row for them.

**Wind.** No curated crop record publishes a wind tolerance, and no garden answer states an exposure a tolerance could be compared against.

**Moisture.** A record publishes what a crop wants watered per week, which is an instruction the engine already gives; it publishes no moisture level a garden could be compared against.

**Shade.** `shade_level` is what stands around a bed rather than a figure a crop states, and `sun_requirement` is already the band `sun_hours_min` is the floor of, so a shade row would be the sun row read a second time and could disagree with it.

**Climate as a row of its own.** The climate cell is already inside three of the eight rows, which are the season length, the sowing window and what a space can hold, so a climate row would restate them and could contradict them.

Each of those becomes a real row on the day a curated field and a garden answer exist to compare.
Until then the honest answer is that the card does not claim to have asked.

## The cross is a new glyph, drawn as the tick's pair

`foundations-iconography.html` publishes the tick and no cross beside it.
A row drawn with nothing in it says the product forgot rather than that the garden fails, so a real third glyph was needed: `CrossIcon` in `apps/app/src/ui/icons.tsx`, two strokes at `M5.5 5.5l13 13M18.5 5.5l-13 13`, at `icon.strokeHeavy` with the round cap and join the tick already carries.

It is deliberately not the `close` path the stepper retired on 21 August 2026.
That one means "shut this" and would read as a control on a row that is a statement.

The system is asked to publish the pair, or to draw its own cross and say so.

## A third card rule, which is `due`

`Card` in `apps/app/src/ui/onboarding.tsx` drew two rules, growth and late, which are the two ends of the plant list's own division.
There are three statuses now, so two rules can only draw the ends of it and would leave the middle one, which is the crop a gardener really can grow here and will have to work at, reading as either a crop that fits or one that cannot.

So `due` is the third, in the `status.due` hue, which is what the system already says about a thing that wants attention rather than a thing that has run out.
The captain asked for the colour coding by name: "Each card can be color coded based on there status or grouping."

## The marks wrap rather than standing in a column

The captain's comparison was a pricing table, which aligns its rows and its marks in one column.
A card of eight aligned rows is eight rows tall, and the same playtest asked for shorter cards and for a grid, so the marks wrap: shape, then word, then the next mark beside it.

That is the one departure from the form the comparison named, and it is what makes the card short enough to stand beside another one.
The grid's own arithmetic is derived from it rather than banded: a column has to hold two marks on one row or it is not a column, which is `CARD_MIN_WIDTH` in `apps/app/src/onboarding/catalogue.ts`, and every term of it is a token or a width measured against the real face.
So the width at which this view stops being a grid is a consequence of what a card has to hold rather than a breakpoint somebody chose.

The system is asked whether an eight-mark wrap is the shape it wants, or whether it wants a column with a card narrow enough to scroll.

## The grouping is the filter row, and there are no headings

`scenario-plant-list.html` draws three headed groups.
The captain asked for the grouping and for the whole catalogue in the same breath, and a heading per status over a list of every plant there is puts most of the screen under one heading a gardener has to scroll past.

So the status is on the card, the filter row is how a gardener narrows to one status, and the counts on the filters say how many each would leave.
`All` opens the row because that is where the view opens.

## The search field draws its own label, and the chrome stands 29dp taller for it

The field passed `labelled={false}` until 12 September 2026, on the premise that it carried its own name.
That premise is false on this screen.
A `TextField` that is not labelled draws nothing above itself and states no placeholder inside itself, so `Search plants` reached the field as an accessibility label alone.
Read off the running app, the input's placeholder was the empty string while its accessible name was `Search plants`, and every picture at every width in both palettes showed an empty rounded box standing over the filter row.
A sighted gardener had no cue the box was a search, on the one view the captain asked to have made searchable.

So the field draws the label `component-inputs.html` already publishes, rather than the app inventing a placeholder state the system does not draw.
The two other fields in this app that draw no label are safe for a reason this one cannot borrow: each stands directly under a heading asking that same question in those same words, and the heading over this one is `Every plant`, which asks nothing.

The height is the real consequence and it is recorded rather than hidden.
The label is `titleSmall`, which is 21dp of line height, and it stands `tokens.space.xs` of 8dp clear of the field beneath it.
So the chrome stands 29dp taller at every width in both palettes, and the catalogue begins that much further down the screen.

The system is asked whether a search field on a view with no question in its heading should carry the published label, or whether it wants a named form of its own that costs the view less height.

## Two refusals a press cannot go through

Every card carries the control, at every status, which is the captain's own ruling: "If they decide to plant something that is clearly impossible to grow, we provide the necessary information, but it is ultimately there decision to go forward with it."

Nine of the eleven struggles are the app's opinion about a garden it has never seen, and the gardener standing in front of the bed is entitled to a different one.
Two are not opinions at all, and both are statements about the product rather than about the garden.

`never_reaches_the_ground` is raised where a crop has to be started under cover and no curated route from the tray into the ground exists.
`no_sowing_to_stand_behind` is raised where the crop's own sowing figures are curated low confidence, which blocks every task built from them.

Neither leaves the gardener anything to disagree with, and honouring either press builds a plan that cannot exist: before 21 August 2026 a sweet pepper grown anyway in an open bed drew two cards telling the gardener to buy seed and mix, and then said nothing at all for the remaining two hundred days.
Where that happens the card says so in the refusing condition's own words under `I cannot plan this one`, and drops the control, because a refusal offers no retry.

**The struggle handed to the press is the refusing one and never the first crossed row.**
A card is coloured by its status, so the struggle the press reads has to be the one the status was decided on.
Measured on 10 May 2027: a nasturtium in a 4 cm windowsill tray at two hours of sun crosses container, depth, sun and sowing time, its first crossed row is an overrulable `wrong_container`, and the row its `cannot_grow_here` was decided on is `no_sowing_to_stand_behind`.
Handing the first one over would let a gardener through on a card drawn `Cannot grow here`, into a planting no rule could ever release a job for.

## Every string this added

The system draws no catalogue at all, so each of these is an extension, marked as one where it is written in `apps/app/src/onboarding/copy.ts`.

| String                                                                                 | Where it is drawn                                                                                                                                                   |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Every plant`                                                                          | The heading over the catalogue. It replaces `Everything that grows here`, which the captain asked to have made simpler and which was the narrower claim of the two. |
| `Search plants`                                                                        | What the field is for. Drawn as the field's own label above it, and its accessible name.                                                                            |
| `Grid`, `List`                                                                         | The two arrangement controls.                                                                                                                                       |
| `All`, `Fits here`, `Will struggle`, `Cannot grow here`                                | The filter row, each with its own count.                                                                                                                            |
| `Fits here`, `Will struggle`, `Cannot grow here`                                       | What a card says under the crop's name. The same three words the filters carry, so a gardener reads one vocabulary rather than two.                                 |
| `Season`, `This space`, `Starting`, `Container`, `Depth`, `Fill`, `Sun`, `Sowing time` | The eight condition rows. One or two words each, because they stand beside a mark on a card that has to fit two or three across.                                    |
| `Season: yes`, `Season: no`, `Season: not said`, and the same for each row             | What a screen reader says, because eight rows announced by name alone tell a gardener nothing.                                                                      |
| `No plant here is called {search}. Clear the search to see them all again.`            | What the catalogue says when the search matched nothing. It names what was typed, so a gardener who mistyped a plant reads their own spelling back.                 |

## What went

The description under the old heading, and the list of what currently grows in the bed.

The captain: "The description can removed, and also the list of what currently grows here can be removed as well since it is redundant to have that information when the previous screen had it."

## What the system is asked to settle

1. The cross glyph, as the tick's published pair.
2. The third card rule, `due`, or whichever hue the system wants for the middle status.
3. Whether eight condition marks wrap or stand in a column, given the card has to fit two or three across a wide screen.
4. Whether the grouping is a filter row or headings, on a list of every plant there is.
5. The strings above, in the system's own voice.
6. The four conditions the captain named that no curated field can answer, which is a curation question before it is a drawing one.
7. Whether a search field standing under a heading that asks nothing carries the published label, given the 29dp of height it costs this view.

## Cards that are now stale

`scenario-plant-list.html` draws the three-group list, the written reason under each crop's name, and `Grow it anyway` on the struggling group alone.
Every one of those is what this screen stopped being.

## Baselines this invalidates

`onboarding-plants`, in both palettes, which is the surface this whole change is drawn on.
The drawn search label and the 29dp of chrome height it costs are part of what makes it stale, on top of the catalogue itself: the frozen pictures show an unlabelled box and everything under it 29dp higher than the app now draws it.
It is named rather than refrozen, because `pnpm shots baseline` refreezes every surface or none and this branch is one of a wave; see "A wave of branches refreezes once" in `AGENTS.md`.
