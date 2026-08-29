# The units a gardener chooses now reach the account

22 August 2026.
Branch `fm/trellis-units-never-reach-the-server`, based on `origin/develop` at `ea0295b`.

## What was wrong

Finding 1 of the settings audit, reproduced here before anything was changed.

The You tab's **Measurements** and **Temperature** rows wrote to one device key and to nothing else.
The server renders every notification and every sentence it stores on a task from `profiles.length_unit_system` and `profiles.temperature_unit`.
Those two columns had never been written by anything, so they held their own defaults for every account that has ever existed.

A run against the real migrations in an in-process PostgreSQL, with `ensure_profile` called the way sign-in calls it:

```
phone units    : {"length":"imperial","temperature":"fahrenheit"}
account default: {"length":"metric","temperature":"celsius"}
interrupt sent : Frost tonight, low of -1°C
interrupt owed : Frost tonight, low of 30°F
```

The design system's copy rule 6 for that exact message is that the interrupt says the number, because a beginner does not know what a frost warning means for a tomato seedling and a negative number is something they act on.
The number arrived in a scale the gardener does not read.

Second cost of the same gap: `UNIT_PREFERENCES_KEY` is a `gardener` key, so `performSignOut` cleared it.
Signing out erased the choice.

## What I chose, and why

**The account is the single source of truth. The device keeps a copy of it, and the copy is never the answer.**

The alternative was to leave the device as the store and sync a copy upward.
That fixes this instance and leaves the shape that caused it: a gardener answer whose durable home is one handset.
The brief asked for the shape that makes the sign-out bug impossible, and only this one does, because the value the next sign-in reads is the account's.

The device copy stays for one reason, and it is not convenience.
The app is offline-capable by design: the season, the answer log and the garden identities all live on the device, and every sentence the app draws is rendered in the gardener's units at draw time.
A store that could only answer over the network would draw a whole garden in the wrong scale whenever a phone had no signal, which is the same defect in a different trigger.
So the copy is read first and drawn from, the account is asked second, and the account's answer replaces it and is written back to the copy.

That makes the rule easy to state and hard to get wrong later: **the account holds the answer, the device holds a copy, and a copy is never promoted.**
When the copy and the account disagree, the account wins.
The one thing that outranks it is a press the gardener has made since the app opened: they answered the row after reading it, and the write is already carrying their answer up, so a slow read landing afterwards must not put it back.
When the account cannot be reached, the copy is drawn and no seed is written, because the phone cannot tell an account that answered something else from one that answered nothing.
A press is not a seed and is sent anyway; see "Three states a press used to go quiet in".

## The seed, and existing accounts

Migration 0009 wrote down what this slice had to do: _"the slice that starts reading them has to seed them from the same rule the phone uses."_

The columns were `NOT NULL` with defaults of `metric` and `celsius`, which made a default indistinguishable from a choice.
That ambiguity is exactly what stops a seed being written once: a phone that cannot tell the two apart either rewrites the account on every launch, which erases a choice, or never writes anything, which is what it did.

So the columns become nullable and lose their defaults, and null means nobody has answered.
`unitPreferencesOf(length, temperature)` in `packages/domain/src/units.ts` is the one place a null half is filled in, with the unit the figure is stored in.
An account nobody has answered for therefore reads exactly as it read before any of this, which is the requirement not to make existing gardeners worse.

The seed itself is the phone's own `defaultUnitPreferences(country)` value, written up the first time the store reads an account that has said nothing.
That is the value the gardener has been reading since their first screen, so nothing they see changes.
The country rule is not restated in SQL: it has one home, and a second copy in a migration is the place least able to keep up when the amendment moves.

The migration clears the two columns on every existing row.
That is not discarding an answer.
No migration in the directory has ever contained an `UPDATE` naming either column, `authenticated` holds no `UPDATE` privilege on `profiles` at all, and the three `SECURITY DEFINER` functions that can write the table touch neither.
Every value in those columns today is a default, and setting them to null writes down what the row already meant.

## The migration is written and not applied

`supabase/migrations/0035_the_units_a_gardener_chose.sql`.
**It has not been applied to any hosted project.**
Applying it needs the captain's explicit word, which has not been given.

What it does, in three parts:

