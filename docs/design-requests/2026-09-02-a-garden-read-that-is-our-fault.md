# A garden read that is our fault

**A record of what was asked on 2 September 2026, and not a statement of how the product behaves now.**
Read it for what was asked rather than for what is true now, because it is a record rather than a description of where the product stands.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 2 September 2026, while building the second half of the sign-in defect of 1 September.

On 1 September the captain signed in on a fresh install and was told the garden could not be reached and to try again when they were closer to the location.
The phone was never out of range: it had signed in against that same server seconds earlier, and the read that failed finished in 491 ms.
The cause was a database policy and is fixed and landed.

This is the other thing that investigation found, which the fix to the policy does not touch.
The read has always worked out exactly why it could not answer, and the screen has always been told only that it could not.
So one sentence stood for every way this read can fail, it blamed the gardener for most of them, and the one control on it could never clear most of them.

## What was wrong, in three parts

**One sentence for every fault.**
`restoreGarden` computes a precise reason and the hook handed the screen only the kind, so every one of them arrived as the same sentence.
The log was no better placed: it carried the reason, which is prose written by whatever refused, and nothing in the line said which kind of failure that prose was about.

**The sentence blames the gardener.**
_Try again when you are closer to the location_ is a true statement about a phone out of range and a false one about a database that refused the read, about a database that answered before it was ready, about rows this build cannot parse, and about a read that succeeded and answered with nothing.

**The control cannot work.**
Pressing it re-runs the same read against the same state.
Where the state is a policy on a hosted project there is no number of presses that clears it, and the gardener has no way to know that.

## What is built

Six faults, named where they happen, folded onto four cases, which is what a gardener reads.
`apps/app/src/garden/read-failure.ts` is the whole of it, in `apps/app/src/missing-answer.ts`'s own shape: a list is the declaration, the union is read off it, and every table is a `Record` over it, so a fault added to the list is a compile failure until somebody has said which case it reads as.
That line is the one place in this document a check can fail: `apps/app/src/garden/read-failure.test.ts` reads every sentence here and in `AGENTS.md` that states one of these counts, and fails naming every one that disagrees with the list it counts.
Every other sentence here says every or each rather than a number, because a list that grows falsifies a counted sentence in silence.

| Fault             | What it is                                                          | Case          |
| ----------------- | ------------------------------------------------------------------- | ------------- |
| `never_delivered` | The read stopped in front of the database                           | `unreachable` |
| `refused`         | The database answered and named a reason it will not take this read | `disagrees`   |
| `not_ready`       | The database answered and named no such reason                      | `not_yet`     |
| `unreadable`      | Rows came back that this build cannot turn into a garden            | `disagrees`   |
| `nothing_there`   | A read succeeded and answered with none of the rows a garden needs  | `disagrees`   |
| `no_forecast`     | The garden was read and the sky could not be                        | `no_weather`  |

**The two transport causes are still one fault, and that collapse is deliberate.**
A dropped request and a request that ran out of time come back from this client in one shape, at status 0 with an empty code, because `PostgrestBuilder` catches both and answers a reply of its own.
Declaring two faults where the wire carries one would be declaring a fault nothing can produce, and both read as the same case anyway.

**`not_ready` is not those two splitting back apart**, which is worth saying plainly because this document said five faults for a day and the reason it gave was that collapse.
It is a reply the database itself wrote, and what separates it from `refused` is a named reason rather than the wire.

**Keeping the control is the rule and taking it away is the exception, which has to be argued for by name.**
Firstmate settled that on 2 September 2026, after the boundary between the two had moved three times in three days and each move rescued another shape from the wrong side of it.
`refused` is the list of reasons a reply may lose the press, and every one of them is a refusal the database will give again for the same request: no permission on these rows, or a request it will not accept as written.
Both are answers about the request rather than about the moment it arrived, so pressing again re-runs the same read against the same answer, and both reach `disagrees` and draw no control.
Which codes those are is `REFUSES_THIS_READ_FOR_GOOD` in `apps/app/src/garden/restore.ts`, and this document deliberately names none of them: prose restating that list is what drifted, so `apps/app/src/garden/read-failure.test.ts` fails on any such code written here, naming the line and quoting it.

