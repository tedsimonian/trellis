# A garden read that is our fault

Recorded 2 September 2026, while building the second half of the sign-in defect of 1 September.

On 1 September the captain signed in on a fresh install and was told the garden could not be reached and to try again when they were closer to the location.
The phone was never out of range: it had signed in against that same server seconds earlier, and the read that failed finished in 491 ms.
The cause was a database policy and is fixed and landed.

This is the other thing that investigation found, which the fix to the policy does not touch.
The read has always worked out exactly why it could not answer, and the screen has always been told only that it could not.
So one sentence stood for every way this read can fail, it blamed the gardener for most of them, and the one control on it could never clear four of the five.

## What was wrong, in three parts

**One sentence for every fault.**
`restoreGarden` computes a precise reason and the hook handed the screen only the kind, so every one of the five arrived as the same sentence.
The log was no better placed: it carried the reason, which is prose written by whatever refused, and nothing in the line said which kind of failure that prose was about.

**The sentence blames the gardener.**
_Try again when you are closer to the location_ is a true statement about a phone out of range and a false one about a database that refused the read, about rows this build cannot parse, and about a read that succeeded and answered with nothing.

**The control cannot work.**
Pressing it re-runs the same read against the same state.
Where the state is a policy on a hosted project there is no number of presses that clears it, and the gardener has no way to know that.

## What is built

Five faults, named where they happen, folded onto three cases, which is what a gardener reads.
`apps/app/src/garden/read-failure.ts` is the whole of it, in `apps/app/src/missing-answer.ts`'s own shape: a list is the declaration, the union is read off it, and every table is a `Record` over it, so a sixth fault is a compile failure until somebody has said which case it reads as.

| Fault             | What it is                                                         | Case          |
| ----------------- | ------------------------------------------------------------------ | ------------- |
| `never_delivered` | The read stopped in front of the database                          | `unreachable` |
| `refused`         | The database answered and would not do the read                    | `disagrees`   |
| `unreadable`      | Rows came back that this build cannot turn into a garden           | `disagrees`   |
| `nothing_there`   | A read succeeded and answered with none of the rows a garden needs | `disagrees`   |
| `no_forecast`     | The garden was read and the sky could not be                       | `no_weather`  |

Five rather than six, and the collapse is deliberate.
A dropped request and a request that ran out of time come back from this client in one shape, at status 0 with an empty code, because `PostgrestBuilder` catches both and answers a reply of its own.
Declaring two faults where the wire carries one would be declaring a fault nothing can produce, and both read as the same case anyway.

`refused` is every reply the database itself wrote, which includes a 403 carrying `42501` for a grant or a policy that will not let this gardener read a table, and a 401 carrying `PGRST301` for a session it would not take.
Both of those reach `disagrees` and neither draws a control, because pressing again re-runs the same read against the same refusal.
`never_delivered` is what is left, which is a reply no database wrote: the one this client answers with at status 0 and an empty code, and a gateway's own page, which carries a status and no code because its body is not PostgREST's error shape.

`nothing_there` is the captain's own fault of 1 September: `climate_cells` answered HTTP 200 with nought rows and no error at all, which is what a table with row level security on and no policy behind it does.
A grant or a policy that answers with a refusal rather than with silence is the same class of cause landing on `refused` instead, which is why that one has to reach `disagrees` too.

## Nothing new is drawn

`FailureCard` in `apps/app/src/ui/statements.tsx` already takes a hue, already carries at most one action and already draws a card with none.
No component, no token and no colour is added.
The screen holds no rule: which sentence, which hue and whether there is a control are all read off the case.

## Departure 1: one of the three carries no control at all

Every other failure this product draws offers an action.
`disagrees` offers none.

That is the rule `apps/app/src/notice.ts` already keeps, said about a read: a refused answer "carries no action at all ... so there is nothing to try again", because something else has already settled it.
Here the database has answered and the app cannot use the answer, so the gardener is not the one who can put it right and must not be asked to try.
A control that cannot work is worse than no control, because it turns a dead end somebody could walk away from into an invitation to keep pressing.

The control is **absent** rather than shut.
`text.disabled` means a control the gardener could open, and this one could never work, so drawing it greyed would say the wrong thing twice and put the reason into ink reserved for text nobody has to read.

**This is settled rather than open**, and it is recorded here because it is a departure the system should know it now has.

## Departure 2: the hue, which is the one open question

All three take the rust of a failure today, which is what `component-states.html` rules a failure in and what the four garden absences in `missing-answer.ts` already take.

`disagrees` is the one with a case to answer.
The slate of the unconfirmed status already carries a reading in this product: `timeline-task-detail.html` settled it for the day moving on from a job, on the ground that the four garden absences are the app admitting it cannot show something and take the rust, while a day moving on is time passing rather than anything going wrong.

`disagrees` sits on the wrong side of that line for the rust and on the wrong side of it for the slate as well.
It is not the gardener's garden being out of reach, and it is not time passing.
It is the product being broken, which is a third thing neither hue was chosen for.

**What the system is being asked:** whether a failure that is ours rather than the gardener's has a hue of its own, or takes the rust with the other absences, or takes the slate.
`FailureHue` is already a two-value axis and `HUE_BY_CASE` is a table, so settling it is one value in one place.

## The three pairs of sentences

All six strings live in `apps/app/src/garden/copy.ts`, which is in the gardener-prose gate in `eslint.config.mjs`, so they are already held to the folk-measure and hardcoded-unit vocabularies, to the three words `voice-rules.html` bans, and to `renderRule.cardBodyMaxChars`.
They are proposals rather than settled copy.

### 1. `unreachable` — the phone really is out of range

- `I could not reach your garden.`
- `Everything in it is still there. I will try again when you are back in range.`

Unchanged, both of them.
This pair was never wrong: it is a true statement about this case, and coming back into range really is what fixes it.
What was wrong is that it was said about the other four faults as well.

### 2. `disagrees` — the database answered and the app cannot use the answer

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

### 3. `no_weather` — the garden was read and the sky was not

- `I could not check your weather.`
- `I have your garden. I could not reach the forecast, so there is no plan over it yet. I will try again when you are back in range.`

The narrowest of the three and the one that says most, because most of what the gardener wanted did happen.
It keeps the control and it keeps _back in range_, because a forecast is fetched over the network and being back in range really is what fetches it.

That phrase is the tell the whole change turns on, and it is tested as one rather than as a list of case names: a case the gardener cannot clear by waiting must not be told that waiting clears it.

## What is not in scope

Making fewer reads fail.
This is about what the gardener is told when one does.

The read itself, its four calls, its timeouts and its ordering are all unchanged, and so is the number of round trips it makes.
