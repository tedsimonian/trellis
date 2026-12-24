# Trellis

Trellis tells a gardener what to do in their garden today. It derives a climate
cell from a thirty-year weather archive, plans a season of tasks from curated
crop records, and releases them a few at a time against the time the gardener
said they have.

## Where things are

`pnpm-workspace.yaml` names the workspace globs and `package.json` lists every
command, including how to run, build and ship each part. `tiers:check` fails
when a package's declared dependencies are not its imports, when anything
depends on an app, or when packages form a cycle. Nothing here copies a list,
because a copy goes stale and nothing tells you.

`data/` holds the inputs, and is hand-written unless a command writes it.
`generate:check` catches a hand edit under `data/climate`, `data/enums`,
`data/crops` and the generated local-advice catalogue, but nothing checks
`data/fixtures/weather`, which `weather:record` writes. `local-advice:validate`
loads `data/local-advice`. `data/catalogue` is the rebuild catalogue.
`catalogue:validate` checks those records. A listed plant can omit figures it
does not yet have. Advice is withheld until a record can support it.

`apps/api` is the rebuild product API. The phone talks to that API. The API
verifies a Clerk session and maps the Clerk user to a Trellis person. The new
garden lives in the Postgres schema `rebuild`, apart from the old product
tables. Each account's plants, garden spaces, credits, and any other offering
limit live in `rebuild.add_ons`. A signed-up account starts on the free tier.
Friends and family and a super admin are Clerk roles on the Trellis project.
Admin Dashboard roles stay on the Admin Dashboard Clerk project.

`research/` holds the evidence a curated figure rests on, one file per research
ticket.

`supabase/migrations` is the schema. A migration the hosted project has run is
never edited, apart from `0001_enums.sql`, which `pnpm generate` rewrites. A new
migration holds no comment: its file name says what it changes.

## The gate

`pnpm gate` is the whole check, in the order `package.json` gives. About a
minute and a half. Run it before you push. `.github/workflows/ci.yml` lists
the same checks again as its own steps, so a step added to the gate script
and not there never runs. CI starts on every pull request and on `main`.

`pnpm run audit:check` fails only on findings a change introduces. It reads a
rename-detected diff rather than calling `fallow audit` straight.
`complexity:check` holds cyclomatic and cognitive scores to
`tools/audit/complexity-baseline.json`. `dupes:check` holds clone groups to
`tools/audit/dupes-baseline.json`. `pnpm test` writes V8 dumps, and
`coverage:check` turns those into an Istanbul map, holds core line coverage
to its floors, and asks Fallow to score CRAP from that map.

## How work moves

Every session works in a treehouse worktree: `treehouse get --lease`, copy
`.env` in by hand (treehouse does not), `treehouse return <path>` at the end.

Run `pnpm gate`, push the branch, and open a pull request. Do not merge a
pull request unless the checks are green.

`FEATURE-MAP.md` and `STATECHART.md` are the living documents, and the only
ones: add no README, glossary or decision record. A change that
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
choice goes in the PR body.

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
constant, or put the value in `data/`. Keep a function single-purpose and to
about forty lines. Take three positional parameters at most; past three, take
one object typed by a named interface. No positional boolean. Keep pure logic
apart from I/O so it runs in plain Node. Name and place a file so a new
developer finds it: follow the layout beside it. Use current best practice for
the tools already in use.

## What gets a test

Tests cover the core features, the API, and the paths a gardener takes,
without a test for every screen. A test earns its place when a break would
give a gardener wrong advice, refuse a valid request, or hide a path they
take. Tests run on Node's own runner through `pnpm test`. A test may read
`data/` as input. It may never assert on this repository: not a document's
contents, not a config's shape, not which files exist. Anything needing a
database is a `package.json` script, not a test.

## The invariants

Each is something the gate cannot see and the types do not hold, so breaking one
costs a gardener something and nothing goes red.

1. Never store a climate cell that has been through `guardFrostDates`. The guard
   runs on every read, so a stored guarded cell is guarded twice and a Flagstaff
   gardener's frost dates move 68 days instead of 34.
   `packages/climate/src/frost-date-guard.ts`
2. A crop record is stored whole and read back through the schema that
   validates its source, so a tightening of that schema ships behind
   `crops:rebuild`, which reports the stored records today's rules would refuse
   and rebuilds them from the files. Run it before the tightening ships,
   because no gate step can: it needs the secret key.
   `packages/crop-schema/src/schema.ts`
3. A weather card is never withdrawn on its own last day, and a day missing
   from the forecast is silence rather than grounds to withdraw. Drop either
   guard and the frost card vanishes on the night of the frost, with no later
   pass able to put it back. `packages/task-engine/src/pipeline/withdrawal.ts`
4. The four garden-write RPCs — `create_garden`, `add_space`, `add_container`,
   `add_planting` — must never be retried. They go through `postOnce`, which
   calls Supabase once, rather than through `send()`, which tries three times,
   and a retried timeout gives the gardener two beds.
   `apps/app/src/backend/post-once.ts`, `packages/db/src/postgrest.ts`
5. One allow-list in `eslint.config.mjs` names every engine file the product
   speaks from. A new copy file missing from it is unlinted, so folk measures
   and hardcoded units ship to a gardener who chose the other unit system.
6. The engine's one legal wall-clock read must sit inside `step.run`. Inngest
   replays the handler once per step, so a read outside gives a different
   instant at every step and cards are generated for one day and promoted
   against another. `apps/engine/src/clock.ts`
7. An answered card is never replaced or withdrawn. `unsettledIn` drops the
   answered before supersession and withdrawal are decided, and only the weather
   families reach either: leave an answered one in and a gardener who has
   already put the frost cover on is asked to put it on again, or watches the
   card they acted on disappear. `packages/task-engine/src/pipeline/replay.ts`,
   `packages/task-engine/src/pipeline/weather-supersession.ts`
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
11. A season a phone stored must still load through `storedSeasonFrom`.
    `readStored` reads one that fails as no garden, and the gardener is offered
    setup again. Change the stored shape by lifting the old shape in
    `storedSeasonFrom` and adding a fixture under `data/fixtures/stored-season`.
    Never bump `SEASON_KEY`: that drops every stored season.
    `apps/app/src/model/stored-season.ts`, `apps/app/src/store/use-stored-season.ts`

## Adding one

A new invariant displaces the weakest one here, in the same edit that adds it,
rather than being added beside it. If nothing here is weaker than what you want
to add, then what you want to add is not an invariant — it is something the code
already shows, and it belongs in the code.
