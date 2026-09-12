# A few more bands for the week

**A record of what was asked on 5 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
It is the other half of `docs/design-requests/2026-09-05-where-the-list-of-bands-belongs.md`, which stages the drop-down and says in its own words that it is "the drop-down half alone" and that "how many bands there are and what each one releases is a separate product decision the captain is answering".
This is that decision, and the words it needs.

## What the captain asked for

In their own words: "The selector for how many hours you have: right now we have three options and they're very generic, which is good, but allow the user to have a few more options and make it a drop-down list instead."

Firstmate put a five-band table to the captain, because each band is not a display string but a stored value with a weekly release cap behind it, governing how much work a real gardener is handed.
The captain approved it the same day: five bands, two of them new.

## The five bands

| Value            | What it is called        | Jobs a week |
| ---------------- | ------------------------ | ----------- |
| `ten_minutes`    | About 10 minutes a week  | 2           |
| `thirty_minutes` | About 30 minutes a week  | 5           |
| `one_hour`       | About 1 hour a week      | 7           |
| `two_hours`      | About 2 hours a week     | 9           |
| `hour_plus`      | More than 2 hours a week | 10          |

The order is the catalogue's, low to high, because an unanswered question falls to the lowest band.
The two new bands sit between thirty minutes and the top one for that reason, and no existing band moved.

The shape was the captain's: the step from thirty minutes to the band above it doubled the work handed out, which was the coarsest step in the product, and the open top band stays open so that nothing above it needs a cap that would not bind.

## What changed in the words

Three of the five labels are unchanged.
`About 1 hour a week` and `About 2 hours a week` are new.
The top band read `An hour a week or more` and now reads `More than 2 hours a week`, which is the one existing label this change moves.

**Every one of the five is now the same sentence with one figure moved.**
It was three before, and only two of the three were parallel: the top one said "An hour a week or more" where its neighbours said "About 30 minutes a week", so the one band whose words were shaped differently was the one a gardener had to stop and read.
Five bands in a list read down rather than three controls read across is what makes that worth correcting.

**The digits are the repository's own rule rather than a taste for them.**
`hoursPhrase` in `apps/app/src/onboarding/copy.ts` is what AGENTS.md calls "the one place a count of hours meets its noun", and it writes `1 hour` and `2 hours`.
The two minute bands already spelt their figures as digits, so the three hour bands compose that function and the five agree.

**The top band says `More than` rather than `or more`.**
It is open at the top of a list of five now rather than the third of three, and a band that opens with the same two words as the one under it is one the eye has to finish reading before it can tell them apart.

## What the measurement decided

`More than two hours a week` measures 209.42 dp against a 208.00 dp track and wraps.
So the wording was changed rather than the track, and the digit form measures 191.34.
The narrower track below does not disturb that reading, because the spelt form is wider than either figure.

The five labels measure 187.46, 187.46, 151.74, 160.32 and 191.34, and the track is 196.00 rather than 208.00 since the row's own inset rose later the same day; see `docs/design-requests/2026-09-05-a-row-in-line-with-the-controls-beside-it.md`.
All five still fit, and the top one is the closest at 4.66 to spare.
`apps/app/src/ui/every-pick-sheet-label-fits-one-row.test.ts` is what measures them, in the real face at the narrowest width a container is drawn at, and it names any label that would wrap.
It derives the track from that inset rather than restating a figure, so it is the place to re-read the track from rather than this page.
That supersedes the three figures recorded in the drop-down's own request earlier the same day.

## What the caps really do

Every one of the five caps is the cap a gardener meets, measured rather than assumed.
`packages/task-engine/src/every-weekly-band-binds.test.ts` drives a real week through the release path at each band, and each one hands out exactly its own number, over one bed and over three alike.
The same bed with nobody asked releases 19 jobs in its first week, against the 21 the per-space day cap allows across seven days.

So the two new bands really do change what a gardener gets, at 7 and 9 rather than the 10 they would otherwise have fallen to.
It also supersedes a reason recorded on 13 August 2026, that past an hour the caps that already exist bind first: that was measured and found false.

## What the app did not do

It did not rename or reorder a band that has shipped.
`hour_plus` keeps the value name it was given on 13 August 2026, when it was the hour-and-upward band, and it is the band above two hours now.
A stored enumeration label is its own sort order, no additive statement can rename one, and every profile row already carrying it means the top band under either wording.
So what changed is the words a gardener reads and never the answer stored under them.

It did not touch the sheet, either screen, or any test of the drop-down.
That is the property the drop-down was built for and this is the change that proved it.

It did not change `TIME_NOTE`, which is still "Ten minutes a week still grows radishes. It grows fewer of them."

## What the system is asked to settle

**Both cards still draw three choice controls with three labels.**
`scenario-onboarding.html` and `component-surfaces.html` each draw the question as three, and there are five.
The drop-down request already stages the arrangement; what is new here is the count and the words.

**The top band's wording.**
`More than 2 hours a week` is the app's, chosen by the measurement above.
If the system wants different words for it, they have 196.00 dp to fit in.

**Whether the digit form is the system's own.**
The app writes `1 hour` and `2 hours` because that is what `hoursPhrase` writes and what the minute bands already did.
`More than two hours a week` is the spelt form and it does not fit the row, so the choice is not free.

**Whether a five-row list wants a line saying where it stops.**
It does not, and none is drawn: the list is the whole vocabulary and there is nothing left out to explain, which is the sheet's own rule.
It is named here because the hours' sheet does draw one and the two are now one arrangement.
