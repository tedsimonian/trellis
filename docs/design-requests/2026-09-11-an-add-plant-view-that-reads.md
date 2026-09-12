# An add-plant view that reads

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design project: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the add new plant view.
It records every place where that view now says something a published card says differently, so that each departure is on the record rather than silent.
It is not an argument for reversing any of them: the captain's instruction overrules a card, and the app follows the captain.

The captain's own words are the whole of the brief:

> The UI is cramped and hard to navigate.
> The UX of this page is aweful, it needs a full refactor and rethink, keeping intact the design style.
> The verbiage is too long when nothing is curated.
> Shorten the description under the 'Nothing I have curated suits this bed yet', keep it simple, something like: 'Based on this gardens information, there is not plant I can recommend at this time.'
> Change the title of 'Nothing I have curated suits this bed yet' to something concise and simpler to read.
> Highlight the section more with what is currently growing more, right now it is hard to read and even recognize it is what is currently growing.
> Also make the items clickable and have them bring you to the correct plant view.
> The 'See everything else that grows here' and 'including the ones I left off, and why' change the verbiage.
> Make it simpler and more concise.

The design style stays; the layout and the wording do not.
No token moved, no colour was invented and no spacing step was added: every departure below is the same vocabulary said in fewer words or laid out with more room.

## What moved

**The empty state is a name and one sentence.**
`Nothing I have curated suits this bed yet.` became `Nothing to suggest yet`, and the line under it became `Based on this garden, I have nothing to recommend yet.`
The title was a sentence about how the catalogue is built and the line under it was a second one, so a gardener whose list is empty read the product explaining itself twice before they read what to do next.
The curation rule that sentence carried is still true and is still the reason the list is empty; it is not what that gardener needs on that screen.
Where they go next is the escape route under both, which now says so in three words of its own.

**The escape route is shorter at both lines.**
`See everything else that grows here` became `See every crop`, and `Including the ones I left off, and why.` became `Including the ones I left off.`
The control names the act and the line under it says the one thing the control does not, which is that the list holds what this screen left off.
The clause `and why` went because the reason is written on every row of the list the control opens, so promising it here is the screen reading its own next screen out.

**What is already growing is a heading and a row per plant, and every row opens that plant.**
It was a wrapped row of filled pills with nothing over it saying what they were and no press on any of them, so the one thing the captain had to recognise was the one thing nothing marked, and the plant they could see could not be opened.
It is the drawing the Garden tab already gives that same question: `WHAT_IS_GROWING_HERE` over a rule, and `GardenRow` under it carrying the name, where the plant stands, and the press.
So nothing was invented for it, and the two lists cannot come to disagree about the same plant: `plantGroups` already says what each is called and `containerNameUnder` already says where it stands.
Neither trailing slot is filled here, because a gardener on the Garden tab is deciding where to walk and a gardener on this screen is choosing what else to plant.
`ui/garden/group-chips.tsx` was the last chip row in the product and is deleted with the change, along with `PlantingSiteIcon`, which had no other reader.
The vocabulary that chose a chip's mark went with it, which is `GroupMark`, `MARK_BY_STATE`, `markOf` and the `mark` and `form` fields on `PlantGroup`, along with `garden/container-form.ts` behind them; each was proved to have no reader with `fallow dead-code --trace` rather than assumed.

**The screen is three blocks in one reading order: what is here, what I suggest, everything else.**
What made it cramped was that it had no blocks at all.
Every piece of it stood in one run holding itself off its neighbour with a margin of its own, so five things sat at five ad-hoc distances and nothing said which of them belonged together.
The blocks are separated at the step `space-view.tsx` already puts between the blocks of a screen, one step in holds the suggestion together, and the margins those two gaps replace come off the escape route, the crop list, the note about room and the group headings.
No token, no colour and no component is new.

## Design system catch-up

Every entry below now states something the app does not do, and this list is the running record of that.
None of them is a defect in either half: the captain's instruction of 11 September 2026 is what moved the app, and the cards were drawn before it.

**`scenario-plant-list.html` publishes the longer empty state.**
Both the title and the line under it are the card's, and the app now writes its own pair.
The question for the system is whether a screen that has nothing to offer should name the state or explain the library, and the captain has answered it for this product.

**`scenario-onboarding.html` and `scenario-plant-list.html` publish the longer escape route.**
Both lines are the card's and the app now writes its own pair.
`docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` had already raised whether that label reads right on a control travelling backwards; this shortening supersedes the wording that question was asked about, and the question itself stands.

**Both are said on setting up as well as here.**
`ShortlistBody` is one drawing with two readers, so shortening a sentence for the add-plant view shortens it on the shortlist step of setting up too.
That is deliberate, for the reason the two have always been one drawing: two copies of one question is how two surfaces come to word it differently.
It does mean the wording change is wider than the screen the playtest was of, and the system should read it as a change to the shortlist rather than to one route into it.

**`scenario-add-planting.html` publishes the chip row and calls it "the space's own chip row".**
That argument was sound while the bed itself drew chips, and the bed stopped drawing them on 3 September 2026, so by 11 September the card was asking this screen to draw the one chip row left in the product rather than the drawing the bed really has.
The app follows the card's own rule rather than its picture: it is still not a new component, and it is still the space's own drawing of what is growing in it.
What the card also says, that the roll call is "evidence rather than a list of choices", is the one sentence the captain overruled: the items are clickable now, and where they go is the plant's own screen rather than back into this flow.

**`garden-planned-planting.html` publishes a mark for a crop that is chosen and not in the ground, and nothing in the app draws one.**
The chip row was its last reader.
A plant's own row says where it has got to in words instead, which is what that row has done on the Garden tab since 3 September 2026.
The table that chose which mark each state carried is deleted rather than left standing on its own test, on firstmate's ruling of 11 September 2026: a mark does not come back by being restored, and whatever visual status the product grows next is derived from the condition matrix being built on the catalogue branch, which is fit against a place rather than growth state.

**The screen the escape route reaches went its own way on the same day.**
`PlantsBody` read this same drawing until 11 September 2026 and is the catalogue now, so the three blocks and the reading order are `ShortlistBody`'s alone, on both flows.
The roll call of what already grows here is drawn here and on the shortlist step and nowhere else, which is the captain's own reading that a screen repeating the screen before it is redundant.
`docs/design-requests/2026-09-11-a-catalogue-of-every-plant.md` is what that screen became.

## Baselines this invalidates

`pnpm shots baseline` refreezes every surface or none, so this branch names what it makes stale rather than refreezing.

`onboarding-shortlist` and `onboarding-plants` are stale in both palettes: both bodies changed shape, and the escape route under the first of them changed its words.
No surface in the catalogue photographs the add-plant view itself, so the screen the playtest was of has no frozen picture to make stale.
