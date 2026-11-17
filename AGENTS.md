# Trellis

Trellis tells a gardener what to do in their garden today. It derives a climate
cell from a thirty-year weather archive, plans a season of tasks from curated
crop records, and releases them a few at a time against the time the gardener
said they have. Read `GLOSSARY.md` first: it holds the words this codebase uses
in a way you would not guess.

## Where things are

`pnpm-workspace.yaml` names the workspace globs and `package.json` lists every
command. `TIERS.md` is generated: every workspace in `apps/` and `packages/`
with its tier and its dependencies, and `generate:check` fails when it drifts.
Nothing here copies a list, because a copy goes stale and nothing tells you.

Each workspace has a README saying what it holds and how to run it. Read the
workspace README before the workspace.

`data/` holds the inputs, and is hand-written unless a command writes it.
`generate:check` catches a hand edit under `data/climate`, `data/enums` and
`data/crops`, but nothing checks `data/fixtures/weather`, which `weather:record`
writes.

`decisions/` holds the numbered decision records: what was chosen, and what it
rules out. It takes no new record. A record is a snapshot of what was true when
it was written, so the file paths in one are never updated when a file moves.

`research/` holds the evidence a curated figure rests on. A file there is
written for a research ticket and kept because a decision record points at it.

## The gate

`pnpm gate` is the whole check, in the order `package.json` gives. The
no-mistakes pipeline runs `pnpm run gate:checks`, which is the gate without
`lint` and `format`, since it runs those as its own steps. About a minute and
a half. Run it before you push, because CI does not:
`.github/workflows/ci.yml` lists the same checks again as its own steps, so a step added to the gate script and not there never runs. CI starts
only by hand, once a set of features is ready, so run the gate on `main` after
a merge too: `decisions/0081`.

`pnpm run audit:check` fails only on findings a change introduces.
`decisions/0004` has what it holds and what it does not, and `decisions/0007`
says why it reads a rename-detected diff rather than calling `fallow audit`
straight.

## How work moves

Every session works in a treehouse worktree: `treehouse get --lease`, copy
`.env` in by hand (treehouse does not), `treehouse return <path>` at the end.

Every branch ships through no-mistakes: `no-mistakes axi run --wait 9m --intent
"..."`. Never edit files while a run is active, and never ask it to reword a
commit mid-run: that rewrites history out of band and the run cannot recover.
Keep the intent short; a long one fails the `pr` step.

`FEATURE-MAP.md` and `STATECHART.md` are the living documents. A change that
adds, removes or changes a feature, the way a gardener reaches it, its proof,
or a state or transition updates both in the same PR. `feature-map:check` and `statechart:check` catch a missing route,
screen, proof or rule, but not a wrong tap or label: check those by eye.

## Comments

Names and types are the documentation. The only comment is a `/** */` block
directly above a module-level function: a function declaration, a `const`
holding an arrow or function expression, so components and hooks count, a class
method, constructor or accessor, or an interface or type method signature. Not
a type, a property, a constant, an object literal, a statement or JSX.
`comments/only-function-jsdoc` enforces it.

A block holds a description, a third-person verb phrase ("Widens…"), then any
`@param name - text` lines, then an optional `@returns text`. No other tag and
no `{type}`; an inline `{@link x}` is fine. A block is never required. Write one
only for a fact the name and the types cannot carry: a unit, what `null` means,
an outside constraint, a "never retry". Document only the parameters that need
it. Never a date, an attribution, a TODO, FIXME, XXX or HACK, or a pointer to
a file the repository does not hold, which `pointers:check` fails. Never
`@deprecated`: delete deprecated code instead.

When a comment goes, its fact moves. A why for a line: extract the line into a
function named for what it does, and put the why in that function's JSDoc. A
fact about a constant: the unit or meaning goes in its name, the constraint in
the JSDoc of the function that reads it. An assumption becomes a check or a
type. An invariant no type can hold goes in this file. The trade-off behind a
choice goes in the PR body, never in a new decision record.

Tool directives are the only other comments, and each gives a reason:
`// eslint-disable-next-line rule -- reason`, `// @ts-expect-error reason`,
`// prettier-ignore`, `/// <reference … />`, and a licence header at byte 0.
Never `@ts-ignore`, `@ts-nocheck`, a disable that names no rule, or a disable of
a `comments/*` or `jsdoc/*` rule.

`eslint-suppressions.json` holds the comments that predate the rule. It can only
shrink: lint fails on a suppression with nothing left to suppress.
`pnpm comments:strip <paths>` deletes what the rule reports and prunes the file.
After deleting a comment by hand, or after a rebase conflict in the file where
you keep the higher count for each file, run `pnpm lint --prune-suppressions`.

## How code is written

Name things so a reader gets them at a glance. No bare numbers: use a named
constant, or put the value in `data/`. Keep a function small and single-purpose.
Keep pure logic apart from I/O so it runs in plain Node. Name and place a file
so a new developer finds it: follow the layout beside it and the workspace
README. Use current best practice for the tools already in use.

## What gets a test

