# A container a plan does not hold

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 25 August 2026, while sweeping the three settings surfaces the captain's instruction of the same day names: the profile, each garden space and each container.

`garden-containers.html` draws the flow that adds one container to a bed that already exists, and it draws it for a gardener whose plan has room.
It writes nothing for the gardener whose plan does not, so this file holds one sentence written locally, and two questions the sweep found that only the design system can settle.

The sentence is already built and gated.
The two questions are not built and nothing has been guessed at in place of them.

## 1. The sentence, which is a third drawing of one the system already publishes

There are three doors into a bigger garden and each asks the plan before it opens: adding a space, adding a plant, and now adding a container.
The first two carry a published sentence apiece.
The third carried none, because the card that draws it was written after the plan was taken out of force and never met one.

- `Adding a container comes with the paid plan. Everything you already have carries on as it is.`

Built the way the two beside it were, so only the subject moves.
`scenario-add-planting.html` states that rule for its own ceiling: the shape "is `adding a space`'s own and is followed without change", because a screen reached by pressing _Add a container_ cannot open by saying what adding a space costs.
The second sentence is the published one word for word, because what is still true is the same fact whichever of the three was asked for.

It sits on `PlanHeldScreen`, which is the same screen the other two open, under the heading `capHeading` already writes for the container ceiling.
`apps/app/src/entitlement/copy.test.ts` holds it to the voice rules, including rule 7, which bans a price, a currency mark, a total and a shop.

**Nobody has read it and nobody will until a plan is in force.**
`MVP_ALLOWANCES` meters none of the three counts, so the door it stands behind never closes today.
It is written now for the reason the other two were kept: the sentences come back with the plan, and re-deriving them from the voice rules a second time would not produce the same words.

## 2. How many, on a container that already exists

The count question is narrowed by the plan in both flows that **describe** a container: setting up, and the flow that adds one afterwards.
`offeredWithin` drops the open-ended answer first, because `Four or more` claims more than any finite ceiling can hold, then every exact answer above what is left.

It is **not** narrowed on the row that **changes** a count, which is `How many there are` on a container's own settings.

That is deliberate rather than an omission, and the reason is that narrowing it needs an answer the system has not given.
A cap in this product stops a garden growing and never takes anything away, so the count that already stands has to remain answerable however full the plan is: a gardener holding four beds on a plan that allows three must still be able to say four, or the row becomes a control that refuses the truth.
So the offer would have to be floored at the standing count rather than at what the plan has left, and the note over it would have to say something the system does not publish: that the answer can be lowered and not raised.

Two things follow that are the captain's rather than firstmate's.

- **Whether the row is narrowed at all.** Leaving it open lets a gardener raise a count past their plan from a settings screen, which is a fourth door into a bigger garden that no card names.
- **What the note over it says**, if it is. `CONTAINER_ROOM_NOTE` reads "So I am offering no more than that", which is true of a question being answered for the first time and false of one being corrected.

Nothing is built either way, and no plan sets a container ceiling today, so no gardener can reach the difference.

## 3. `Is anything growing in it?`

The card draws question 3 as two screens and the app builds one of them.

- `Is there soil in it already?` is built, in both flows, and writes `containers.already_filled`.
- `Is anything growing in it?` is not built anywhere.

The card says what the second answer leads to: "the plant list narrowed to this container", with what the gardener picks landing "as already growing rather than as something to sow".
That is the half the sweep could not build, and it is a product question rather than an implementation.

**The plant list narrows by two things that are both meaningless for a plant that is already up.**
It refuses a crop whose sowing window has shut, drawing the row `Past its sowing window`, and it narrows by what the space is for.
A gardener reporting a cantaloupe that is already fruiting in August would have to press `Grow it anyway` on a refusal about sowing it, to tell the product about a plant standing in front of them.

So the list this question opens is either a third narrowing of the catalogue with its calendar refusals taken off, or it is a different surface altogether.
Neither is drawn.

`docs/design-requests/2026-08-24-what-a-space-lets-you-change.md` already routes the setting-up half of this question to the captain and says what it costs.
This is the same question asked at the other door, and the two want one answer rather than two.

Until there is one, a gardener who arrives in June describes the bed and then adds what is in it from the bed's own control, which is the correction the card itself calls "one press either way".