1. Drops `NOT NULL` and the column default from `profiles.length_unit_system` and `profiles.temperature_unit`, so a row can say that nobody has answered.
2. Sets both columns to null on every existing row, for the reason above.
3. Adds `set_unit_preferences(unit_system, temperature_unit)`, a `SECURITY DEFINER` function on the same shape as `set_digest_preference`: the profile comes from the session, the search path is pinned, both settings go in one call, and neither argument may be null.
   `REVOKE ALL ... FROM PUBLIC`, then `GRANT EXECUTE ... TO authenticated`.

**It cannot be applied yet, and that is a second problem rather than a pending decision.**
`0033` fails against the development project, because `0001_enums.sql` is generated and rewritten in place and that project recorded it as applied before the type `0033` alters existed.
So `0035` is behind a migration that will not run, and the gap is filed as `trellis-development-schema-behind-invisibly`.

**The engine goes first, and it is the one ordering that matters.**
Deploy the engine carrying this branch to an environment, then apply `0035` to that environment, never the other way round.
Part 2 above nulls both columns on every existing row, and an engine built before this branch reads `profiles` through a schema that has not learned `nullable` yet: `profileRowSchema` in `apps/engine/src/rows.ts` and `digestRowSchema` in `apps/engine/src/read/reach.ts`, each of them parsed by `readRows` in `apps/engine/src/supabase.ts`, which throws on a row it does not recognise.
So an older deployment reading a migrated project dies on its first read of `profiles`: `readSpaceState` throws and the pass dies for every garden, and `readDigestSubscribers` throws and the digest cron dies beside it.
That is the failure AGENTS.md already records twice, with the migration ahead of the code this time rather than behind it.
Nothing enforces the order, because `pnpm db:migrate --environment <name>` is a deliberate act with no check on the deployed code in front of it and production is deployed by hand, so the rule is written down where that command is, in `tools/db-migrate/README.md`, and this is the detail behind it.

**And one thing has to be checked by hand on the first environment `0035` reaches.**
Confirm that PostgREST resolves `set_unit_preferences` by argument name and passes SQL null through, so what answers `accountCarriesUnits` is the function's own `RAISE EXCEPTION` rather than `PGRST202`.
That is standard PostgREST behaviour and almost certainly what happens, and it is also the one link the whole slice is switched on by.
If it answered `PGRST202` instead, `schemaHasNoUnitWritePath` would report true on a migrated project, the store would stay device-authoritative for ever, and the server would go on rendering notifications from columns nothing had written, with nothing failing anywhere and every test still green.
No offline test can close it: `probeUnitPreferences` in `packages/db/src/probes.ts` exercises the refusal as direct SQL against PGlite rather than over HTTP, `apps/app/src/unit-preferences-account.test.ts` stands in for the client's reply, and `apps/engine/src/read/postgrest-over-pglite.test-helper.ts` implements no `rpc` at all.
It sits here rather than anywhere else because it and the ordering above are the two things a person has to do by hand, and one of them being findable while the other is not is how the second gets missed.

**So the app is correct against an un-migrated project by construction, not by anybody remembering to migrate first, and one condition is the whole of it.**
That construction has one case outside it, and the captain has taken it as a confirm-or-reverse rather than a defect: see "A press made with no signal" below.

The rule, in the captain's words on 23 August 2026: if the account schema does not carry the unit columns, the device copy is authoritative, so reads come from the device, writes go to the device, nothing is written to the account and nothing is seeded from the account.
If it does carry them, the account is authoritative exactly as the rest of this report describes.

That one condition answers both halves of the problem.
The write path is `set_unit_preferences`, which `0035` creates and nothing else does, so on a project without it every press would end on the failure card and two rows that worked before this change would stop working at all.
The read side is the other half: those columns still carry `0002`'s `metric` and `0009`'s `celsius` as NOT NULL defaults there, so every row reads metric and Celsius, and drawing that would put metric over the imperial every gardener in the United States and Canada has been reading, on the first launch and with no press behind it.
Under the rule neither happens, because on such a project the row is never read and the write is never attempted.

**Asking writes nothing.**
`accountCarriesUnits` in `apps/app/src/unit-preferences-account.ts` calls the write path with a null half.
The function raises on a null half before it reaches its UPDATE, which `probeUnitPreferences` already holds against the real migrations, so the mechanism rests on a behaviour under test rather than on a hope.
A schema that carries the function refuses; a schema that does not answers `PGRST202`.
It is asked once a launch, held beside the account's own answer and written to no device key, because it is a fact about the schema the app is talking to now and a stale yes is the split brain this slice exists to remove.

