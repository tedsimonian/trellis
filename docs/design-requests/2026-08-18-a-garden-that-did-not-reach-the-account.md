# A garden that is on the phone and not in the account: what the design system does not yet cover

**A record of what was asked on 18 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 18 August 2026, recording the failure the app has been silent about.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
This names the card it belongs beside, what the app does today, and why nothing was invented in the meantime.

## 1. What happens, and what changed

Setting up writes the garden twice, in this order: the device first, then the account.
The device write is what the flow depends on, and the account write cannot fail it.
`apps/app/src/onboarding/publish.ts` holds both, and it used to close its account write with one sentence:

> Nothing is said about a write that did not happen, because nothing has been lost and there is nothing the gardener could do.

That was true when it was written.
It stopped being true on 14 August 2026.
`create_garden` arrived in `0017_garden_creation.sql`, the hosted project has never had that migration, and the write has failed for everybody every time since.
Nothing has been lost is now false: a garden that exists only on one handset is lost with that handset, and a gardener who reinstalls, changes phone or signs in somewhere else gets nothing back.

The cause is the captain's, and it is one action rather than a design question.
What is a design question is the second half: whether the gardener is told, and in what words.

## 2. What the app does today, and what it does not

The reason now goes to the log, which is the destination the system itself names.
Both `component-states.html` and `scenario-add-space.html` say it in the same sentence, under the ruled late card:

> No code on the surface; the code goes to the log.

So `writeGarden` records every reason before it answers, `apps/app/src/log.ts` is the one place a line is written, and the reason is no longer discarded at the call site.

**Nothing is said on any screen, and no sentence was invented to say it.**
The two nearest cards were read and both are wrong for this state.

| Card                                                   | What it draws                                                                           | Why it does not fit                                                                                                                                                                                                                      |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scenario-add-space.html`, the last step's third state | _I could not add this space_ / _Nothing has been lost. Try again when you have signal._ | The space was added. It is in the gardener's own garden, on their own phone, and the flow finished. Saying it could not be added is false in the one word that matters.                                                                  |
| `scenario-add-space.html`, strip state 4               | _I could not save that_ / _Your answer is still here and I will try again._             | Nothing retries. `create_garden` mints a new garden on every call, so asking again is how one garden becomes two, and the module says so where the decision is made. _I will try again_ is a promise the app deliberately does not keep. |

The strip's own table gives every state an _until_, and this one has no honest answer today: the catch-up that would end it is filed and not built.

## 3. What is worth an answer

**Whether the gardener is told at all.**
There is a real case for silence on the day.
The garden is complete on the phone, every screen draws it, every task is real, and the gardener can do nothing about a hosted database.
Telling them at the end of setting up would put a failure on the one screen the product has to feel finished on.

There is a stronger case for saying it later.
The consequence is not felt on the day: it is felt on the day the phone is replaced, and by then nobody was ever told there was a risk.
The product's own voice rules say the agent reports its own failures rather than hiding them, and the staleness band exists on exactly this argument, that a silent dependence on something out of date is the worst failure the product has.

Three shapes seem worth ruling between, and the system may want a fourth.

1. **Silence, and it is written down as a decision.** The log carries it and no screen does. Honest only while the catch-up is close.
2. **A sixth strip state**, a band rather than a card, saying the garden is on this phone and not yet in the account. It states a condition, asks for nothing, and goes away when the catch-up lands, which is what every other band does.
3. **A line on the Account screen**, beside the address and the build, because that is where a gardener already reads what their account holds. It is the one surface where "not in your account" is the subject rather than an interruption.

**What the words are, whichever shape wins.**
No card in the bundle has a sentence for this, and nothing here proposes one.
The two facts a gardener would need are that their garden is safe on this phone and that it is not yet on their account, and the second one is the part this system has never had to write.

**What the state's own _until_ is.**
Every strip state names one.
This one ends when the garden reaches the account, which needs the catch-up write that is filed separately.
If the answer is a band, the band and that write are one piece of work rather than two.

## 3a. What changed on 18 August 2026: the catch-up is built

Written after the rest of this request, and it changes one thing in it rather than the question.

`apps/app/src/garden/catch-up.ts` now hands a garden that never reached the account over when the network comes back.
It runs on the app's own clock, which is re-read when the day turns over and when the app comes back to the gardener's hand, so a garden built on a train reaches the account the next time it is opened somewhere with a signal.
It is not a retry: it asks the account which spaces the gardener owns, hands over only a garden no row answers to, and leaves alone a garden it cannot tell apart from one already there.
Nothing about it is drawn and nothing about it is said, because that is still this request's question.

Two things follow for the answer.

**The state now has an honest _until_.**
Section 3 said this one had none, and that shape 2, a sixth strip state, could only be written alongside a write that ends it.
That write exists, so a band that says the garden is on this phone and not yet in the account can now say what ends it, and it goes away on its own when the catch-up lands.

**Shape 1, silence, is more defensible than it was and is still not obviously right.**
Section 3 argued silence is honest only while the catch-up is close.
It is now here, so on a phone that is opened again with a signal the state clears without the gardener doing anything, and telling them about a condition that ends by itself is the kind of noise the voice rules argue against.
What silence still hides is the case the catch-up cannot end on its own: a gardener whose phone never gets a signal again, and a garden the catch-up deliberately leaves alone because the account already holds a space it cannot be told apart from.
Whether those deserve a sentence, and whether it is the same sentence, is the part still open.

**One state was not there when this was written.**
The catch-up hands over the climate cell the phone measured, because the account records the measurement and the season keeps only the guarded reading.
A handset that kept no measurement therefore has a garden that cannot be handed over at all.
It is a narrow case and no card covers it either, so it goes to the log with the rest and is named here rather than being given words nobody asked for.

## 4. What this does not ask about

The hosted database being four migrations behind, which is the captain's and is not a design question.
The catch-up itself, which is now built; section 3a says what that changed.
The same silence in `apps/app/src/garden/publish-planting.ts`, where adding a plant to an existing space fails the same way: it has a partial write and a count of its own to reason about, so it is named here rather than folded in.