A process gets a test only if all four hold: it runs in plain Node with no
service, no gate step already fails on it, a person using the app would not
notice it break, and the break would give a gardener wrong horticultural advice.
Tests run on Node's own runner through `pnpm test`. A test may read `data/` as input. It may never assert on this repository:
not a document's contents, not a config's shape, not which files exist.
Anything needing a database is a documented command, not a test.

## READMEs

The root README says what Trellis is and how to run it. A workspace README says
how to run that workspace and never why a number is what it is, because that
belongs in the PR body. The shape is a title, two or three lines of what it is,
`## What it does`, `## Contributing`, and a named procedure section only where
one exists. The first three sections are capped at forty lines; a
procedure may run past it. A README naming an export does not keep it alive:
`dead:check` counts only a use in code.

## The invariants

Each is something the gate cannot see and the types do not hold, so breaking one
costs a gardener something and nothing goes red.

1. Never store a climate cell that has been through `guardFrostDates`. The guard
   runs on every read, so a stored guarded cell is guarded twice and a Flagstaff
   gardener's frost dates move 68 days instead of 34.
   `packages/climate/src/frost-confidence.ts`
2. `Task.window_end` is exclusive. The last day a gardener may act is what
   `lastUsableDate` returns; format `window_end` on a card and the frost cover
   goes up the morning after the frost. `packages/domain/src/task.ts`
3. `deviceDateOf` is the phone's local day and `windowDateOf` is the UTC day.
   Both return a `CalendarDay`, so the brand will not stop you swapping them,
   and a gardener in Seoul then reads yesterday's day screen.
   `apps/app/src/model/calendar.ts`
4. The four garden-write RPCs — `create_garden`, `add_space`, `add_container`,
   `add_planting` — must never be retried. They call Supabase directly rather
   than through `send()`, which tries three times, and a retried timeout gives
   the gardener two beds. `apps/app/src/garden/writes/post-garden.ts`,
   `apps/app/src/garden/writes/post-planting.ts`, `packages/db/src/postgrest.ts`
5. An ESLint block that sets `no-restricted-syntax` or `no-restricted-imports`
   replaces the whole option array for those files; flat config does not merge.
   Several blocks carry bans forward by hand. A three-line exemption silently
   switches off every other ban, and lint stays green. `eslint.config.mjs`
6. The engine's one legal wall-clock read must sit inside `step.run`. Inngest
   replays the handler once per step, so a read outside gives a different
   instant at every step and cards are generated for one day and promoted
   against another. `apps/engine/src/clock.ts`
7. An answered card is never replaced or withdrawn. `unsettledIn` drops the
   answered before supersession and withdrawal are decided, and only the weather
   families reach either: leave an answered one in and a gardener who has
   already put the frost cover on is asked to put it on again, or watches the
   card they acted on disappear. `packages/task-engine/src/replay.ts`,
   `packages/task-engine/src/weather-supersession.ts`
8. The only way into `tasks` is `promote_candidate`. INSERT is revoked from the
   application role and the diary line is written inside `set_task_status`, so a
   status change written anywhere else leaves an event with no diary entry.
   `supabase/migrations/0015_promotion_and_the_written_diary.sql`
9. `.vercelignore` is the only thing keeping `.env` out of a Vercel deploy,
   because the CLI does not read `.gitignore`. Narrow it and every credential
   this product holds is uploaded with the source.
10. Absent is not zero and is not a default. `growing_medium`, `already_filled`
    and `sun_hours_estimate` are null because nobody has answered, and so are
    the unit columns; default the sun hours to six and the sunlight floor clears
    almost the whole catalogue, for exactly the gardener who said they did not
    know. `packages/domain/src/garden.ts`, `packages/domain/src/units.ts`,
    `supabase/migrations/0035`
11. A crop record is stored whole and read back through the schema that
    validates its source, so a tightening of that schema ships behind
    `crops:rebuild`, which reports the stored records today's rules would refuse
    and rebuilds them from the files. Run it before the tightening ships,
    because no gate step can: it needs the secret key. `decisions/0001`,
    `packages/crop-schema/src/schema.ts`
12. A weather card is never withdrawn on its own last day, and a day missing
    from the forecast is silence rather than grounds to withdraw. Drop either
    guard and the frost card vanishes on the night of the frost, with no later
    pass able to put it back. `packages/task-engine/src/withdrawal.ts`
13. The device season store reads any parse failure as "this phone has no
    garden", so a change to the stored wire shape needs a new `SEASON_KEY`
    version. Without one, every returning gardener is offered setup again.
    `apps/app/src/store/use-stored-season.ts`, `apps/app/src/device/device-keys.ts`
14. One allow-list in `eslint.config.mjs` names every engine file the product
    speaks from. A new copy file missing from it is unlinted, so folk measures
    and hardcoded units ship to a gardener who chose the other unit system.

## Adding one

A new invariant displaces the weakest one here, in the same edit that adds it,
rather than being added beside it. If nothing here is weaker than what you want
to add, then what you want to add is not an invariant — it is something the code
already shows, and it belongs in the code.
