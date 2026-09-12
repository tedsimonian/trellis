# Resting one thing in a bed, and picking a garden back up

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 25 August 2026, while building the captain's decision of the same day.

> There should be an option to pause a garden space or a container in a garden space.
> If a user has not used the app in a long time, then the AI or the system itself can pause the garden space until the user comes back, and then you will need follow up questions after an unpause, to make sure we leave off where the current state of the garden is.

Three things came out of that, and the design system draws exactly one of them.

`garden-paused-space.html` draws a bed at rest, and `scenario-offer-to-pause.html` draws the product offering to rest one after four weeks of silence.
Neither says anything about one container resting on its own, about the product resting a bed without asking, or about a bed being picked back up.
So every sentence below is written locally, in the register those two cards already publish, and is a proposal rather than settled copy.

Nothing here invents a component or a token.
The container's resting row is the row `garden-containers.html` already draws, the two answers are the drawing `ui/asked-screen.tsx` already holds, and the band is `scenario-add-space.html`'s own component with a hue and a mark the table in `apps/app/src/band.ts` already publishes.

## 1. One container at rest

`apps/app/src/garden/resting.ts` and `apps/app/src/garden/copy.ts`.

The bed's own words are reused wherever they say nothing about a bed, which is three of them: `Resting` and `Being tended` are the state on a row, and `You can start again whenever you like, and I will pick up from wherever the plants have got to.` is the promise under the answers.
Rewriting any of those would be two spellings of one sentence for two surfaces that mean the same thing by it.

The rest is new, and each one is the bed's own sentence in the plural.

- The row on the container's own settings screen: `Resting` or `Being tended`, under `Whether I plan anything for these`
- The question behind it: `Am I planning for these?`
- What resting them does: `Rest them and I will stop handing you work for what is in them. Everything in them stays where it is, and the week goes to the rest of your garden.`
- Keeping them: `Yes, keep them on my list`
- Resting them: `No, let them rest`
- What one row of the list of what a bed holds says about a group at rest, after the size: `resting since 14 Jun`

The plural is not a style choice.
A container row speaks for a whole group, so a gardener who answered three grow bags has one record with a count on it and resting it rests all three.

### The group heading moved

`garden-containers.html` heads the last block of a container's settings screen `Removing`.
It is now `Resting and removing`, with the resting row first and the removal row second.

The order is the argument: resting can be taken back with one press and removing cannot, so the reversible answer stands in front of the one that is not.
A heading naming only the second of two rows would have the destructive one speak for both.

### What is still open here

**How a resting container is said on the bed itself.**
`garden-plot.html` draws containers and the plants standing in them, and it draws no resting container at all.
It was the bed's own picture this was asked about until 3 September 2026, when the captain's playtest took the drawing off the Garden tab; the gap it names survived the drawing, because a bed with one group resting still reads exactly like a bed with none.
What says it is the container's own settings row and nothing on the bed, which is the gap.

The bed's own resting band is still drawn at the top of the space, and that band already covers the whole bed, so the two would have to agree about a bed where some containers rest and some do not.

## 2. The product resting a bed nobody has come back to

`apps/app/src/garden/rest-while-away.ts`, `apps/app/src/garden/copy.ts`.

The band at the top of a bed the product rested, in place of the one `garden-paused-space.html` publishes:

- `I rested this bed on 20 Apr, while you were away. Nothing here is on your list.`

The control under it is unchanged, because starting a bed again is the same act whoever put it down.

**A rest the product chose is not the same as a rest the gardener chose, and the gardener has to be able to tell.**
That is the captain's own condition, and the day alone cannot carry it: somebody who has been away a season does not remember what they did or did not press before they left, so the published band would read as a claim they rested the bed themselves.
The agent is the subject, which is the rule `jobsHandedOverLine` already keeps on the offer screen: the product accounts for itself rather than reporting what the gardener failed to do.

### The threshold, and why it is not a number

