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
So `0034` is behind a migration that will not run, and the gap is filed as `trellis-development-schema-behind-invisibly`.

**So the app is correct against an un-migrated project by construction, not by anybody remembering to migrate first.**
On a project still carrying `0002`'s `unit_system NOT NULL DEFAULT 'metric'` and `0009`'s `temperature_unit NOT NULL DEFAULT 'celsius'`, every profile row reads exactly metric and Celsius.
Read as a choice, that pair draws metric over the imperial every gardener in the United States and Canada has been reading, on the first launch of any build carrying this change and with no press behind it, which is the direct inverse of the requirement not to make existing gardeners worse on the way past.
`PRE_MIGRATION_COLUMN_DEFAULTS` in `apps/app/src/unit-preferences.ts` is therefore the guard: a row reading exactly that pair is nobody having answered, so the store takes the seed path and the gardener's own choice stands and is written up.
Nothing detects the migration state, nothing queries the schema and there is no flag, because a build that behaves differently depending on which project it happens to be pointed at is the same hazard one layer along.

The cost is real and is the trade the captain accepted on 22 August 2026.
A gardener who genuinely chose metric and Celsius cannot be told apart from an account nobody has asked.
Their choice is seeded back up from this handset's copy rather than read back off the account, so it stands on the phone they answered on, and a phone that has never seen it opens on the region default instead.
That is one gardener in one narrow case against every imperial gardener being converted on first launch.
The guard goes when `0034` lands.

Everything below is proved against those migrations applied to an in-process PostgreSQL, which is the same SQL Supabase would run.

## The production schedules are still stood down

Untouched.
`hourlySchedulesRunIn` still stands both hourly crons down when `VERCEL_ENV` is `production`, per the captain's decision of 19 August 2026, and the frost interrupt is raised inside the daily pass so it goes with them.

That means this could not be confirmed by receiving a real notification, so it is proved where the server composes the message instead.

## What proves it

`apps/engine/src/notify/the-units-a-gardener-chose.test.ts` is the one that matters, and nothing in it is a mock.
The migrations are the real ones; `set_unit_preferences` is the function the phone calls, made as the signed-in role; `readDigestSubscribers` is the engine's own reader over the PostgREST stand-in beside it; and `composeFrostInterrupt` writes the sentence that would be sent.

Three gardeners, one frost night at minus one:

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
  The un-migrated project is driven through the real reader rather than a stand-in answer, so the guard and the store are proved as one path.
- `packages/domain/src/units.test.ts` covers `unitPreferencesOf`, including each half falling back independently.
- `apps/app/src/unit-preferences.test.ts` covers reading the account row, including the half-answered row and the row still holding the columns' own defaults.
- `apps/app/src/screens/you-screen.test.tsx` and `apps/app/src/you/copy.test.ts` cover the failure card and its sentence.

`pnpm shots app --surface you` in both palettes comes back byte-identical to the checked-in baseline, so the screen at rest is unchanged.
`apps/app/src/unit-preferences-account.harness.ts` is the stand-in that keeps it that way: the session the web route seeds is a stub the real project would refuse, so a browser capture answers nothing and writes nothing rather than making an unauthenticated call against a real project on every run.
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

**A row changed and changed straight back inside one round trip.**
Both vocabularies hold two values, so that is two taps on one row.
The first write was already in flight and its result was thrown away, so the account kept the discarded answer while the screen showed the settled one, and the next launch drew the account's over the gardener.
A write that lands is now recorded whether or not a later press superseded it, so the store sees the account disagreeing with the screen and writes the answer that stands.
Serialising these writes behind one boundary is the better answer and is filed on its own as `trellis-account-setting-writes-need-one-boundary`, covering this store and `you/use-reach.ts` together, because that hole predates this branch.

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

The two account-held settings on that screen, the daily message and its delivery hour, were already on the account and already have a write path.

**The units were the only one of this kind.**
That is worth saying plainly, because the audit found the shape once and one bug of this kind usually has siblings; here it does not.

## What I did not do

The audit's findings 2, 3 and 4 are untouched: the weekly time budget still has no row, the three notification channels are still named in machine identifiers, and nothing is sent in production.
Each is its own slice and each is named in the audit's recommendation.
