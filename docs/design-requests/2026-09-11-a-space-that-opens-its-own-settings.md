# A space that opens its own settings

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the opened garden space on the same day.
It records every departure that redraw makes from a published card, so that each is on the record rather than silent.
It is not an argument for reversing any of them: the captain's instruction overrules the card and the app follows the captain.

## What moved

The captain asked for eight things about one screen, in seven sentences of their own.

"have the title editable by having an edit icon next to the header as well."

"'What is growing here' Have the plant names listed with a badge next to it showing the number of plants."

"Remove the 'This space', and put all of those options into a settings view, and show a gear icon in the top right corner that opens the settings for that garden space."

"The 'What this bed is for' option should be removed, it is just an initial question asked to help set up the space in the beginning, but does not need to affect the garden after creation as the user can pick any plant they want to grow potentially"

"The 'What I plan this bed against' is hard to read. Keep setting headers simple and concise for example 'Environment'. Do this for all settings headers going forward, even outside of the garden space."

"Under the 'what is growing here' it is bare, and needs to have its ui adjusted to make it more pleasing and useful to the user. Make them cards instead with basic information on the plant. And show that the card is clickable, because currently it is hard to tell that if it is a CTA or just text on the screen with the current UI and UX"

"Move the 'add a plant' button to the bottom, and remove '+ add a space' button since we are now showing that add a space button on the garden overview section."

They are one redraw rather than eight patches, because the block at the foot of the space is what six of them are about: taking it off the screen is what leaves the bar carrying two controls, the list carrying the whole body, and the add-a-plant control at the bottom.

## The gear and the pencil

Neither glyph is published by the design system.
Every vendored card was swept on 11 September 2026 and neither was found, so both are extensions and both are drawn here for the first time.
The gear is eight teeth struck on a 45 degree period around a hub, generated from a tip radius, a root radius and the two angles rather than drawn by hand.
The pencil is a barrel lying along the 45 degree diagonal with a tip off its near end and a ferrule across its far one, which is what stops the shape reading as an arrow.
Both are stroked outlines on the 24 unit box at `icon.stroke`, which is the weight every glyph in this product already keeps.

**Asked of the system:** both glyphs, at the weight and on the box the iconography card states.

## Both of them stand without a word, which is the rule they bend

`foundations-iconography.html` allows a glyph to replace a word for back, close and camera and for nothing else.
The gear and the pencil are each a bare glyph in the bar over a space, so each is a departure from that rule, and it is the departure the captain asked for by name: a bar that spelled either of them out would put two words over the name the bar exists to state.
Each carries an accessibility label instead, so a screen reader hears the word the sighted gardener is spared.

Nothing else about either control is new.
Both are `.btn-icon` whole, which is a 48 target carrying a 24 glyph pulled 12 on every side so the ink rather than the box sits on the gutter, pressed by one step along the paper ramp.

**Asked of the system:** whether the list of glyphs that may stand without a word is a closed three, or a rule about where a glyph stands, and if it is a list then whether these two join it.

## The gear is at the end of the bar and the pencil is beside the title

That is where each was asked for and it is also what each means: the gear is about the whole surface and the pencil is about the one word it stands next to.
So the pencil is on the title line rather than at the end of the bar, `space.xs` from the last letter of the name, which is the step the system already puts between a word and the mark that qualifies it.
The name is what gives way when the line runs out, because a bed's name is the gardener's own words and the way to change it has to stay reachable however long they made it.

**Asked of the system:** whether a control that acts on the title belongs on the title line, and what the step between the two is.

## The title is the one door to the name, and there is no row behind the gear for it

The name was the first row of the block at the foot of the space until this day.
That block is behind the gear now, and the name is deliberately not one of the rows on it: the pencil is the one way in.

That is this codebase's own rule that a second way in to one answer is the third, which `garden-containers.html` already makes about adding a plant and `ui/asked-screen.tsx` already makes about a closed question.
It is recorded here because a reader of the settings screen will notice that one answer a gardener wrote is missing from it.

## The plant list is cards

`garden-plot.html` draws what is growing in a bed as chips, and the app drew it as ruled rows from 3 September 2026, when the captain refused the drawn garden.
It is a card per plant from 11 September 2026, because the captain read the ruled rows and could not tell a control from a sentence.

Nothing about the card is invented.
It is `.card` exactly as `ds-shared.css` publishes it, which is `bg.raised` inside a hairline at `radius.md` with `12px 16px 16px` of padding, and it carries the same three facts the row carried: the plant and how far it has got, where it stands, and the one word on the right saying whether it wants the gardener today.
The mark that says the card is a way through is the chevron `PickRow` already draws, at `icon.size.sm` in `text.muted`, which is the one mark this product spends on a press that leads somewhere.
A card with nothing wired behind it carries no chevron and is the same card stating the same three facts, which is the rule that a mark promising a destination is drawn only where the destination exists.