`not_ready` is every other reply the database writes, modelled or not: a schema cache that has not loaded and a pooler that could not hand over a connection, both at 503, a session this client refreshes on its own at 401, a table or a function the schema cache has not caught up with at 404, and any shape nobody here has seen.
The first three usually clear in seconds, and they were `refused` for one day, which told a gardener that trying again would never put it right over trouble that had probably already passed.
The 404 pair was `refused` for a second day, on the same reasoning one status further along.

**The boundary is read off the code and never off the status**, because the status is what kept getting it wrong.
404 is a table that is genuinely absent and equally one a migration has moved under the cache; 400 is a query this build got wrong and equally a column a project behind on its migrations does not have yet.
A rule that partitions on the number cannot tell either pair apart, so it has to sweep one of them onto the wrong side.

**The default is the decision rather than the leftover.**
A reason the list does not name may clear or may not, and the honest reading of that is that nothing here knows which: a table the schema cache has not got is one wire shape carrying both a cache catching up with a migration and a table that really is not there, and no read this phone can make separates them.
The two harms are not the same size: an unnecessary press costs a gardener one press, while a wrong dead end shuts them out of their own garden over a reason nobody had thought about, with no way forward and no accusation they could even argue with.
So a shape nobody has modelled keeps the press rather than acquiring a dead end by falling through, and `not_yet` is what makes that safe, because it blames the gardener for nothing.

`never_delivered` is what is left, which is a reply no database wrote: the one this client answers with at status 0 and an empty code, and a gateway's own page, which carries a status and no code because its body is not PostgREST's error shape.

**`no_forecast` is one fault raised by two unlike causes too, and its sentence is true of one of them and false of the other.**
`forecastOf` in `apps/app/src/garden/restore.ts` claims that fault for anything `readForecast` throws, and `readOpenMeteo` in `packages/open-meteo` throws once its three attempts have all blinked.
So the phone being out of range and Open-Meteo itself being down arrive as the same fault, and the sentence under section 4 keeps _back in range_ on the argument that a forecast is fetched over the network.
That argument covers the phone's own network and not the other cause: on a host outage the garden was read, the phone has signal, and the sentence blames the gardener's own location for somebody else's server, which is the class of false blame this whole change exists to remove.
The design system is asked for one of two things, and this branch settles neither: a sentence true of both causes, or a ruling that the two should be told apart at all, which would be a fault of its own rather than a rewording.

`nothing_there` is the captain's own fault of 1 September: `climate_cells` answered HTTP 200 with nought rows and no error at all, which is what a table with row level security on and no policy behind it does.
A grant or a policy that answers with a refusal rather than with silence is the same class of cause landing on `refused` instead, which is why that one has to reach `disagrees` too.

## Nothing new is drawn

`FailureCard` in `apps/app/src/ui/statements.tsx` already takes a hue, already carries at most one action and already draws a card with none.
No component, no token and no colour is added.
The screen holds no rule: which sentence, which hue and whether there is a control are all read off the case.

## Departure 1: one case carries no control at all

Every other failure this product draws offers an action.
`disagrees` offers none.

That is the rule `apps/app/src/notice.ts` already keeps, said about a read: a refused answer "carries no action at all ... so there is nothing to try again", because something else has already settled it.
Here the database has answered and the app cannot use the answer, so the gardener is not the one who can put it right and must not be asked to try.
A control that cannot work is worse than no control, because it turns a dead end somebody could walk away from into an invitation to keep pressing.

The control is **absent** rather than shut.
`text.disabled` means a control the gardener could open, and this one could never work, so drawing it greyed would say the wrong thing twice and put the reason into ink reserved for text nobody has to read.

