# An add-plant view that reads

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