**Only the function's own answer may answer it at all.**
The Supabase client is built without `throwOnError`, so it does not reject on a dropped request: it catches the transport failure and answers a reply of its own at status 0, carrying an error whose code is the empty string.
Reading the code alone therefore took a question the server never received for one it declined, and reported a write path nothing had seen.
That is this whole defect back through the other door, and it needs one dropped request rather than an un-run migration: the row is then read, and on an un-migrated project what it answers is the two column defaults rather than anybody's choice, so a gardener in the United States is converted to metric and Celsius and their device copy is rewritten to match.
So `askingWasAnswered` is read before the code is, and it asks a positive question rather than naming replies to refuse.
Two shapes are the function answering: a call that carried no error at all, and a 4xx refusal carrying a code, which is the function's own `P0001` at 400 and PostgREST's `PGRST202` at 404.
Everything else raises, which puts the account out of reach and leaves the copy standing.

The test is positive because the replies to refuse cannot be enumerated, and each attempt to enumerate them missed one.
A refused session was the first: an expired token answers `PGRST301` at 401 and a forbidden one `42501` at 403, both real codes on replies that stopped at the door rather than reaching the function, so a code comparison gets those wrong rather than missing them.
A 5xx was the next, and it is the one that made a list untenable.
`PGRST003` is a pooled connection timing out and `PGRST002` is the schema cache not loaded, both at 503 and both carrying a real code, so PostgREST's own connection layer says "I cannot see the schema" in exactly the shape the function would say "the schema does not hold this".
Under a deny-list one exhausted pool on an un-migrated project was enough to report a write path, read the row and convert the gardener.
The status is what tells them apart, so the range a request that reached the function is refused in is what the test names, and the door's own two statuses come out of it.

**The reason behind both failures goes to the log.**
The card a gardener reads carries no code, which is `component-states.html`'s rule, so `apps/app/src/log.ts` is the only place the reason survives at all.
Without it somebody reads "I could not save that" and nobody, maintainer included, can tell a refused connection from a refused session from the schema.
Both swallowing points are closed: the account read's catch, and the write's rejection handler, each logging on its way out rather than at the call site.
`you/use-reach.ts` has the same gap and is deliberately left alone, because the shared write boundary covering both call sites is filed as `trellis-account-setting-writes-need-one-boundary` and a settings sibling is not reworked on a branch already through review.

**A missing function may be degraded on and a network failure may not.**
That is not a softening of the earlier decision that a press which failed to reach the network must show the failure card rather than keep a provisional value; it is the same distinction stated from the other side.
A network failure is temporary and undetectable from the response, so degrading on it would be a guess.
A missing function is deterministic, detectable and a statement about the schema rather than about the connection.
So `schemaHasNoUnitWritePath` matches that one code and nothing else, and a refused connection, a timeout, an expired session and a question that could not be put at all keep the failure card, the roll-back and `saveFailed`.

**One thing has to be removed when `0035` lands, and it is the asking call itself.**
The condition is the schema, so the day the migration is applied `accountCarriesUnits` answers yes and every branch below it goes cold on its own.
Below the condition there is nothing to undo: no value guard to delete, no flag to unset, and nothing deferred to a ticket that a mechanism should have answered.

The probe above those branches does not go cold, and the earlier draft of this report was wrong to say so.
`accountCarriesUnits` calls the write path with a null half on every mount of `AccountProvider`, and on a migrated project the function reaches its own `RAISE EXCEPTION` every time.
So each launch costs one extra round trip, serialised ahead of `readUnitPreferences` in `askAccount`, and writes one `P0001` at 400 into that project's Postgres and PostgREST logs.
It cannot be retired on this branch: until `0035` is applied in every environment the app can reach, the probe is the only thing standing between an imperial gardener and the metric defaults `0002` and `0009` left in the row.
Retiring it is `trellis-units-probe-outlives-its-purpose`, which is filed, blocked by this task, and carries the whole mechanism.

**That was redeemed on 29 August 2026 and the probe is gone.**
Production took the 25 migrations it was behind by that day, so `pnpm db:drift` reports both hosted projects level at 45 and production holding every one of the 1518 facts the migrations state.
`accountCarriesUnits` went with the round trip and the `P0001`, and so did `schemaHasNoUnitWritePath` and the branches under it.
What answers a real failure is untouched: `askingWasAnswered` and its positive test still stand, so a refused session, a refused connection and a 5xx are the account being out of reach rather than a schema without the function, and `PGRST202` is still the account answering, which draws the card and leaves the press owed.
The read is the one residual and it is stated rather than closed: a project that has never taken `0035` still carries `0002`'s `metric` and `0009`'s `celsius`, and `pnpm db:drift` is what says whether a project is behind.
Every paragraph above this line is the state of 22 and 23 August 2026 and is kept as the record of it.