**This is settled rather than open**, and it is recorded here because it is a departure the system should know it now has.

**Half of this was read too widely on 13 September 2026, and the correction is recorded at the ask it corrects.**
The captain met this screen on a fresh build and could do nothing at all from it, and the docblock this section is quoted in had gone from "this particular control cannot help" to "the gardener gets nothing", which are two different claims.
Withholding the retry on `disagrees` stands and is unchanged: it is the control's own uselessness that is being argued, and the argument is sound.
What did not follow is the screen offering nothing else, and it never did: the four destinations are not under this surface and nothing is pushed over it, so the absence of one control was the absence of every control.
Signing out is the floor under this screen from that day, and this screen is one of three the app draws in place of itself that each now name a way off, the other two naming their own controls rather than the floor.
`docs/design-requests/2026-09-13-a-failure-screen-is-never-a-dead-end.md` is where that is staged and `apps/app/src/way-out.ts` is the rule.

## Departure 2: the hue, which is two open questions

Every case takes the rust of a failure today, which is what `component-states.html` rules a failure in and what the garden absences in `missing-answer.ts` already take.

`disagrees` is the one with a case to answer.
The slate of the unconfirmed status already carries a reading in this product: `timeline-task-detail.html` settled it for the day moving on from a job, on the ground that the garden absences are the app admitting it cannot show something and take the rust, while a day moving on is time passing rather than anything going wrong.

`disagrees` sits on the wrong side of that line for the rust and on the wrong side of it for the slate as well.
It is not the gardener's garden being out of reach, and it is not time passing.
It is the product being broken, which is a third thing neither hue was chosen for.

`not_yet` is a third reading again, and it arrived after the first draft of this section.
It is the app's own trouble, like `disagrees`, and it is worth waiting out, like `unreachable`, so it is the product being unwell rather than known to be broken.
Ruling it the same as `disagrees` would say the two are one kind of thing on the one axis a gardener reads at arm's length, and ruling it the same as `unreachable` would say it is theirs to outlast.

**What the system is being asked, in two parts:** whether a failure that is ours rather than the gardener's has a hue of its own, or takes the rust with the other absences, or takes the slate; and whether one that is ours and may yet clear takes the same answer as one that is ours and will not.
`FailureHue` is already a two-value axis and `HUE_BY_CASE` is a table, so settling either is one value in one place.

## The pairs of sentences

Every one of these strings lives in `apps/app/src/garden/copy.ts`, which is in the gardener-prose gate in `eslint.config.mjs`, so they are already held to the folk-measure and hardcoded-unit vocabularies, to the words `voice-rules.html` bans, and to `renderRule.cardBodyMaxChars`.
They are proposals rather than settled copy.

### 1. `unreachable` — the phone really is out of range

- `I could not reach your garden.`
- `Everything in it is still there. I will try again when you are back in range.`

Unchanged, both of them.
This pair was never wrong: it is a true statement about this case, and coming back into range really is what fixes it.
What was wrong is that it was said about every other fault as well.

### 2. `not_yet` — the trouble is ours and another try is worth making

- `I could not open your garden just now.`
- `Your garden is safe and nothing in it has changed. Something is wrong at my end, and it is worth asking again.`

The newest of them and the least settled.
It keeps the control, because pressing again in a moment is worth doing here, and it names no range, because nothing about this case is a claim about where the gardener is standing.

**This sentence has to be true for a condition that may never resolve on its own, and that is the constraint on any rewrite of it.**
It is said over every reply the database writes that is not one of the named refusals, and one of those replies is a table missing from the schema cache, which is a cache catching up with a migration and equally a table that has really gone.
So it says the press is worth making, which is true of both, and it deliberately stops short of saying the trouble passes, which is true of only one.
An earlier draft read _something is wrong at my end that should pass_ and was a plain lie against that second reading.