The system publishes no pressed state for `.card`, because every specimen of it in the bundle is read rather than pressed.
The card steps to `bg.sunken` under a finger, which is the step `component-sign-out.html` already publishes for a boundary control being pressed, and which is the same answer the space card on the overview reached on the same day.

**Asked of the system:** whether a card that is a control is a variant of `.card` or a component of its own, and what its pressed and focused states are.
It is the same question the space card on the overview asks, and one answer settles both.

## The badge beside the name, which is the real departure

`garden-scale.html` states "No per-space badges".
`garden-plot.html` states "One ring and never a badge, one hue and never a count".

Both of those are rules about a bed rather than about a plant, and what each refuses is a number standing for how much a place wants doing.
The card makes that claim in words on its right, exactly as the row it replaces did, and no number anywhere on this screen says it.

The figure in the badge is a count of plants.
It is not a new fact: it is the figure the plant's own name carried until this day, moved off the words and onto the shape the system publishes for a stated fact, which is `.chip`.
It is `bg.sunken` under `text.secondary` at `radius.pill`, `space.sm` at each end and `layout.labelChipHeight` tall, with the figure on the counted step that card's own comment names for it.

It is drawn only where the name really was stating a figure, which is one of the seven states a plant can be in.
A plant that has only been chosen reads `Radish to plant` and carries no badge, because a count is a claim about a bed nobody has touched yet; a sowing reads `Radish sown` and carries none, because a count of seed is a claim about germination nobody can make; and the four endings say what happened rather than how many it happened to.

**Asked of the system:** whether a count of plants beside a plant's name is inside the two rules above or outside them, and if it is outside, whether `.chip` is the right shape for it.

## The badge and the card exchange surfaces under a press

A card being pressed is drawn on `bg.sunken`, which is the badge's own fill, so the pill would dissolve into the card at the moment the gardener is acting on it.
The two roles swap instead, so the badge is `bg.raised` on a pressed card.
That separates by exactly the same amount in both palettes, because it is the same pair of tones either way.
The ringed season control is the nearest thing the product already does, where the glyph moves with the ring under a press rather than being left to stand against a boundary that moved without it, and what is new here is a surface swapping with the mark on it rather than both moving one way along the ramp.

**Asked of the system:** what a chip inside a pressed surface does.

## The figure is digits, where this product spells a count

Every other count in this product is spelled, through `countWord`.
The badge draws digits, and the words a screen reader hears are the digits and the noun that agrees with them.

It is the one place on this tab that parts from the spelling rule, and the reason is that the two would otherwise disagree in front of one gardener: a badge reading 40 that a screen reader calls forty plants is one fact stated two ways.

**Asked of the system:** whether a figure inside a chip is spelled or written in digits.

## Where each plant stands is the line under its name

The bed's containers were a block of their own at the foot of the space, under the heading the captain asked to remove, and the count of them stood at the right of that heading.
Both are gone from this screen.

What a bed holds is behind the gear, on the row that already drew it, and each card names the container its own plant stands in, so the fact a gardener reading a bed of four containers actually needs is on the card the plant is on.
It is the card's own second line rather than a third thing on the first, because `.card p` is exactly that line: 15 over 22 in secondary ink.
It is drawn only where the bed holds more than one record, because a bed of one is the container and naming both would say the same thing twice.

## The purpose question is out of the product

`What is this bed for` was step 5 of setting up until the captain's playtest of 5 September 2026, and the bed's own settings carried it until this one.
No screen of the app asks it now.

The column stays where it is, no migration goes with the cut, and the setter behind it is untouched.
Nothing in the task engine ever read it, so no plan moves and no card, window or job changes.

What it costs is stated rather than hidden.
A bed answered `flowers` is no longer narrowed towards flowers when a plant is added to it, because nothing fills the column any more and `shortlistForSpace` reads an unanswered bed as the answer that excludes no category and orders the easiest crop first.
That is the same list setting up itself has offered since 5 September 2026, and the step in front of the shortlist is what answers the loss: a gardener who wants food chooses it themselves off the whole catalogue rather than being narrowed towards it.

`onboarding-5` is the card specimen that draws this question, and it is the one card in the bundle with no screen of the app to lay over it any more.
It is recorded as unreferenced in the visual harness with that reason on it rather than being dropped from the report.

**Asked of the system:** whether the purpose question comes off `garden-space-settings.html` and `scenario-onboarding.html`, or whether the cards keep it and the app is the one that has stopped asking.

## Every settings heading is one word

The captain read `What I plan this bed against` and asked for "Environment", then asked for the rule to hold everywhere: "Do this for all settings headers going forward, even outside of the garden space."