The earlier value guard, which read a metric and Celsius row as nobody having answered, is gone with this.
It was a second guard for the same problem, and it carried a cost this rule does not: after `0035` landed it would have made a second handset seed the region default over a genuine metric choice, and the first phone would then have read that back as an answer, so the choice would have been lost everywhere and the engine would have started sending Fahrenheit to a gardener who chose Celsius.
Under the schema rule that cannot happen, because on an un-migrated project nothing seeds from the account at all, and on a migrated one a metric and Celsius row is an ordinary answer again.

Everything below is proved against those migrations applied to an in-process PostgreSQL, which is the same SQL Supabase would run.

## The production schedules are still stood down

Untouched.
`hourlySchedulesRunIn` still stands both hourly crons down when `VERCEL_ENV` is `production`, per the captain's decision of 19 August 2026, and the frost interrupt is raised inside the daily pass so it goes with them.

That means this could not be confirmed by receiving a real notification, so it is proved where the server composes the message instead.

## What proves it

`apps/engine/src/notify/the-units-a-gardener-chose.test.ts` is the one that matters, and nothing in it is a mock.
The migrations are the real ones; `set_unit_preferences` is the function the phone calls, made as the signed-in role; the readers are the engine's own over the PostgREST stand-in beside them; and `composeFrostInterrupt` writes the sentence that would be sent.

**It has two halves, and each proves a different reader.**
The pass half is the production path: `create_garden` gives each gardener a garden, `readSpaceState` reads it as `trellis_app`, `unitsFrom` in `apps/engine/src/pipeline/assemble.ts` turns that profile row into the two units, and `pass.ts` hands exactly those to `composeFrostInterrupt`.
That is the path the defect travelled, so a mapping that read the wrong column, took the two halves the wrong way round, or skipped `unitPreferencesOf` and let a null through fails it.
It was missing until 23 August 2026, and without it the mapping was held up by the compiler alone.

The digest half proves `readDigestSubscribers`, which carries the same two columns on `DigestSubscriber.units`.
**Nothing in production reads that field today**: `apps/engine/src/functions/daily-digest.ts` calls `composeDigest` without units, and `input.units` is consumed only in `apps/engine/src/notify/interrupt.ts`.
The digest is what will read it, when the daily message states a figure, so the field stays and is held right rather than deleted and rebuilt later.

Three gardeners, one frost night at minus one, on both halves:

| The account says     | The interrupt says           |
| -------------------- | ---------------------------- |
| imperial, fahrenheit | `Frost tonight, low of 30°F` |
| metric, celsius      | `Frost tonight, low of -1°C` |
| nothing at all       | `Frost tonight, low of -1°C` |

Both scales are stated, so a change that satisfied one by writing it in would fail the other.
The third row is the requirement that an unanswered account behaves exactly as it does today.

The same file reads the account back and asserts that it holds `imperial`/`fahrenheit` after the gardener answered, which is what a sign-out cannot take away, and that it holds two nulls for a gardener nobody has asked.

Beside it:

- `packages/db/src/probes.ts` gains `probeUnitPreferences`, run by `pnpm db:verify`: the anonymous caller is refused, a call answering nothing is refused, the phone cannot write the column directly, a stranger's call leaves the row alone, and a fresh account says nothing.
- `apps/app/src/use-unit-preferences.test.tsx` covers the store: the seed onto an account that has said nothing, an account that could not be reached being left alone, an account that already holds an answer being drawn rather than overwritten, a change going up, a failed change going back, and a press that beat the account's own read not being overruled by it.
  It covers the three silent presses too, each driven the way a gardener reaches it: a press with the account out of reach ending on the card with nothing written to the device, a press refused while the account still says nothing setting the card after a seed that failed quietly before it, and one row pressed twice inside one round trip ending with the account holding what the gardener settled on.
  It covers the device copy keeping up with that: two rows pressed inside one round trip start a write each, so every landing after the first is disarmed, and the copy ends holding the settled answer rather than the value the handset opened with.
  It covers the account having nowhere to put the answer too: the device becomes the answer and both rows go on working, the account's own row is never read and never drawn over the copy, and both ways of failing to reach the account are told apart from it, a refused write still ending on the card and a dropped asking call leaving the copy standing with the row unread.