_just now_ is the whole of the difference from the heading under it, and it is carrying the one fact that separates the two cases.
The heading three lines down says the garden could not be opened; this one says it could not be opened yet.
Whether that reads as a difference at all on a phone held at arm's length is the question worth arguing with, and the alternative is a heading that shares no words with its neighbour at all.

The sentence keeps the first clause the case below it keeps, because that clause is true as a property rather than as reassurance: this is a read, it writes nothing, and a garden that could not be read is a garden standing perfectly well behind the screen.
It parts from that one in the second clause, which says another try is worth making rather than that waiting will not help.

**A second reading of this pair, from 13 September 2026.**
The reply the captain's build met reaches this case: a deployed database behind the repository's migrations, answering a Postgres `undefined_column` for a column one of them adds.
That condition ends when somebody deploys the migration and never because time passed, and the gardener was told the garden could not be opened _just now_ over a control saying **Try again**.
The sentence itself holds up, because it says the press is worth making and stops short of saying the trouble passes; the heading and the control together are what read as a promise of a wait.
The question is carried forward at ask 2 of `docs/design-requests/2026-09-13-a-failure-screen-is-never-a-dead-end.md` rather than answered here, and neither string is rewritten.

**An open question for later, recorded rather than answered.**
One of the shapes that reaches this case is a session the database would not take, and this client refreshes a session on its own, so on the ordinary occurrence the next press succeeds.
A token that never refreshes will sit on this case indefinitely, pressing a control that keeps failing, and the honest surface for that is an invitation to sign in again rather than another press.
Nothing here builds one: telling a token that will refresh from one that will not needs a second read of the session that this screen does not have, and the sentence that offers it is the design system's.

**Part of this landed sideways on 13 September 2026, and the rest of the ask stands.**
Signing out is now the floor under this screen, and it reaches the sign-in screen, so a gardener sitting on a token that will never refresh does have a way to sign in again.
What is still open is the sentence: nothing offers it, nothing says that is the move, and the control is worded as the way out of the product rather than as an invitation to sign in.
Telling the two tokens apart is still not something this screen can do.

### 3. `disagrees` — the database answered and the app cannot use the answer

- `I could not open your garden.`
- `Your garden is safe and nothing in it has changed. Something is wrong at my end, and trying again today will not put it right.`

The heading is _open_ rather than _reach_, because reaching is exactly what did happen.

The sentence does three jobs.
The first clause is the one the gardener actually needs and it is true as a property rather than as reassurance: this is a read, it writes nothing, and a garden that could not be read is a garden standing perfectly well behind the screen.
The second says whose fault it is, in the app's own voice, because a gardener who is not told will assume it is theirs — which is precisely what the old sentence told them.
The third is why there is no control, said out loud rather than left to be inferred from an absence.

_today_ is doing real work in that last clause and is the word most worth arguing with.
It is honest: a policy fixed on the hosted project clears this without the gardener doing anything, so _never_ would be a lie, and leaving it out would read as _never_.
But it also invites somebody to come back tomorrow and press a control that is not there.
**The system may want a different shape for that clause entirely**, and it is the one sentence here most likely to be rewritten.

It is a much narrower claim than it was, which is worth knowing before rewriting it.
Only the named reasons reach this case and every other reply the database writes moved to the case above, so what is left really is an answer about the request rather than about the moment it arrived.

### 4. `no_weather` — the garden was read and the sky was not

- `I could not check your weather.`
- `I have your garden. I could not reach the forecast, so there is no plan over it yet. I will try again when you are back in range.`

The narrowest of them and the one that says most, because most of what the gardener wanted did happen.
It keeps the control and it keeps _back in range_, because a forecast is fetched over the network and being back in range really is what fetches it.

That phrase is the tell the whole change turns on, and it is tested as one rather than as a list of case names: a case the gardener cannot clear by waiting must not be told that waiting clears it.

## What is not in scope

Making fewer reads fail.
This is about what the gardener is told when one does.

The read itself, its four calls, its timeouts and its ordering are all unchanged, and so is the number of round trips it makes.
