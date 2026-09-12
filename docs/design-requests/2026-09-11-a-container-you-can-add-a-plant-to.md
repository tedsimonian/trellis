# A container you can add a plant to

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the same day.

It records three departures from `garden-containers.html` and `garden-plot.html` so that each is on the record rather than silent.
It is not an argument for reversing any of them: the captain's instruction overrules the card and the app follows the captain.

## What the captain met

In their own words: "There is no way to add a container to a garden space, so when we add a plant, it just goes into a garden space, but the AI will never know what it is planted in. We need to add a way to add a new container, and then be able to add plants to that container."

The first half was a reachability fault rather than a missing flow.
`AddContainer` existed, it was wired, and it was three presses behind a screen nobody looking at a bed would open to plant something: Garden, then the bed's settings, then what is in this bed, then the control at the foot of that list.

The second half had never been built at all.
A plant went into the bed and the flow chose a container for it, per crop, with nothing on any screen naming the choice or letting the gardener make it.

## The three departures

### 1. `Add a container` is drawn on the bed itself

`garden-plot.html` draws the space with one act under the list of what is growing here, which is `Add a plant`.
The app now draws a second outlined control under it, reading `Add a container`.

It is the same string the list of what a bed holds already draws at its own foot, unchanged, because one act drawn two ways reads as two acts.
What is new is the placement.

It stands **under** the plant control rather than over it.
The plant is what a gardener opened the bed to do, and describing something to plant in is the step they reach for only when the bed has nowhere left to put one.

The control at the foot of the container list is left exactly where the card draws it.
So the act has two doors and one wording, which is the reading `ADD_A_SPACE` and `ADD_A_PLANT` are already written against: the two are told apart by where they are drawn rather than by how they read.

### 2. `Add a plant` is drawn at the foot of one container's own screen

`garden-containers.html` draws that screen as four groups of rows and no control at all.
The app pins the outlined control under them, reading `Add a plant`.

It is at the foot rather than in a group because it is an act rather than an answer.
That is the same place and the same reasoning the list one level up draws its own control at, so the two screens of that card keep one arrangement between them.

It carries no wording of its own naming the container.
The bar over the screen already carries what the gardener calls the container, and the flow it opens is titled with the bed, so the sentence is made by where the control is rather than by a second string that could go stale.

### 3. `Volume` is a stated row under `Size`

`garden-containers.html` draws `Kind`, `Quantity` and `Name` under `Container`, and one row per dimension the container was really asked for under `Size`.
It publishes no volume row.

The captain asked for one: "we need settings and information on each container available, such as its dimensions, volume".

The app draws it as the last row under `Size`, stated and with no chevron.
`bedVolumeLitres` is the length by the width by the depth, so the figure follows from three answers the gardener already gave and there is nothing for a fourth question to correct.
That is the rule the card already keeps for the `Kind` row, which is fixed and is drawn as a row with nothing to press rather than as a greyed-out control.

A pot is round and a bag slumps, so neither states a volume at all and neither draws the row.
The figure is rendered through `formatMeasurement({ value, unit: 'l' }, units)`, so it reads in litres or in gallons off the gardener's own length setting like every other measurement in the product.

## What a chosen container changes about the flow behind it

The flow that adds a plant is unchanged in shape: it is still one question, still has no step counter, and still draws the same narrowing.

What the container changes is which containers that narrowing is computed against.
Opened from the bed, the flow reads every container in the bed, exactly as it always has.
Opened from one container's own screen, it reads that one.

So the list is narrowed as well as the write being taken: a bed too shallow for a crop is one thing, and the one container the gardener is standing in front of being too shallow is another, and recommending a crop the write is about to refuse would be the product arguing with itself.

**A chosen container is never refused at the write.**
The gardener chose the container and then chose the crop, and the product suggests rather than gates, which is the captain's own standing rule: the app may say a plant is a poor fit and must still let them plant it.
So the container-scoped flow drops no tick, where the bed-scoped flow still drops a crop no container in the bed can hold.

**Several crops ticked into one chosen container share it.**
That is `plantingsFor`'s own existing rule about arrivals, said about one container rather than about whichever container each crop landed in: three crops ticked into one bed are three thirds of that bed rather than three whole beds.

## What the app did not change

**Which plant is in which container is already drawn.**
`containerNameUnder` fills `PlantRow.where` from one container up, and `PlantsView` draws it as the meta line on the row.
It was invisible because onboarding writes exactly one container per space and there was no way to add a second, so the door in departure 1 is what makes it appear rather than any change to the row.
It stays at `CONTAINERS_WORTH_NAMING`, which draws it only where the bed holds more than one, for the reason the season sheet names a space only in a garden of more than one: at one container the container is the bed.

**No new component, no new token, and no new colour.**
Both controls are `OutlineButton`, which is the component the act already wore on the list one level up.
The volume row is the stated `PickRow` the `Kind` row already is.

**No ceiling moved.**
`heldFromAddingAContainer` is still asked at the door of the flow, so the new control refuses at the door exactly as the old one does, and no plan meters that count today.

## What the system needs to settle

**Whether the bed's own screen carries `Add a container` at all, and whether it goes under the plant control.**
The app drew it there on the captain's instruction.
The system may want it somewhere else on the space, or drawn as something other than a second outlined control stacked under the first.

**Whether one container's own screen carries `Add a plant` at its foot.**
The app pinned it there to match the list one level up.
The system may want it in the `Contents` group instead, next to the statement of what is growing in the container, which is the one group on that screen the act is about.

**What the volume row is called, and whether it is stated.**
The app says `Volume` and draws it with nothing to press.
The system may want a different name, or may want the row under `Container` rather than under `Size`.

**Whether a container's own screen should say how many of a crop it could still hold.**
The captain asked for the count to be based on the container and on how much room is left in it, and `capacityFor` in `packages/task-engine/src/capacity.ts` answers exactly that.
Nothing on that screen states it today, because the figure is per crop and the screen names no crop.
The shortlist row is where a figure of that shape would go, and the shortlist is shared with setting up, where no container is chosen at all.

**Whether the flow opened from a container should say which container it is filling, in words.**
The app says it by where the control was pressed and by the bar over the screen it opens, and adds no sentence.

## Baselines this invalidates

`pnpm shots baseline` refreezes every surface or none, so this branch names what it makes stale rather than refreezing.

`garden`, `garden-foot`, `garden-space`, `garden-allotment` and `garden-crowded` are stale in both palettes: each is a picture of one opened space, and each gains `Add a container` under the control that adds a plant.
No surface in the catalogue photographs a container's own screen or the list one level up, so neither the volume row nor the control at the foot of that screen has a frozen picture to make stale.