- `packages/domain/src/units.test.ts` covers `unitPreferencesOf`, including each half falling back independently.
- `apps/app/src/unit-preferences.test.ts` covers reading the account row, including the half-answered row, and the two rules the asking call rests on: `schemaHasNoUnitWritePath`, held to the one code and never to the message, and `askingWasAnswered`, held to refuse a reply the client wrote itself, a session stopped at the door and PostgREST's own connection layer answering in front of the schema.
- `apps/app/src/unit-preferences-account.test.ts` covers the edge over the shapes the Supabase client really answers with: a dropped request, a gateway's own page, an exhausted pool at `PGRST003` and an unloaded schema cache at `PGRST002` all raise, `PGRST202` says the account has nowhere to put the units, and the function's own refusal of the null half says it does.
- `apps/app/src/screens/you-screen.test.tsx` and `apps/app/src/you/copy.test.ts` cover the failure card and its sentence.

`pnpm shots app --surface you` in both palettes comes back byte-identical to the checked-in baseline, so the screen at rest is unchanged.
`apps/app/src/unit-preferences-account.harness.ts` is the stand-in that keeps it that way: the session the web route seeds is a stub the real project would refuse, so all three calls answer nothing rather than making an unauthenticated call against a real project on every run.
Asking whether the account carries the units answers nothing there as well, which the store reads as an account it could not reach rather than as a schema without the columns, so the picture is the one the baseline holds.
A device capture still delegates, which is the rule `you/reach-account.harness.ts` already sets.

Repo-wide, the way CI runs them: `pnpm typecheck`, `pnpm lint`, `pnpm format`, `pnpm enums:check`, `pnpm design:check`, `pnpm seed:check`, `pnpm test` (336 files, 4739 tests) and `pnpm db:verify` (277 probes) all pass.

## The failure state

An account setting can fail in a way a device setting cannot, and `use-unit-preferences.ts` said so in writing before this slice existed: _"losing an account setting silently is a different matter from losing a device one."_

So the store follows the shape `you/use-reach.ts` already has.
A change that did not land puts both rows back where the account still holds them, and the failure card goes above the group.
`component-surfaces.html` states that rule for this screen and draws the sentence shape: the card sits above the answers rather than under them because those answers are the retry it offers, it carries no control of its own, and it states what could not be done and what is still true.
The heading is the existing `FAILED_HEADING`; the sentence is the card's own construction with this screen's answer in it.

A failed seed is deliberately not that.
The gardener pressed nothing, so nothing moves on the screen and nothing is said, and the next launch asks again.

### Three states a press used to go quiet in

Review of the same day found the first shape dropping a press in silence three ways, and the captain ruled on all three.

**A press made where the account could not be reached.**
The read failing left nothing to compare a press against, so no write was attempted, nothing reached the device, and no card was drawn.
A garden is a place with no signal in it, so this is the ordinary case rather than the unlucky one.
The press is now sent whether or not the read landed, and a send that does not land ends on the failure card with the rows back where this handset's copy has them.
Not a provisional value on the device, which would put back the split brain this slice exists to remove, and not undrawn rows either, because hiding the control is a worse answer than saying the change did not land.

**A press refused while the account still said nothing.**
The rejection handler read the absence of a held answer as "this was a seed nobody asked for", but that is equally true of a real change refused before the account had ever been written.
So a change the gardener made failed with no card and no roll-back, and the next launch reverted it.
It now reads `answered`, which is the signal that actually tells a press from a seed, and the roll-back alone is gated on there being something held to go back to.

**One row changed and changed straight back inside one round trip.**
Both vocabularies hold two values, so that is two taps on one row.
The first write was already in flight and its result was thrown away, so the account kept the discarded answer while the screen showed the settled one, and the next launch drew the account's over the gardener.
A write that lands is now recorded whether or not a later press superseded it, so the store sees the account disagreeing with the screen and writes the answer that stands.

**That one row is what is closed, and two rows pressed in separate ticks is not.**
The same-row case is closed because the second press leaves nothing owed, so a second write never starts and only one is ever in the air.
Pressing Measurements and then Temperature moves the answer to a third value, which is still owed, so a second write does start while the first is in flight; the recording settles them whenever the answers come back in the order the account applied them, and does not where the two are applied out of order and answered in the order they were sent.

