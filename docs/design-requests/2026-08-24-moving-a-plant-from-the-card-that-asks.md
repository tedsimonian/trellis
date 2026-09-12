# Moving a plant from the card that asks for it

**A record of what was asked on 24 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 24 August 2026, while building the captain's instruction that a gardener can swap containers where a task asks for it.

Containers themselves were already the gardener's to change, from a garden space's own settings.
What was missing is moving a crop that is already growing from one container to another, and doing it from the job that calls for the move rather than by hand afterwards.

Three families call for one.
Planting out takes a plant raised in a tray under cover and puts it in the bed it will grow in, and the plan already knows the day.
Potting on is the same act one container earlier.
Grafting joins a scion to a rootstock, after which the one plant lives where the roots already are.

## The design system draws nothing for this

`garden-containers.html` is the nearest card and it is not this one.
It covers adding a container to a bed, taking one out, and the rows a container carries about itself: what it is called, how big it is, how many of them there are, and whether it already holds its fill.
Nothing in the bundle draws a plant changing which container it stands in, from that surface or from a task card.

So rather than invent a component, the screen is built out of what the system does publish for a question with a closed set of answers, which is the shape `garden-paused-space.html` draws.
`apps/app/src/ui/asked-screen.tsx` is now the one drawing of it, read by resting a bed and by this.
The question at the top in `actionTitle`, a line under it saying what the answer changes, choice controls with the standing answer marked, and the promise under them.
Every string below is written locally, in the product's own voice, and is a proposal rather than settled copy.

**Nothing is confirmed, deliberately.**
`component-confirm-destructive.html` names four callers and all four are acts that cannot be undone.
A move takes nothing away: the plant keeps its status, its stage, the day it was sown, every answer the gardener has given about it, and it can be moved again the next time a card asks.
A screen that asks _are you sure_ about something reversible teaches a gardener to press through the ones that are not.

## The control on the card

The card that calls for the move offers it, as the boundary control, in the slot `That was the last of it` occupies on a harvest card.
Both surfaces that answer a job draw it, the day's card and the task detail view behind it, because the design system holds those two to one action and `That was the last of it` is already on both.
The three weights `component-controls.html` states are what hold the three answers apart: Done is the ink primary because it is what the screen is asking for, this is the boundary control because it is a second true answer and not the expected one, and the deferral stays the quiet one.
The two boundary controls never appear together, because the families that move a plant and the family that is picked again and again are different families.

- Label: `I put it somewhere else`

The gardener's own words, a claim about the past, and it states the fact rather than the consequence, which is the rule `LAST_OF_IT` beside it already keeps.
Which container it went into is the screen behind it and never the label, because a bed is something the gardener names and a control cannot carry free text.

## The four sentences on the screen

### 1. The question

- `Where is the {plant} standing now?`

It asks where the plant is rather than where to put it, because by the time the gardener is answering they have already done the work.
The card asked them to plant it out or to graft it, and this is the product catching up with what is now true in the garden.

### 2. What the answer changes

- `Tell me which one it is in and everything I plan for it follows it there: the watering, the counts, and how full each container is.`

Three consequences and not a list of every one, because those are the three a gardener would notice: a watering card states a depth of water over a container, the plant counts on the Garden tab are drawn per container, and the filling job is raised against one.

### 3. Where nothing in the bed suits the crop

- `None of these looks right to me for it, either in kind or in depth. You can see the bed and I cannot, so pick the one it is really in.`

Drawn only where nothing in the space passes the two curated gates, which are whether the crop's record names that kind of container and whether it is deep enough.
The product suggests and never gates, so the answer is to say what it thinks and then get out of the way, in the same voice the crop list's own escape route uses.
Where something does suit, the suiting containers are offered along with the one the plant is standing in, and this line is not drawn at all.
The standing one is kept whatever its own fit, because a gardener can grow a crop anywhere and a list that left it off would ask where the plant is standing while refusing to draw the answer.

### 4. What makes it safe to try

- `Nothing is lost by moving it, and you can move it again the next time a card asks.`

The same job `You can start again whenever you like` does under the resting answers, and the reason the screen needs no confirmation stated where the gardener can read it.

## Two things left open

**The container the plant is already in is on the list and marked.**
A gardener who opens this and finds the plant is where the product already thought needs an answer to press, and pressing it changes nothing.
Whether a marked answer that changes nothing is the right shape here, or whether the screen should say so instead, is the system's.

**A move between beds is refused and nothing says so.**
The screen offers the containers of one garden space, because a bed somewhere else is planned against a different climate cell and moving a plant into one is a question about the season rather than about where the plant is standing.
That is a real limit a gardener could meet, and there is no sentence for it.