The product rests a garden when the gardener has been away a whole growing season, which is `awayFor` in `apps/app/src/day/away.ts` answering `season_turned`.
That figure is the climate cell's own `growing_season_days`, so it is read rather than chosen and it differs by garden: 176 days for the seeded Minneapolis cell.

Three things put it there.

The product already **asks** at four weeks of silence, which is `scenario-offer-to-pause.html`.
Acting without asking has to sit well past where asking sits, or the offer is the thing that never happens.

A whole season is where the day already stops counting days and names a month instead, which is the captain's figure of 24 August 2026.
Past it, the plan behind the garden is not stale, it is finished: every sowing window it was built around has closed and the forecast under it is a year old.

And `apps/app/src/season/trim.ts` already stops carrying a plan at that same boundary, so the season the product would be picking back up is one it has already thrown the days of.

### What is still open here

**Whether the product should say it did this, on the day as well as on the bed.**
It says it on the bed's own band and it says it in the question below, and the day itself says only how long the gardener has been away.
A gardener who never opens the Garden tab and never answers the question reads nothing about their beds having been put down.

## 3. Coming back

`apps/app/src/garden/coming-back.ts`, `apps/app/src/garden/copy.ts`.

The band on the day, which opens a screen:

- `I rested the Back beds while you were away. Shall I pick it back up?`

The screen behind it, which is the resting screen with two sentences in front of the answers, exactly as the offer screen is:

- Question: `Shall I pick the Back beds back up?`
- What the product has to show for itself: `You were away a whole growing season, so I stopped planning for this bed rather than carrying on against weather that had already happened.`
- Why it is asking rather than deciding: `I have not seen this bed since. Only you know what is out there now.`
- Picking it up: `Yes, pick it back up`
- Leaving it: `No, leave it resting`
- The promise under both: `Whichever you say, nothing in the bed moves. I have not changed a single plant while you were away, and I will not decide for you what came through.`

Neither answer is marked, because the product raised the screen and the gardener has not answered anything yet.
Marking the one the bed happens to stand on would mark the product's own decision as though they had made it, which is the whole thing the question exists to undo.

The band takes the resting hue and the leaf, which is what the offer takes.
Asking to rest a bed and asking to pick one back up are one conversation about one bed at rest, and only one of the two can be on the strip at a time.

### Where it sits on the quiet strip

Under the welcome, above the offer to rest a bed.

The welcome is said on one morning and is gone by the next, and this question stands until it is answered, so it can afford to give up a morning and the welcome cannot.
Every band under it is also said once and then spent, so none of them may take the morning this one is drawn on.

### What is still open here

**Whether the mark should be the question rather than the leaf.**
`BandMark` publishes a `question` glyph that no band on the strip has ever used.
The reading taken here is that a mark names what a band is about rather than what it does, and this band is about the garden; the other reading is defensible and is the captain's to settle.

**Whether the product should ask anything about a plant.**
It deliberately does not.
Every honest question about one plant is one the product already publishes, which is `voice-is-it-finished.html`, and raising it from a second surface in a second voice would be two askings of one question.

That leaves a real residual and it is worth stating plainly.
A hardy crop the account still holds as `active` through a whole absence is still held that way afterwards, and it will be handed watering and picking cards again the moment the bed is picked back up.
`packages/task-engine/src/finished.ts` is the surface that settles it, and its two triggers are a run of empty-handed pickings and a published picking period; neither counts a season nobody was there for.
Reaching that plant is a third trigger on that question rather than a second question here, and it is not built.

## The decision the captain asked for in writing

**A space whose every container is resting is not a resting space.**

Resting is what somebody said.
That is what lets the band name a day, and it is what makes one press undo it.

Deriving the bed's answer from its containers breaks both halves.
The band would name a day nobody chose, and starting the bed again would leave every container in it still resting and the bed still silent, so the one control that undoes a rest would stop undoing it.

The two fields stay apart and neither is read off the other.
`supabase/migrations/0044_resting_one_container_and_coming_back.sql` says the same thing where the columns are, and `packages/task-engine/src/resting-container.test.ts` holds it.