**The cost of that is wider than which value the account settles on, and this report understated it in an earlier draft.**
The later write can fail while the earlier one lands.
The rejection puts both rows back to what was last recorded, which is past the answer the account really took, so the screen rolls back over a change that did land.
The device copy then follows the account onto that same answer, which is one the gardener had already pressed past, so the screen and the copy disagree until a launch that reads the account.
And the card over the rows could only speak for the account by guessing, which is why it does not: `couldNotSaveUnitsSentence` in `apps/app/src/you/copy.ts` names what the two rows read and stops there, where its two sibling sentences on the same screen go on to say _and nothing has changed_.
Serialising these writes behind one boundary is what closes all of it, and it is filed on its own as `trellis-account-setting-writes-need-one-boundary`, covering this store and `you/use-reach.ts` together, because that hole predates this branch.

### A press made with no signal, on a project that could not have kept it

**The un-migrated project is correct by construction with signal, and this is the case outside that construction.**
Recorded here rather than fixed, because the captain has taken it as a confirm-or-reverse and filed it as `trellis-units-offline-press-has-nowhere-to-go`; it does not hold this branch.

With signal on an un-migrated project the condition answers no, the store is device-authoritative, and a press is stored on the device exactly as it was before this branch.
With no signal the question cannot be put at all, so the app cannot tell an un-migrated project from a migrated one.
The press is therefore sent, because a press is never dropped in silence, the send cannot land, and the rows go back under the failure card with nothing written to the device.
So until `0035` is applied everywhere, changing units in a garden with no signal is a regression against the behaviour before this branch, and it buys nothing: the account on that project could not have held the answer either way.

It follows from two rules that are both correct on their own.
A press is never dropped in silence, which is the captain's ruling above, and a value kept on the device while the account may hold another is the split brain this whole slice removes.
Keeping the press locally is what the ticket has to weigh, and it is a decision about which of those two rules gives way rather than a defect to patch here.

**Settled 23 August 2026 and built on 29 August: the press is queued.**
Neither rule gives way. The press is kept under `trellis.unit-press.v1` and offered to the account again when signal comes back and when the app returns to the gardener's hand, so it is never dropped and it is never a second answer beside the account's. AGENTS.md carries the whole of it under "A press made with no signal is kept and sent when signal comes back".

## Siblings on the same screen

I checked every setting the You tab holds against the same question: is it filed as device state when the server needs it?

`apps/app/src/device-keys.ts` is a closed registry, so the check is exhaustive rather than sampled.

| Key                            | Owner    | Does the server need it?                                                                                                                                                               |
| ------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trellis.unit-preferences.v1`  | gardener | **Yes, and this is the defect.** Now a copy of two account columns.                                                                                                                    |
| `trellis.theme-choice.v1`      | handset  | No. Nothing in `profiles` records a theme, and the palette is decided by measured light rather than by taste, so the choice is an override of this phone's behaviour. Correctly filed. |
| `trellis.season.v2`            | gardener | No. Derived from the engine's own output.                                                                                                                                              |
| `trellis.answers.v2`           | gardener | Already reaches it, through the outbox in `apps/app/src/record/`.                                                                                                                      |
| `trellis.outbox.v1`            | gardener | Bookkeeping for that outbox.                                                                                                                                                           |
| `trellis.garden-identities.v2` | gardener | A cache of rows the database already holds.                                                                                                                                            |
| `trellis.measured-cells.v1`    | gardener | Already reaches it, through the catch-up write for a garden that has not reached the account yet.                                                                                      |
| `trellis.bright-light.v1`      | handset  | No. It says whether the light falling on this handset may take the palette off the setting above it, so it is a fact about this phone and not about the gardener. Correctly filed.     |

The two account-held settings on that screen, the daily message and its delivery hour, were already on the account and already have a write path.

**The units were the only one of this kind.**
That is worth saying plainly, because the audit found the shape once and one bug of this kind usually has siblings; here it does not.

## What I did not do

The audit's finding 4 is untouched: nothing is sent in production, because both hourly crons are stood down there.
Its findings 2 and 3 were already answered before this branch was cut, so nothing here was owed them: `apps/app/src/screens/you-screen.tsx` draws the weekly time budget row with `supabase/migrations/0034_a_week_can_be_changed.sql` behind it, and `apps/app/src/notify/copy.ts` names the three notification channels in words.
Each remaining slice is its own, and each is named in the audit's recommendation.