`garden-space-settings.html` heads its first group _What I plan this bed against_.
The app headed that group `Conditions` from 6 September 2026 and heads it `Environment` from this day, which is the captain's own word.
The list of what a bed holds was titled `What is in this bed` and is titled `Containers`, which is the name of the row that opens it, so renaming the row renames the screen.

Every other heading these surfaces draw was already one word and none of them moved: `Contents`, `Greenhouse`, `Container` and `Size` under a bed and a container, and `Garden`, `Notifications`, `Display` and `Account` on the You tab.
The screens each of them opens are titled the same way, and the two this redraw adds to that list are `Settings` and `Containers`.
Two headings in the whole product are more than one word and each earns it.
`Resting and removing` names two acts rather than one subject, and the two really are one group.
`Notifications, none delivered` is what a group of notification rows is headed on a phone that will let nothing through, because the alternative is a group of rows that reads as untrue.
Each is exempt by name rather than by the rule being loosened.

**The rule is kept rather than remembered.**
The city view's change of the same week added a check that holds every screen title this product writes for itself to the rules a row name is held to, and the same file now holds every settings heading to them as well.
The list is not left to be remembered: the real settings surfaces are built, both shapes of a bed's own and a container's, and every heading they draw is read back and refused unless the list already holds it, so a group added tomorrow fails on the day it lands rather than on the day somebody notices.

**Asked of the system:** whether the cards' own headings move with the app's, and what the rule is for a heading that names two acts.

## The screen behind the gear

The gear opens the bed's own settings, and the route is named `Settings`.
The bar over the live screen carries the bed's own name, because a bed's name is the one thing on that road the gardener typed, and `Settings` is what that bar reads only where the bed cannot be found.

Nothing about the rows on that screen moved except the one heading above.
What it gained is every answer that used to stand in the block at the foot of the space, which is what the captain asked for.

## Adding a plant is last, and adding a space is not on this screen at all

The add-a-plant control stood directly under the list of plants, where the block of answers at the foot was what the screen ended on.
That block is behind the gear, so the bottom of the screen is where the acts are and the last of them is the one a gardener comes back to a bed to make.
Setting the bed up stays above it, because that control is drawn only while something is outstanding and a control that comes and goes cannot be the one a screen ends on.

The add-a-space control is off the space entirely.
`garden-plot.html` draws it in the row under a space and `garden-scale.html`'s own ladder answers for one space with "The space. It is the garden, with the add card alone in the row under it", and the captain's instruction is the other way: the overview carries it and the space does not.

**This is a correction to the sibling request of the same day.**
`docs/design-requests/2026-09-11-a-garden-overview-of-cards.md` records the row under a garden of one space as surviving with the add control alone on it.
It does not survive.
The whole row is gone at every count, and what keeps a garden of one able to grow is the up control in the space's own bar: the tab lands on the bed rather than opening on a list of one, and stepping up reaches the overview, where the add card is.
`garden/screen.test.ts` holds that invariant at ten space counts from nought to forty, so neither shape of the tab can come to lean on the other.

The constant that recorded the add card being held back at one space is deleted with the row it described, and `docs/design-requests/2026-08-13-add-a-space.md` is updated to say so.

## The hint under the chevron

`See how this plant is doing` is what a screen reader hears about where a plant card leads.
It was written for a ruled row that carried no mark at all, and the card that replaced that row carries one; the words did not move, because a mark saying a press leads somewhere and a sentence saying where it leads are two different things and the second was always this one's job.
It is restaged here with the card.

## The baselines this invalidates

`pnpm shots baseline` refreezes every surface or none, so the refreeze is filed as work of its own and this branch names what it leaves stale rather than taking one.

Six surfaces, each in both palettes:

- `garden`, `garden-space`, `garden-allotment` and `garden-crowded`, which are the four pictures of a space's own body: each draws the gear and the pencil in its bar, cards in place of ruled rows, no block of answers at the foot, and no add-a-space row.
- `garden-foot`, which is the same body scrolled, and which is re-keyed as well as stale: it was known by the heading over the purpose row and is known by the add-a-plant control now, because that control is what the foot of a space holds.
- `garden-settings`, where the first group is headed `Environment` rather than `Conditions`.

`garden-purpose` leaves the catalogue with the screen it photographed, so its two frozen pictures are orphaned rather than stale.

Five surfaces photograph a pushed screen this change does not touch at all, so none of them is stale: `garden-name`, `garden-resting`, `garden-plant`, `garden-waiting` and `garden-setup`.
What moved for four of those is only how each is reached, which is the pencil for the name, the gear and then a row for the resting question, and a plant card rather than a ruled row for the two plant screens.
`garden-settings` is reached by the gear as well and is the one pushed screen that is stale, for the heading above rather than for the way in.

No surface in the catalogue photographs the add-a-plant view, so the list of what is growing there changing shape with the bed's own list makes no frozen picture stale.
