# Trellis

A gardening assistant that tells one gardener what to do in their own garden this week, from curated crop data and real local weather.

The repository holds the whole chain the product runs on: the monorepo and its migrations, the enumeration catalogue and crop schema, climate and weather, a command line season simulator, the phone app, the model layer and the scheduled engine.
`apps/app` is the phone app shell, Google sign-in, onboarding, four tabs, a Tasks screen drawn on real engine output, and a Garden tab that draws the gardener's own spaces; a garden holds as many spaces as the gardener describes, and adding one re-plans the whole garden against the one week they said they have.
`packages/agent` is the model layer, and its usage accounting fills `agent_runs`, which is the whole cost model.
`apps/engine` is the service that runs a pass on a schedule, and it is the only thing that writes a row into `tasks`.
The phone still replays a gardener's first season on the device the moment they finish onboarding, because the app does not read a server-planned season yet.

**This file is the durable half of the contributor notes, and it is deliberately short**, because `CLAUDE.md` imports it with `@AGENTS.md` so every agent session that opens a file here carries the whole of it.
The long form it was cut down from is `docs/agents-md-long-form-2026-09-12.md`, whose original text is preserved unchanged under a dated header marking that document frozen: every measurement, every dated incident and every piece of reasoning this file states without arguing for is there, under the same headings.
Where the two disagree, this file is right and the long form is the record of how it got that way.

## Before you branch

**Every branch is cut from `origin/main`, and the base is proven before the first commit.**

```
git fetch origin main
git checkout -b <branch> origin/main
git merge-base origin/main HEAD    # these two must print the same hash
git rev-parse origin/main
```

**`main` is the trunk and the only long-lived branch**, and a merge into it is the release.
**The test count is the cheap second signal**: `main` runs over 3200 tests, so a gate reporting a number near 1600 is reporting the wrong base rather than a passing branch.

## Gate policy

**Merge green-lit code.** Recorded 2026-08-07.
**`pnpm gate` is all of it, in the order `.github/workflows/ci.yml` runs it**, so the local command and the CI job cannot drift: `fallow audit`, then `pnpm check`, which is `enums:check`, `design:check`, `brand:check`, `seed:check`, `figures:check`, `typecheck`, `lint` and `format`.
**`pnpm lint` is the whole repository in more than one process**, because one ESLint process holding a TypeScript program per `tsconfig.json` exceeds a GitHub runner's heap.
**The chunks are derived and never written down**, because a hand-kept list of directories is a silent hole the day somebody adds one: a directory is kept whole where it fits the budget and replaced by all of its children where it does not, so the union is the repository by construction and `tools/lint/src/chunks.test.ts` asserts it.
**What the complexity gate measures is CRAP, not cyclomatic complexity.**
**Two settings in `.fallowrc.json` are scopings and not suppressions.**

## Running it

```
pnpm simulate --space fixtures/minneapolis-raised-bed.yaml --date 2027-04-15
```

Every fixture under `data/fixtures/` is a garden some measurement in this repository rests on, and the long form names what each one exercises.
**`--space` repeats on both simulators**, because a gardener has one week and not one week per space: two beds given together share the one weekly cap.
**It stays a band on both simulators on purpose**, although the engine stopped reading one on 11 September 2026: both command lines turn it into the figure the planner reads with `minutesAWeekForBand`, so the flag is a shorthand rather than a second vocabulary.
**The garden grows as the run walks it**, through the engine's own folds, so a family on the silent list is one the fixture never asks for rather than one an unread answer held shut.
**A card the pass retired and a card it took back are the third and fourth outcomes in the ledger**, recorded as `superseded` and `withdrawn` and dated the day the pass said so.

| Command                                                 | What it does                                                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm gate`                                             | The whole branch gate, in CI's own order.                                                |
| `pnpm enums:generate` / `:check`                        | Rewrites the generated artefacts from `data/enums/*.yaml`, and the catch-up migration.   |
| `pnpm design:pull` / `:check`                           | Rewrites `packages/design-tokens`. Firstmate runs the fresh pull.                        |
| `pnpm seed:generate` / `:check`                         | Replays the engine over the seeded garden into the artefact the app opens on.            |
| `pnpm figures:generate` / `:check`                      | Re-measures every simulator arm this repository quotes a figure from.                    |
| `pnpm brand:generate` / `:check`                        | Rewrites the launcher and splash rasters from `packages/app-mark`.                       |
| `pnpm crops:validate`                                   | Schema, bounds, citations and the cross-crop consistency linter.                         |
| `pnpm crops:publish`                                    | Publishes the curated crop records into the project `.env` names. Writes.                |
| `pnpm curator`                                          | The curation tool on `http://127.0.0.1:4319`. Local only, writes the YAML in place.      |
| `pnpm climate:derive`                                   | Derives a climate cell from the ERA5-Land archive into `data/climate`.                   |
| `pnpm weather:record`                                   | Records a forecast, or replays observed weather, into `data/fixtures/weather`.           |
| `pnpm simulate:season`                                  | Replays a whole recorded season with a scripted gardener.                                |
| `pnpm db:verify`                                        | The Appendix A probes, against the real migrations, on in-process PostgreSQL.            |
| `pnpm db:drift`                                         | Asks a hosted project whether it holds the repository's migrations, and what they state. |
| `pnpm db:migrate`                                       | Applies those migrations to one named hosted project, and proves it. Writes.             |
| `pnpm engine:dev` / `:pass` / `:build`                  | Serves the scheduler; runs one pass by hand; bundles the serverless entry.               |
| `pnpm dev:garden`                                       | Loads a committed garden fixture into a hosted project. Writes.                          |
| `pnpm models:pull` / `pnpm agent:probe`                 | Rewrite `data/models`. Both need the gateway key; the probe costs money.                 |
| `pnpm app:start` / `app:build:android` / `app:env:push` | The dev server, an installable APK on EAS, and the public values pushed to EAS.          |
| `pnpm eas <command>` / `pnpm expo <command>`            | Any EAS or Expo command, run inside `apps/app`.                                          |
| `pnpm shots:app` / `shots cards` / `shots compare`      | The visual harness. `pnpm cards:pull` refreshes the vendored cards.                      |

## The figures the simulator is quoted for

**A season-simulator reading quoted in this repository's prose is a claim a check can fail, and `pnpm figures:check` is what fails it.**
**The set of runs is derived from the prose rather than chosen**: every arm is a run some sentence in this repository rests on.
**The citations that used to name `AGENTS.md` name `docs/agents-md-long-form-2026-09-12.md`**, because the measurement narration they quote moved there; **this file quotes no simulator figure at all**, which is why it needs no citation and why a moved figure never makes it stale.
**What is recorded is wider than what is quoted**, so the day a sentence starts quoting something the reading already holds, adding the citation is the whole of the work.
**A citation turns a silence into a claim**: a cited figure whose run went silent is recorded as nought, and the check fires the day that fixture starts releasing one.
**Every arm is seeded**, so a moved figure is the engine having moved rather than noise, and **the whole set is one process costing about four seconds**, which is why it sits in `pnpm gate` rather than somewhere a person has to remember.
**Whether a citation still points at a real sentence is `src/arms.test.ts`**, which fails where an anchor is missing or appears twice; it is deliberately not a step of the generator, because a generator that threw on a rotted anchor would refuse to print the report naming the figure that moved.
**When a figure moves, the prose is what moves**, unless the disagreement is itself a defect: change the sentence, date the reading, run `pnpm figures:generate`, commit what it wrote.

## Where the data lives

| Path                                | What is in it                                                                      |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `data/enums/*.yaml`                 | The enumeration catalogue. The only place a closed vocabulary is declared.         |
| `data/crops/<slug>.yaml`            | One curated crop record per file, with three citations behind every field group.   |
| `data/climate/<lat>_<lon>.yaml`     | Derived frost percentiles, hardiness zone and soil gate for a rounded coordinate.  |
| `data/fixtures/weather/`            | Committed weather recordings, so a simulator run is reproducible.                  |
| `data/fixtures/weather/seasons/`    | Whole-season recordings, which are longer than any forecast. `--days` writes here. |
| `data/fixtures/climate-validation/` | ERA5-Land recordings at seven NOAA station coordinates, for the frost check.       |
| `data/fixtures/*.yaml`              | Example gardens, which is what `--space fixtures/...` resolves against.            |
| `data/models/`                      | The model registry: curated entries, the pulled gateway catalogue, the probe run.  |

## Branches and environments

**One branch, one deployed environment, one set of credentials.**
`main` is the trunk, a merge into it is the release, and there is nothing left to promote between.
There were two long-lived branches with an environment each until 31 August 2026, and the captain collapsed them that day: the second branch, its Vercel custom environment, its five credentials, the domain `trellis-engine-dev.tedsimonian.dev` and the EAS build profile named for it all went, and the EAS channel of that name is still Active with nothing pointed at it.
**Four build profiles in `apps/app/eas.json`, and one of them ships.**

| Profile       | What it is                                                 | EAS environment | Channel       |
| ------------- | ---------------------------------------------------------- | --------------- | ------------- |
| `production`  | The store shape, an app bundle. The only thing shipped.    | `production`    | `production`  |
| `internal`    | The real app as an APK, installed by hand by a maintainer. | `preview`       | `internal`    |
| `development` | The dev client a maintainer installs to attach to Metro.   | `development`   | `development` |
| `e2e-test`    | The throwaway APK the Maestro flows drive.                 | `preview`       | none          |

**`internal` is the one route from this repository to the real app in somebody's hand**, and each of the others refuses that job: `development` fetches its bundle off a maintainer's laptop, `e2e-test` carries `withoutCredentials` so Google's certificate match makes sign-in impossible in it however correct the code, and `production` is a bundle a phone cannot sideload.
**A build takes updates only from the channel its profile names**, so a `development` build cannot receive a `production` update or the reverse; that is the one separation between builds.
**The EAS environment is a store of values rather than a build** and EAS gives every project exactly three, so a fourth cannot be named on this plan; `preview` is the filled one `internal` and `e2e-test` read.
**One database, and it is `eqexvbkgkutxjahrywve`.**
**This paragraph is the one place that reference is written down as a current fact.**
**So there is no second database standing between a mistake made on this machine and a real gardener's garden**: `pnpm crops:publish`, `pnpm dev:garden`, `pnpm engine:pass` and `pnpm db:migrate` reach it whichever environment file they read, and naming `production` is no longer a way to aim somewhere a mistake would be cheap.
**The tooling refuses a project that is provably not there, and never one it merely could not reach.**
`refuseAProjectThatIsGone` in `packages/config/src/hosted-project.ts` is the whole of it, asked by every command that resolves a project reference out of an environment file, and `packages/config/src/every-command-asks.test.ts` derives that list from the root `package.json` rather than keeping one.
`apps/engine/src/env.ts` is deliberately outside it, because that reader is synchronous and is what the deployed serverless function starts on.
**That third answer is what decides whether the guard is an asset or a daily obstruction.**
**The two environment files stay two files**, kept for the divergence they would show rather than for one they have: `apps/app/build-env.ts` reads `.env.production` alone with neither `.env` nor a shell export merged under it, and `pnpm app:env:push` skips a missing production value rather than filling it in from `.env`.

## The database

The migrations in `supabase/migrations` are the schema, in version order, which is the digits each filename opens with; `0001_enums.sql` is generated and must not be hand-edited.
Docker is not installed here, so a local stack has never been run: `pnpm db:verify` applies every migration to an in-process PostgreSQL along with `supabase/probes/auth-shim.sql` and runs the Appendix A probes, which is the same SQL Supabase would run.
The hosted database is reached over PostgREST rather than over a Postgres connection, because `db.<ref>.supabase.co` resolves to IPv6 only and this machine has no IPv6 route.

**Version order is not filename order once a version has five digits**, and `byMigrationOrder` in `packages/db/src/migrations.ts` is the one comparator, so `db:verify`, `db:drift` and `db:migrate` cannot disagree with the Supabase CLI about which runs first.
**`pnpm db:migrate --environment <name>` is how a hosted project gets that schema, and it is the only record of how.**
**There is deliberately no `supabase/config.toml`.**
**So the repository can be ahead of the live project, and what that costs is anything up to the whole app.**
It was a degraded feature until 13 September 2026, when six unapplied migrations took the build down at open: a column `0056` adds that the project did not have answered the garden read `42703`, which `restore.ts` reads as `not_ready`, so the only thing on the screen was the sentence about not opening a garden just now, and the hourly pass died on the same three columns; see `docs/the-app-could-not-open-a-garden-2026-09-13.md`.
**`pnpm db:drift` is what says whether a hosted project has the migrations that were merged, and it asks the schema as well as the ledger.**
**Nothing applies a migration except a person running `pnpm db:migrate`, so a branch that adds one is not finished when it merges**: no workflow calls it and none may, because it reads the database password and `ci.yml` is built to need no credential; `pnpm db:verify` builds its own database from these same migrations and so can never see the gap; and `pnpm db:drift` is the only check that asks the hosted project, in neither `pnpm gate` nor `ci.yml`.
**The crop catalogue is published by `pnpm crops:publish` and nothing else writes it.**
**Which records need a version bump is a question only the database can answer**, and `--dry-run` asks it by reading each stored `document` back and comparing it key-sorted against disk; counting the files a branch touched answers a different question, because a record never published enters at version 1 however much it changed.
**Everything else in the database is per-person and comes from somebody using the app.**
`profiles` is written by `ensure_profile` at sign-in, `create_garden` writes the space and everything under it at the end of onboarding, and tasks and diary entries follow from what that person does.
`climate_cells` is the only other non-personal table and is a derived cache keyed on a rounded coordinate; the enumeration catalogue needs no publishing at all, because `0001_enums.sql` makes each vocabulary a Postgres type and `enum_extensions` is the audit trail for adding one.
**A profile's id is its auth user's id, and a check constraint says so.**
`current_profile_id()` returns `auth.uid()` and every policy compares against it, so a `profiles` row keyed on anything else is invisible to the person who owns it; `profile_id_is_the_auth_user` in `0008_profile_creation_and_agent_runs.sql` makes that unbreakable.
`ensure_profile(timezone, locale, provider)` is the only write path, it writes `auth.uid()` itself, and it is idempotent.
**The signed-in role writes nothing directly, anywhere.**
`authenticated` holds `SELECT` under row level security and `EXECUTE` on the handful of `SECURITY DEFINER` functions that are its only write path, and `0045_a_client_writes_through_a_function_and_never_a_table.sql` revoked the table-level `INSERT`, `UPDATE` and `DELETE` the platform had granted.
Every client write re-checks ownership by hand and pins its `search_path`, because `SECURITY DEFINER` bypasses row level security.
**A new client-writable thing is a new function of that shape, not a new grant.**
**The platform grants what the migrations never did, and closing that is migration work rather than a setting.**
**Row level security is on for every table on a hosted project by the platform's own event trigger.**
**Three platform grants are still open and one is reachable from outside**: `anon` holds what `authenticated` held, both roles hold `TRUNCATE`, which row level security does not cover, and both hold `EXECUTE` on every function in `public`, which nothing covers, because a `SECURITY DEFINER` function runs as its owner.
**A grant with no policy behind it is inert on this platform.**
**What a follow-up has to re-grant is derived and never transcribed**, by `packages/db/src/what-the-migrations-grant.ts`, which reads the migrations' own `CREATE`, `GRANT`, `REVOKE` and `DROP` statements and fails every list and count in `docs/hosted-schema-drift.md` that disagrees with them.
**A view runs as its owner, so a view over a table with row level security hands out every row unless it is told otherwise.**
**A sweep is what would find the next one, and `packages/db/src/reachable-through-a-view.ts` is that sweep.**
**There is deliberately no allowlist.**
**What a green run prints is derived from the sweep rather than written beside it**, because that sentence repeatedly claimed more than had been measured: every view lands in exactly one of five lists, a view passed over is recorded with its reason, and `reachedEveryView` asserts as arithmetic that the lists partition the sweep, over the real schema as well as the fixture.
**Nothing left behind is measured, because a probe that names fourteen tables proves nothing about the fifteenth.**
**Taking something out is `0037`, and only the account is really deleted.**
**`purge_profile` is the one act in the product that deletes anything**, and it takes the `profiles` row and everything hanging off it, the three append-only logs included.
**It does not delete the auth user and no migration can**, because the sign-in identity is the platform's and taking it away needs the admin API and the secret key, so a deletion is two writes and `apps/engine` makes the second.
**A gardener's only garden space cannot be taken out and the device is the only thing refusing it**: `archive_garden_space` refuses nothing of the kind, so `theLastBedStays` in `apps/app/src/removal/write.ts` stops it before the write; the asymmetry is reported rather than migrated here.
**A garden enters the database whole, through `create_garden`, or not at all.**
**It hands back the identities it minted.**
**A bed described afterwards is `add_space` and joins the place the gardener already gave**, so the account holds every bed under one `locations` row; `add_planting` is the only other door into `plantings`.
**A bed in a city the gardener changed to takes `create_garden` instead**, because `add_space` sends no cell and joining the old row would plan the bed against frost dates that are not its own; the cells are compared and never the labels.
**Every write into an existing garden resolves the account's own identity first.**
**A garden the account has not heard of is caught up by asking, once.**
**Every act that can mint a garden takes its turn through `garden/minting.ts`.**
**The cell the phone measured is kept and a late write sends it rather than measuring again**, because `climateNormalWindow` takes its thirty years from the year it is called in, so a fresh read across a new year would give the account different frost dates from the plan the gardener is looking at.
**Promotion is the only way a row enters `tasks`, and `set_task_status` is the only way one moves.**
**`set_task_status` holds the status lattice and answers a boolean rather than raising on a repeat**: `true` means it moved, `false` means it was already there and nothing was written, which is what makes a retry from a phone that was out of signal safe, and a refusal raises because the answer arrived after something else had settled the job.
**A gardener's answer carries no diary lines of its own, and that is a rule about the actor rather than about the status**: `0046` asks whether the caller is `user`, so a gardener cancelling their own task moves the status, appends the `task_status_events` row that is the real record, and writes nothing to the book.
**The diary entry is written by the same statement that moves the status**, and `diary_entries` carries `headline` as well as `body`, because a string split on the way out is a two-column table with the schema left out; `diary_lines_together` keeps the two together, and the pair is nullable for the one family that files nothing.
**A task may be about another task and exactly one family is**: `subject_task_id` is what an `observe.confirm` job asks about, with no constraint tying it to the family, because `familyOf` is the one definition and a `LIKE` over a template id in SQL would be a second.
**`agent_runs` is append-only and is the whole cost model.**
**Two channels reach a gardener and both are sent by `apps/engine` over Expo's push service.**
**Nothing is sent that the gardener did not ask for**, and the gate is one call in `deliver`: `isWantedBy` reads a table total over the channels, so a channel added to the catalogue cannot be sent until somebody has said which kind it carries and the gardener has been given a way to refuse it.
**The gardener's answer about being reached lives on the account, in one place, and it is an answer per kind of message.**
**An absent row is the kind's own declared default and never a stored `false`**, which is why the question cannot be asked in SQL at all: a `WHERE` clause would restate what absence means, and the point of the table is that absence means what `NOTIFICATION_KINDS` says.
**A per-plant answer the gardener can give is a table or a column, and which it is follows from whether the vocabulary grows.**
Supply marks and one-time jobs are tables keyed on the plant and the supply or the template, because both vocabularies grow and a row per answer is what lets a sixth arrive without a migration to every plant; watering, hardening off and the day the shade stands until are columns on `plantings`, because a plant was last watered on one day.
A supply mark is `DO UPDATE` on conflict because it is a state the gardener can take back, and a job done is `DO NOTHING` because it is a fact about a day that has already happened.
**Both day writes move forward and never back, and the settled count travels rather than an increment.**
**`push_devices` is the one per-person table the phone cannot read.**
**A bed can rest, a container can rest, and the product can rest a garden nobody came back to.**
**A bed whose every container is resting is not a resting bed.**

## The AI layer

`packages/agent` is the whole of it and the only place in this repository that names a model; `data/models` is the registry it reads.
Read `packages/agent/README.md` for the model-per-job table, the evidence behind each choice and the conformance runs.

**One route. Every model reaches Trellis through the Vercel AI Gateway**, on the one credential `AI_GATEWAY_API_KEY`, with no per-provider key and no direct-provider path.
**A call site names a purpose and never a model**, and the list is closed at `review.task_batch` and `synthesis.weather_clause`; `data/models/purposes.yaml` is which model serves which.
**One ESLint rule and three tests hold the boundary up**: no model SDK outside `src/adapters`, `provider-boundary.test.ts` sweeping the repository for anything shaped like `provider/model`, and `registry.test.ts` refusing a purpose routed to a model the probes never admitted.
**A capability is measured, never declared**, by `pnpm agent:probe`, which needs the gateway credential and costs money; a model that fails a probe drops a tier rather than being edited down by hand.
**Nothing in the layer throws for a model-side failure**: an outage, a capability shortfall and a schema violation each arrive as a stated failure with an `agent_runs` row beside it, degraded passes included.
**The reviewer is advisory and veto-only, and its absence is safe by construction**: it may reject a candidate the validator passed and may never approve, add or alter one, so a missing review pass is the model approving everything and `DEGRADED_PROMOTION_URGENCY` is where the one exception lives.
**The one sentence a model has any say over is chosen and never written**: the engine offers a numbered list it proved against the forecast, the template's own curated sentence leads it, and the model replies with a number, so a claim the forecast contradicts is inexpressible rather than refused; the chosen clause is still a template rather than a finished sentence, which `synthesise` fills in the gardener's own units past the six checks in `clauseRejection`.
**The sentences, and the four gates that decide which of them may be offered, are `packages/task-engine/src/weather-clauses.ts` and not `packages/agent`**, so a change to a template, a window or the forecast can silence a sentence or admit one; that file's own header is the mechanism and `packages/agent/README.md` holds the argument and the measurement behind it.
**The diary is a prompt-injection surface and is fenced**: passed as delimited data, labelled as data in the instruction above it, placed last so nothing after it reads as a continuation, and never in the system prompt; `prompt.test.ts` holds all four.
**Only what a person can type goes inside the fence, and the label on a block has to be true.**
**A string a person supplied is marked wherever a prompt states it, and the inline mark is not the diary's fence**: `src/gardener-text.ts` owns both, the fence is a block for lines that are all somebody's own words, and the inline pair is one value inside a line this product otherwise wrote.
**Which fields are the gardener's is compile-forced** by three total records in `apps/engine/src/pipeline/summary.ts`, read through `statedBy` so a summary line never reaches into a row; **which slots are is swept** by `gardener-typed-slots.test.ts`, which runs the real generator over a bed whose label is a sentinel.
**The prompt states today in the garden's own calendar and names that frame**, from `locations.timezone`, so no second clock enters `packages/agent` and that package names no timezone anywhere.
**What the reviewer is told about the garden is prose written from stored fields, and prose can be false where the field is not**: a `planned` planting's `current_stage_key` is where it will begin rather than where it is, and rendering it as where it stands vetoed every sowing job as already done.
**A candidate is named to the reviewer by an ordinal, not by its own key**, through `candidateOrdinal` and `verdictsAgainstCandidates`, and `batchMismatch` refuses the whole batch where one does not come back exactly.
**Both model calls pin their temperature at nought**, which is `REVIEW_TEMPERATURE` and `CLAUSE_TEMPERATURE`, because the same garden on two identical mornings owes a gardener one answer; `ModelRequest.temperature` is now set at both of the call sites there are.
**Change the review prompt or the review call and the committed conformance is stale**: `SUITE_VERSION` and `PROBE_SUITE_VERSION` move together, `loadModelRegistry` refuses a `conformance.json` measured by another suite, so the bump and `pnpm agent:probe` are one piece of work.
**A round the provider never answered is a third outcome, out of the denominator rather than counted as a wrong answer.**
**The bar is `min_judgement_score` at 0.95, which is at most one miss.**

## The engine

`apps/engine` runs the pipeline on a schedule and is the only thing that writes a row into `tasks`; `apps/engine/README.md` is the whole of it.
It holds no second copy of any rule, and it serves two routes: the Inngest handler, and the one that takes a sign-in identity away when a gardener deletes their account.

**Both of the engine's writes go through a `SECURITY DEFINER` function, not through a grant**, which are `promote_candidate` and `set_task_status`.
**Two triggers, one pipeline**: an hourly cron runs the daily pass for every garden at five in its own morning, and `trellis/forecast.changed` runs the same `runSpacePass` without waiting for morning; the bucket keys on `locations.timezone` and never on `profiles.timezone`.
**Revalidation is the generator run, not a second copy of the rules**: `generateCandidates` reads nothing about which tasks are open, so re-running it asks exactly "would this job be proposed now", and weather-independent families are never re-tested.
**The expiry sweep waits for the question before it gives up**, because a closed window is when `observe.confirm` is about to ask what happened, and expiring the same morning would make the metric count the product's silence rather than the gardener's.
**The clock is read inside an Inngest step, not in the function body**, through `readClock` in `src/clock.ts`, because each `step.run` is a separate invocation and a reading taken in the body would plan the last garden of a pass against a later instant than the first.
**The scheduler is online in production, and the two hourly crons are stood down in preview alone.**
**A custom environment is told apart from a pull request by `VERCEL_TARGET_ENV` and never by `VERCEL_ENV`**, because a Vercel custom environment is a branch deployment and both read `preview` in the latter.
**Merging a stand-down does not unregister the apps that already hold the crons.**
**A deployment that would register a cron it cannot run refuses the whole route**, through `refuseUnrunnableSchedules`, reported against the sync rather than the deploy, so Inngest never learns the app.
**Deploying the engine is not syncing it**: Inngest learns a function list by calling a deployment's own `/api/inngest`, so read the engine README's own two sections before believing a change to the function list is live.
**A merge into `main` deploys production.**
**A fresh project holds no garden until somebody sets one up, so `pnpm dev:garden` is the stand-in.**
**The enumeration generator writes its own catch-up step**, because a regenerated `0001_enums.sql` does not re-apply itself: `pnpm enums:generate` diffs the catalogue against `shipped-enums.ts` and writes `NNNN_enum_catchup.sql`, which is history and is never rewritten.
Removing a label, reordering two that have shipped, and dropping or renaming a type are each refused by name, because no additive statement can express them; see `docs/enum-extension.md` step 6.

## The phone app

`apps/app` is an Expo app on SDK 57, owned by the EAS project `@tedsimoniandev/trellis`.
It signs in with Google, writes the profile row, and opens on four tabs with Tasks as home; a sign-in that cannot write the profile row ends the session, so "signed in" always means "has a profile".
Every value any screen draws with comes from `@trellis/design-tokens`, in both themes.
**Every screen is split into decisions and drawing.**
`day/`, `garden/` and `diary/` are pure TypeScript with no React; `ui/` and `screens/` draw what they decide and hold no rule, which is what puts the whole product under vitest with no device.
The auth flow splits the same way: `profile.ts` and `sign-out.ts` take their Supabase and Play Services calls as arguments and return a discriminated outcome rather than throwing.
**A container fills the width it is given and running prose is the one exception.**
`layout/width.ts` is the arithmetic, `ui/block.tsx` carries the `layout.containerMin` floor, prose stops at `layout.proseMeasureMax`, and `ui/prose.ts` says the cap never reaches a heading, label, kicker, row, control or caption.
**A surface deciding what it can say measures the text and never counts characters.**
`layout/text-advance.ts` holds the face's own advance per character per step, so `drawnTextWidth` answers while a surface is still deciding, which React Native cannot; the answer is an upper bound, so "does this fit" is never wrongly yes.
**The rail is the bottom bar in the other arrangement, not a second component.**
`TabBar` in `navigation.tsx` draws the same four destinations with only the axis different; a sheet and its scrim start after the rail through `useRailInset()`, and the strip is kept by the three surfaces that owe it through `useHeadPadding`.
**A control mid-act draws its working state and is never greyed out.**
`working` in `ui/controls.tsx` swaps the label for a verb, steps the surface one place along its own ramp and stands three static pips at the trailing edge, carrying `busy` as well as `disabled`.
`disabled` means the control is shut, which a control mid-act is not, and a read-only row is the same row with the chevron and the press taken off rather than a greyed one.
**A failure the app has to say is `FailureCard` in `ui/statements.tsx`.**
**A gardener carried by one of the app's three frames is never left with nothing to press, and signing out is the floor.**
Three frames carry a gardener and two already guaranteed a way off: the tab bar under the four destinations, and `onBack` as a required prop of `ui/pushed-screen.tsx`.
The third is what `app.tsx` draws in place of the four destinations, and `apps/app/src/way-out.ts` is its guarantee: a closed list of those surfaces, a total `Record` saying what a gardener does from each, and props in `ui/way-out.tsx` derived from that table, so a surface whose answer is the floor cannot be drawn without the call that ends the session.
Two things sit outside that rule rather than under it: the crash screen offers no control by a recorded departure, which is Departure 4 of `docs/design-requests/2026-09-01-the-app-could-not-start.md`, and a blank canvas standing over a read is a wait rather than a surface, with `way-out.ts` saying which of those waits are bounded and which is not.
Withholding a control that cannot work is still right and is a claim about that control alone; it was read as a reason to leave a screen empty, and `garden/read-failure.ts` now says so where the argument is.
**A message is not a card and it goes away on its own or under a finger**, drawn on the hue's own surface at `radius.sm` with no shadow; `message/dismiss.ts` reads how long it stands off what it says, and a message carrying its own action does not take itself away.
**The reason behind a failure goes to the log, and `apps/app/src/log.ts` is the only place the app writes one**, read in `adb logcat`, in Metro, or in the browser console under the harness.
**A launch that goes wrong says what went wrong, and it takes three layers**, in `crash/`: `rootComponent` in `boot.ts` wraps the load, `CrashBoundary` stands outside `ThemeProvider`, `SafeArea` and `BundledFontGate` alike, and `watchForFatalCrashes` takes the runtime's global handler for whatever reaches neither.
**Every key the app writes on the device is declared in `device-keys.ts`, with an owner.**
**The You tab is a settings list sorted by what an answer changes, in four groups**, which are `Garden`, `Notifications`, `Display` and `Account`.
**Every settings heading in the product is one word**, and `EVERY_SETTINGS_HEADING` and `MORE_THAN_ONE_WORD` in `you/copy.test.ts` are that list and its three exemptions by name, held against the real settings surfaces.
**A mark promising a destination is drawn only where the destination exists**, so the mark follows the handler: `onOpen` draws the chevron, `onPress` draws none, and a row with neither is a bare stated row.
**Signing out lives on the Account screen, and on every surface `way-out.ts` names the floor for**; `WayOut` in `ui/way-out.tsx` is the one control that draws it, so no two surfaces can say different things about one act.
**One owner for the departure and one rule about what may be forgotten**: ending the session, letting this handset go and the sentence about it are one act owned by `sign-out.ts`, and nothing of the gardener's is let go of while the session reaching it is still held.
**The bound on waiting is a bound and never a cancellation**: `withinTheWaitBudget` in `removal/budget.ts` bounds how long an act stands still for two native calls that take no signal, so a wait that ran out has not released the session and the keys go when the sign-out really lands.
**A sentence a departing act leaves is left before the session ends, and belongs to the run that left it.**
**Every destructive act goes through one confirmation, one surface with four callers**: `removal/` decides it and `screens/removal-screen.tsx` draws the ask, a ruled block in the `status.due` hue saying what goes, the act and the way back, both answers as choice controls.
**Deleting an account is typed out first and no other caller is**, case and surrounding whitespace forgiven and nothing else, and `useRemoval` refuses to run the act while the words do not match.
A field a gardener names something in stays on the glass; see "Things that are load bearing".
**Notifications are a view of their own, and every one of them is adjustable.**
**The app asks to be allowed to send after the first job is finished, never at launch**, and `notify/asking.ts` is that rule and it is pure.
**A gardener can change their city, and what a change reaches is a new bed and nothing else.**
**A gardener's time investment is the one input that changes how much work they get**, written by `set_time_investment` through `you/use-time-investment.ts`; see "Things that are load bearing" for the curve.
**The Account screen is a list of rows.**
**The task detail view is a screen pushed over the Tasks tab, never a fifth destination**, and `day/detail.ts` decides it.
**Two surfaces state a figure in the design system's data table, and exactly one component draws it**, which is `ui/figures-table.tsx`, taking a name and an answer as runs so a row can say `1.5 m` by `1 m`.
**The season sheet is the one surface that shows a whole season, and it has no close control.**
**So every scrim carries a name**: `SheetSurface` takes `dismissLabel` as a required prop, each name says what pressing it does, and each is marked as an extension because the design system publishes no name for a scrim.
**How much growing is left is counted off the climate cell, never off the compiled season**, and `seasonPosition` in `day/season.ts` is the one place it is counted, beside `placeOf`.
**The Garden tab draws no picture at all.**
**A plant opens, and its own screen is where a plant's own detail is drawn**: `garden/plant.ts` decides where it stands, every job open on it today, the two days its sowing is waiting on, how many plants stand here with the one way to add more, and the container's own settings.
**The garden ladder is a set of counts and each is a named constant with its reason.**
**A space card names what fits whole and then counts the rest, and no crop name is ever cut in half.**
**A weekday names a date only where the surface is bounded to a week**, so the window bar writes `Tue 20` and anything reaching as far ahead as the season takes `dayAndShortMonth`.
**A group is one planting, and it is what every tap on the garden acts on.**
**The diary is one book for the whole garden, filed by date and never by bed or pot.**
**What the gardener answered lives above the tab bar, appended and never edited**, in `record/`, in the shape `task_status_events` has: the day the work happened, which the diary files against, and the instant we heard, which nothing shows.
**The device is where an answer is true, and the database is where it is sent afterwards.**
**A garden comes back after a reinstall, and the device is asked before the database is**, through `garden/restore.ts` and `garden/read-garden.ts`, run only where the device holds no season.
**A read that failed says which of six ways it failed, and a gardener is told one of four things about it.**
**Keeping the control is the rule and taking it away is the exception**: a reply the database wrote reaches `refused` only where its own code is on `REFUSES_THIS_READ_FOR_GOOD` in `restore.ts`, read off the code and never off the status, because a status is too coarse to carry the difference and a table the schema cache has not got looks exactly like a table that is not there.
**Every count of these lists is either guarded by `garden/read-failure.test.ts` or is not written as a number at all.**
**A question is a job on the day, and it is answered about the job underneath it.**
**A surface held back is a named constant with a date and a reason on it, and there is one left**, which is `PLANS_ARE_IN_FORCE` in `entitlement/plan.ts`, and it is false.
**Expo commands run inside the app, never at the repository root**, because `expo` resolves from `apps/app` and not from the root.
**Building the native project here writes `apps/app/android`, and the gate ignores that directory on purpose.**
**What moves the EAS fingerprint is worth knowing before promising a delivery, because a moved fingerprint orphans every installed build from every future update.**
**A value only an EAS build worker knows may never reach the fingerprint**, because two machines take that hash and EAS errors a build whose two answers disagree: `apps/app/fingerprint.config.js` takes `extra.buildCommit` back out and nothing else, the rest of `extra` is hashed so a field added there is inside the runtime version, and `fingerprint-off-the-build-worker.test.ts` is what holds both halves over the real fingerprint; `docs/eas-fingerprint-and-the-build-commit-2026-09-13.md` is the reading.
**That guard needs no list of names**, because `apps/app/a-build-workers-environment.js` stands a build worker's whole environment in place of this machine's, so a name nobody declared turns the suite red rather than a build; `NAMES_ONLY_A_BUILD_WORKER_SETS` is the declared half beside it, and what neither can see is written above the tests that read it.
**The Expo packages move together, on the patch line the installed SDK asks for, and `npx expo-doctor` is the check.**
**Updates, not rebuilds, for JavaScript.**
**Run it by hand with `--ref`.**

```
pnpm eas workflow:run .eas/workflows/internal-android.yml --ref main
```

**The pipeline lives on EAS, not in GitHub Actions**, in `apps/app/.eas/workflows/` beside `eas.json` as Expo requires, and `Base directory` in the project's GitHub settings has to be `apps/app`.
**The signing key and the OAuth client are a pair.**

## The app's environment

The repository has two environment files at its root and neither is in git: `.env` is what local work and a `development` build read, and `.env.production` is what a production build reads.
`.env.example` and `.env.production.example` are their shapes, are in git, and hold no real value.

**Both files carry the same names, so the file is what says which environment a value belongs to.**
**`apps/app/src/env-contract.ts` is the Zod schema every reader uses, and it is the allow list.**
Expo reads `.env` from the project directory rather than the workspace root, so `apps/app/build-env.ts` reads the root files explicitly and `app.config.ts` publishes the result into the manifest's `extra`.
**A file is parsed rather than loaded into `process.env`, deliberately**, because `.env` also holds a dead `EXPO_TOKEN` that shadows the working credential and makes every `eas` command answer `Entity not authorized` as though the account were at fault.
The working credential is exported from `~/.config/expo/token` by `~/.bashrc`, so an ordinary shell already carries it; nothing here may load `.env` into the process before running an Expo command.
**An EAS worker cannot read either file, so `pnpm app:env:push` copies the declared values up to the three EAS environments** and is the only thing that writes them; run it after changing any of them and before the first `production` build.
**An address is established from the deployment record and never from the name**, because every subdomain of `tedsimonian.dev` resolves to Vercel's edge whether or not a deployment stands behind one, so a dead name answers 404 with `DEPLOYMENT_NOT_FOUND` rather than failing to resolve.
404 is a name with nothing behind it, and 405 on `GET` beside 401 on `DELETE` is the route's own guard answering; `vercel inspect <url>` is the record behind that probe.

## Measuring the product

`apps/app/src/analytics` is the whole of it: `events.ts`, `installation.ts`, `flags.ts`, `payload.ts` and `analytics.ts` are pure and take the platform as an argument, and the rest is wiring.
**Nothing is drawn.**

**Nothing personal can travel, and that is a property of the design rather than a rule somebody keeps.**
The event vocabulary is closed in the type system, **there is deliberately no shape for free text at all** so a container label, a town, a crop name and a diary line cannot be expressed, `payload.ts` builds the wire payload by walking `PROPERTIES_BY_EVENT` rather than by reading the event object, and every word list is read off the module that owns it.
**The name a measurement is recorded under belongs to an installation and to nobody**, derived from nothing, and it is a **handset** key: the measurements have to survive `purge_profile` carrying nobody, and a gardener key would be cleared with it and count one installation as two.
**No software development kit, and no native module**, because a client that builds its own property bag defeats a vocabulary closed in the type system; `posthog.ts` is two calls, so the EAS runtime version is untouched and the first build after it is an ordinary update.
**The request's own address is not something the app can withhold, and it is the captain's to settle**: every event carries `$geoip_disable` and `$process_person_profile: false`, and discarding the address itself is a dashboard setting.
**A build with no key configured is every build there has ever been, and it is the case the whole boundary is written around**: both values are optional, nothing is sent until they are recorded, and `configuration.ts` never throws, because measuring the product may never be the reason the product does not start.
**A flag is read at launch and on the two events the app's own clock already reads on, and there is no third trigger.**
**Which arm of an experiment an installation is on is settled by the first reading and never moved**, so a screen cannot change under somebody halfway through a flow, and the arm travels as a `$feature/<key>` property rather than as an identity.
**Four measurements, chosen rather than swept up.**
**The visual harness sends nothing.**

## Third-party notices, and the screen that carried them

**There is no notices screen, and `docs/licensing.md` is the record of what each obligation rests on instead.**
**Do not build a replacement screen**, because taking this one out was the captain's own instruction rather than a consequence of something else.

**Three of the four obligations it carried are met without it, and one is not.**
Both bundled faces carry their own copyright line, licence and address inside their `name` table and ship byte for byte, which is what clause 2 of the Open Font Licence accepts; Google's mark is governed by the branding guidelines `ui/google-button.tsx` satisfies; and Open-Meteo is credited on the Account screen, which is the only place in the product that names it.
**The package licences are the one that is not**: the permissive ones ask for their notice to travel with a distributed copy, and nothing carries them now, so it is a gate on shipping in the same way the non-commercial term on Open-Meteo's free tier is, and both are the captain's to settle.

## The season the app opens on

The engine plans a real season into `tasks` on a schedule, but the app has no reader for one yet, so `tools/season-seed` stands in on the device: it runs the real engine over the committed data one day at a time and writes what the validator released into `apps/app/src/generated/seeded-season.ts`.
Nothing is invented, and `pnpm seed:check` refuses an artefact the curated data would not produce today.

**Three files have to move together**, and `SEED` in `tools/season-seed/src/season.ts` names them: the space fixture, the weather recording for the same cell and first day, and the planting dates inside that fixture.
**The recording has a fixed end and is deliberately not rolled forward.**
**The artefact also carries the crop records the garden plants.**
**The artefact holds candidates, not tasks**, so the app calls `synthesise` on the device and a change to a unit setting re-renders every sentence from the source figures.
**The wire carries what the day decided not to ask for, filtered to a closed vocabulary**: `packages/domain/src/held.ts` closes a set of facts with no prose in them, a hold with no entry carries nothing at all, and `docs/held-reasons.md` is the whole accounting.
**`apps/app/src/held/spoken.ts` is the one place a held reason becomes words**, and `spoken.test.ts` holds each entry to the copy cap, the folk-measure vocabulary, the unit-token vocabulary and the three banned words, at the longest thing a gardener reads rather than at one example.
Silence is an entry too: a kind the app says nothing about is written `null` with the reason beside it, so it is a decision on the record.
**The quiet day's rain sentence is said in the future tense.**
**The horizon is read and never chosen.**
`watered_recently` is what stops it overclaiming, so a day carrying any such note withholds the half whole rather than narrowing it.
**The wire carries the week the plan was built with and what the last rebuild moved**, and a season the current key still reads is lifted rather than migrated, so a field that arrives late throws no plan away.
**`SEASON_KEY` is at `v3`**, moved there on 12 September 2026 by the same decision that cleared every stored garden, because a season written before a container kept its band states figures no rule can honestly re-derive.
**`seasonFromWire()` in `apps/app/src/day/season.ts` is the seam.**
**The seeded season is a fixture, not a fallback.**
**Replaying a recording shortens the forecast each morning**, because the engine reads `forecast.days` as the days ahead of it, so a fixed recording fed whole to a later day plans against weather that has already happened.

## Onboarding

Two flows walk the same screens, in `apps/app/src/onboarding/` and `apps/app/src/screens/onboarding/`: setting up is six steps between signing in and having a garden, and adding a space is five, because where the gardener lives and how long their week is describe the gardener rather than a place.
The pure half decides and the screens draw.

**The flow is five questions and a choice, in the captain's own order, and that is the playtest of 5 September 2026.**
`ALWAYS_ASKED` in `onboarding/space.ts` was ten answers with up to six conditional and is seven with two; the `Fixed`, `ReadBack`, `Facing`, `Purpose` and `Growing` routes all went.
**Every dropped answer is classified rather than merely removed**, because a silent degradation of the season plan is the one unacceptable outcome: `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` holds one row per answer saying whether it is unused, derived, defaulted or defended.
**`steps.ts` is the only thing that knows how many steps there are, and `flow.ts` is the only thing that knows the order.**
**Which way out of step one a gardener takes is decided by whether they have a place, not by which screen they are standing on**, and the typed-town route is a first-class path rather than a fallback; a step that finds it has no place draws `MissingAnswer` rather than an empty fragment.
**Adding a space re-plans from today across every space, under the one shared weekly budget.**
Days before today are kept exactly as they were, and the cell is taken off the stored season rather than derived again, because `guardFrostDates` is not idempotent.
**The plan-moved line is said once, on the first day the day screen is opened after the rebuild**, through `replan.saidOn`, which is one value moving one way rather than a flag with a clearing step.
**A tab the gardener leaves stays mounted, so a screen being drawn is not a screen being read**: there is no `freezeOnBlur`, so anything that must happen when a surface is seen is told through the `showing` prop `navigation.tsx` reads `useIsFocused` for.
**Only the second flow asks for a name.**
**The container step is a table rather than a screen per answer**: `onboardingQuestionsFor` in `questions.ts` narrows `questionsFor`, so a raised bed answers five screens and a pot three, and the Garden tab still reopens all ten.
**The shortlist reads two answers and setting up stopped asking one of them**: `SHORTLIST_SIZE_CURVE` is read at the minutes a week the gardener's answer comes to, and purpose passes a literal `trying_it`, which excludes no category and orders the easiest crop first, so the shipped list does not move.
**The gardener chooses their own plants before the product suggests any**, which is the captain's sixth ask: `Plants` is the whole curated catalogue and it is one step with the shortlist rather than a seventh, because a progress bar promises a number of questions.
**There is no read-back, and the depth verdict went with it**, because the shortlist itself is the surface that says whether a bed is deep enough: `depthSuffices` is unchanged and the row that names a crop the bed is too shallow for says so where the gardener is choosing.
**The catalogue is every plant there is, and one condition matrix decides everything drawn on it.**
`onboarding/conditions.ts` holds eight conditions, the same eight on every card in one order, and the status, the grouping, the colour down the card's edge and the marks are four readings of one report; the set is closed and every table over it is a total `Record`.
`struggleFor` is the first unmet verdict of that report rather than a ladder of its own, so the shortlist and both flows that add a plant read a view of the matrix and can never disagree with it.
**Three marks rather than two**, because a fact nobody has stated is not a fact that is false, and `not_said` never moves a status.
**The grid is derived from what a card has to hold and never from a width band**: `CARD_MIN_WIDTH` is a card's chrome plus two of the widest condition mark, read against the container width rather than the window.
**"Grow it anyway" overrules nine of the eleven refusals and is refused on the other two**, which are `never_reaches_the_ground` and `no_sowing_to_stand_behind`: both are statements about the product rather than about the garden, and honouring either builds a plan that cannot exist.
`CAN_BE_OVERRULED` is the one table both the matrix and the press read, and the struggle handed to the press is the refusing one rather than the first crossed row.
**A press that is honoured has to produce a plan**, so `insisted.ts` offers a sowing from the day the crop was chosen where every window has already shut, gated on the plant having been chosen after the window closed, and `acquire.plant.run_open` dates a bought plant against the last day its run still fits the season.
**Two hard gates are left and both are curation rather than product**, which are the four records marking `sowing.hardening_off_days` low and the crops whose sowing figures are marked low; the way out of each is curating the field.
**Every card the gardener has not taken carries the control at every status**, `GROW_IT` where the crop fits and `GROW_IT_ANYWAY` everywhere else, and a card whose crop is already on the list states `ALREADY_ADDED` on sunken ground instead.
**The photo route is not built.**
**Setting up writes the garden to the device first and to the database second, and the second cannot fail the first.**
**The gardener's climate is derived on the device, from the same archive the tools read**, through the Metro-bundlable `/pure` halves of `@trellis/climate` and `@trellis/weather` and the same `replaySeason` the seed generator calls.
**Every Open-Meteo read asks three times, and every figure in that policy is somebody else's**: `readOpenMeteo` in `packages/open-meteo` holds it for both hosts, the count is PostgREST's own three and the backoff and retryable statuses are Open-Meteo's published client.
**What onboarding may wait on a weather host is measured**, in `docs/open-meteo-response-times.md`: the archive is a computation and the forecast a lookup, so the ceilings in `onboarding/season-for.ts` are 21 s and 5 s, each the slowest that host was measured to answer carried onto a mobile link.

## Things that are load bearing

**Never read the clock inside the engine.**
Every generator rule takes the time as an argument; the wall clock is read at the edge alone, in `tools/simulate/src/cli.ts` and `apps/app/src/clock.ts`.
A phone holds one clock for the whole app and re-reads on the two events that can make the held instant wrong, which are the app returning to the foreground and the phone's own calendar turning over; `useDay`, `useGarden` and `useDiary` all take their instant from it.
**The wall clock is read as the gardener's own time of day, and `instantWithinDay` in `apps/app/src/day/calendar.ts` is the one translation.**
**A test fixture builds a clock from local parts and never from an ISO `Z` instant**, which is `localMorningOf`; sweep `TZ=UTC`, `TZ=Asia/Seoul` and `TZ=America/Chicago` when touching anything that reads a date.
**A window ends at an instant and the day the gardener is told is the day before it**, which is `lastUsableDate` in `@trellis/domain`, read in UTC because every window is placed on a UTC day boundary; eight readers take it and the end instant itself is never named to anybody.
**A day named as a deadline lasts the whole of that day**, which is `lastDayHasPassed` and `endOfLastDay` beside it, the inverse of `lastUsableDate`; eight comparisons take it.
**Every window rule reads the same frame, which is `passDay(context)`.**
`candidateId` and the greenhouse thermometer's own age are the two deliberate readers of `context.at` left, and each says why where it is made.
**The day the screen is about is today, and there is no fallback to anything else.**
**The day says how long the gardener has been away, and it is the only surface that can**, in `apps/app/src/day/away.ts`: three shapes, seven days before it is said at all and a whole growing season before the count of days gives way to naming a month, said once on the first morning back.
**A weekday names a date only where the gap is under a week**, which is `nearDayName`; seven days ago is the same weekday as today.
**The forecast is fetched again on the two events the clock reads on, and the plan is rebuilt with it.**
**A blank weather line is never drawn on its own**: the day measures how far the recording reaches with `lastForecastDateBy`, which is the last row at or before the day being shown, and a season with no weather at all is the `neverKnown` band, which names no day and outranks both freshness bands.
**The engine's serverless entry is bundled and it is the only bundle Node ever runs**, because Vercel's Node builder does not compile TypeScript reached through `node_modules`; `apps/engine/api/inngest.js` is two committed lines re-exporting the build, because Vercel matches `api/` against the tree it cloned before any build command runs.
**An answer the whole app follows is one module-scope store, never a mount effect**: `signals.ts` holds the listener bookkeeping, `device-signals.ts` the two platform calls, and every screen reads through `useSyncExternalStore`.
**Never hand-edit a generated file.**
`packages/domain/src/generated/`, `apps/curator/src/generated/`, `tools/codegen/src/generated/` and `0001_enums.sql` come from `data/enums/*.yaml`; `packages/design-tokens/src/generated/` from the design system; `apps/app/src/generated/seeded-season.ts` from the curated data through the engine; `apps/app/assets/brand/` from `packages/app-mark`; `tools/simulator-figures/src/generated/` from the season simulator.
`tools/artefacts` is what all five write and check through, so there is one implementation of the drift report.
**Reading the curated world is `@trellis/garden-loader`, and every tool reads through it**; the terrain guard lives inside `loadGuardedCell` so an edge that plans against a cell cannot forget it.
**A new task family needs a completion verb, or the build stops**: `COMPLETION_VERB_BY_FAMILY` is a total `Record<TaskFamily, string>`, in the engine because the app and the engine both say it and must say it identically, and there is deliberately no flat fallback sentence.
**The two unit settings live on the account, and the device holds a copy.**
**Null in either unit column means nobody has answered and is not the same as metric**; `unitPreferencesOf` fills a null half with the unit the figure is stored in, and no country rule is restated in SQL.
**Only the function's own answer may say the account judged a press**: `askingWasAnswered` names the two shapes that are the function answering, and `readWasAnswered` beside it asks whether the database answered, which is what a plain table read needs.
**A press made with no signal is kept and sent when signal comes back**, under `UNIT_PRESS_KEY`: the queue is one press and never a second source of truth, offered again on the two triggers the clock and the reachability watch already publish, and only the account's own refusal is said out loud.
**Every account-setting write goes through `apps/app/src/account-writes.ts`, and one is in the air at a time.**
**A gardener's time investment is the one input that changes how much work they get**: `packages/domain/src/time-investment.ts` normalises an amount, a unit and a period to minutes a week, and `weeklyReleaseCap` reads `WEEKLY_RELEASE_CAP_CURVE` at that figure.
Minutes a week is canonical because the gate is a week; `rejectForVolume` is still the only reader, counted per profile over a trailing week.
**A band is a way in and never a second vocabulary**: `timeInvestmentForBand`, `minutesAWeekForBand` and `bandOfInvestment` are the three doors, and nothing downstream reads a band name to decide anything.
**The volume cap may not withhold a job whose absence costs the plant**, which is `WITHHOLDING_COST_BY_FAMILY`: a sowing and a hardening-off day answer `the_plant`, an acquisition inherits the answer of the job it funds through `fundsJob`, and exempt work is still counted once released.
**Ordering and withholding are two different questions and two different tables**: `BASE_URGENCY_BY_FAMILY` decides which job a gardener is handed first and the table above decides which may be dropped at all.
Both weather interrupts carry `the_plant_but_the_week_costs_more`, which is a judgement re-measured on 21 and 29 August 2026 and kept.
**No feature is locked behind a plan while the MVP is being tested**, the captain's direction of 18 August 2026: `MVP_ALLOWANCES` meters nothing and `PLANS_ARE_IN_FORCE` is the one word that puts the table back.
**The absence of a limit is written as an absence and never as a large number**, and null means the opposite thing on a count and on a meter, so never carry one convention onto the other: a null `Ceiling` is no ceiling and a null `MeteredAllowance` is "this plan pays for none".
**Every figure a check reads comes off the table it was handed.**
**What a plan holds is configuration and it is never schema**: every check takes the allowance table as an argument, and `packages/db/src/entitlements-are-not-schema.test.ts` proves the migrations have no name for a plan, a tier, a ceiling or a trial.
**A cap is enforced where a flow starts, never after the questions have been answered.**
**The count question is the counting panel, and it can express any number a gardener owns.**
**A garden space's purpose is a column nothing in the app fills or reads, and it is kept rather than dropped**: `SHORTLIST_IS_NOT_NARROWED` is that decision on the record, so a bed answered `flowers` is offered the whole list, and `shortlistFor` keeps its parameter because the narrowing is still the design system's published rule.
Keeping the parameter is not the same as the rule being whole: the left-off sentence that named a purpose went on 13 September 2026 with the last surface that could draw it, and `eligibleFor` in `apps/app/src/onboarding/shortlist.ts` states what a caller passing `food` or `flowers` again would now be told wrong, beside the open question of what the stored column is for.
**Archiving is not a naming question**, which the naming card disclaims by name, so nothing here builds it: `garden_spaces.archived_at` exists and the read skips an archived space outright, so archiving today would take the season and the diary with it.
**A field a gardener names something in stays on the glass**, through `ui/keyboard-clear.tsx`, which both `PushedScreen` and `OnboardingFrame` draw their page in: React Native 0.86.2 enables edge to edge unconditionally on Android 16 and an edge-to-edge window is never resized for the keyboard however `adjustResize` is set.
The onboarding column stands inside the page rather than replacing it, because `KeyboardAvoidingView` composes its lift after the style it is given.
**A rename breaks the only way a garden written before the identities existed is recognised, so the older name travels with it**: `identities.ts` keeps a `names` map, written the moment before the device's own copy changes and dropped only once the send has landed.
**A pushed screen that finds no answer draws the ruled card and never returns `null`**, which is `apps/app/src/missing-answer.ts`: four absences, each with its hue and its maintainer's line, and no action on the card because the way back is in the bar over it.
**The fourth absence is the Tasks stack's and it is the one that is not a failure.**
The question behind that card is a question about the day, so it reads `jobsOn` and folds on `jobKey`; anything cheaper makes the sentence false while the day is still handing the gardener the job.
**Adding a plant to a space that already exists asks one question and infers the other two.**
**A crop no container in the space suits is named rather than dropped in silence**, and the answer is said before the press: `unplacedIn` asks while the gardener is still choosing, the control is shut where the bed can hold none of them, and a partial run lands rather than the whole press failing.
That card takes the slate of the resting hue rather than the rust of a failure, because a bed that cannot hold what was ticked is a standing fact rather than something that went wrong, and it is `StandingFailure` rather than a message for the same reason: the sentence is derived from the ticks and a card that took itself away could never say it again.
**A container the gardener chose is never refused at the write.**
**How many plants a container holds is derived, and `plantCountFor` is the one derivation**: the bed's measured ground divided by the square one plant stands in at `sowing.spacing_in_row_cm` read at `.max`, which is the one spacing figure this product ever states.
A container holding more than one crop is shared equally between them; a pot and a bag state no volume a box divides out of, so the answer is the container's own `quantity`; one plant is the floor.
**What a container can hold of a crop is one judgement, and it is `capacityFor` in `packages/task-engine/src/capacity.ts`.**
**A room figure names the fact it was counted from**, through `CAPACITY_BASES`: a bed's ground at its spacing, or one for each container.
The shortlist row states that figure before the press through one vocabulary both it and the `Add more` form read, so the two cannot disagree about a container in words or in arithmetic; a row a container will not hold states none, and the control still plants it.
**Whether a container is already filled is a fact on the container and not a constant**, and it is a different question from `growing_medium`; null is nobody having said and is not false.
**Never invent a number.**
**Absent is not zero either, and a slot left out is the way to say so.**
**A bed nobody has watched carries no sun figure**: `not_sure` at question three writes no `sun_hours_estimate`, the catalogue's sunlight row answers `not_said`, and the bed's settings row states the band that was pressed.
**A template's identifier may not depend on anything that varies day to day.**
**A template is how a job is written and a work group is the job itself**, and `work_group` is a required field on every template, so a split template cannot get a group by omission; `familyOf` is too coarse to stand in for it.
`isTheSameJob` and `jobKey` are the two readers and there is deliberately no third spelling of the question; the app folds on the plant and the engine on the family's own subject grain, and that difference is stated rather than closed.
**A citation is a claim, and one low-confidence field silences the whole task.**
**Anything that offers a crop asks `sowingOutlookFor` before it does, and asks the engine.**
**A bed under glass is a final position and a tray on a bench is not**, which is `canHoldAFinalPosition` and `isFinalPosition` in `packages/domain/src/garden.ts`, both properties of the place rather than of the crop.
**Where a plant is planted out is the place and whether it is hardened off first is the roof**, so `standsInAFinalPosition` and `hardensOffHere` are two gates and both have to move together.
**A crop record states two spacings and they are not interchangeable**, and a record publishing `direct_sow` has to publish `spacing_in_row_cm`, which the linter refuses one without.
**A job's own window is never allowed to outlive the calendar band it was read from**, which is `windowWithinBand`; the waiver is a claim the candidate carries rather than a hole in the family floor.
**One species is one record, and every record says what kind of flower it opens.**
**How a crop is drawn is curated in three uncited fields.**
**The interrupt path handles both ends of the temperature range.**
**A weather job's window ends on the weather, and the card names no night at all.**
**The window ends with the frosty day and never at a time of day.**
**A frost card whose night has gone is spent, and that is two calendar dates rather than an instant**, which is `frostNightHasGone`; three readers take it and each wants the same fact for a different reason.
**A weather card is the one job a fresher candidate replaces rather than repeats**, which is `supersededWeatherTasks`: the invariant both writers hold is that the gardener never has two cards about one night and never fewer than one, so a replacement that did not survive leaves the stale card standing.
A job the gardener has answered is never replaced, which is the phone's problem alone, and `frostNightIsAfter` is what stops an answered card about a later night refusing tonight's.
**A weather card the day no longer proposes is taken back**, which is `unjustifiedWeatherTasks`: five conditions, and a sixth that is not in the request, which is that a card is never taken back on its own last day, because there is no later pass to put it back.
**A card whose own day the pass has no answer about is neither taken back nor replaced**, which is `theCardsDayWasAnswered` in `answered-day.ts`, asked by the withdrawal and the supersession alike: a day missing from the forecast is silence for every family, and a present row is read for the one figure that family turns on, so silence is never grounds for removing something the gardener was already told.
**And the card it keeps may not refuse a candidate about another day**, which is `speaksForTheCandidatesDay` beside it, asked by `rejectForDuplicate`: a weather window closes on the event rather than on a day, so the kept card overlaps a candidate about a quite different day and refused it as a repeat, and two cards about two days is what the invariant permits because what it forbids is two about one.
It is asked of every weather family and never of frost alone, because `heat.protect` has the identical shape.
**What may not ask it says so where it stands**, which is `frostNightHasGone`, `unsettledIn` and the expiry sweep: each is about a day already behind the garden or about the gardener's own answer rather than about the weather, so asking would strand a card rather than protect one.
**The sentence a cancellation leaves in the book is the rule's own where the rule has one**, through `HeldCandidate.said`, and `the weather that justified it has changed` is what a withdrawal no rule spoke about is filed under rather than what every withdrawal says.
**A job whose act is one act over a bed speaks for a crop in a container and never for one plant**, which is `JOB_SUBJECT_BY_FAMILY`; the frost interrupt is one grain coarser, the container whatever crop is standing in it, because the sheet does not ask what is under it.
**What the shade is standing until is a fact on the garden.**
**Which crops face the night and which face the day are two different gates**, which is `facesTheNight` and `standsInTheForecast`: a greenhouse never suppresses a frost warning and by day no heat figure from the outdoor forecast can be stated about its interior.
**The units layer has no interval unit, so never render a temperature difference through it.**
**A crop has two outdoor sowing windows and only the first is curated**, and `sowing.late_sowing_habit` is what says whether the second exists and how it is dated; the six uncurated records each carry the whole reading in their own conflict note, so do not re-run that search without reading them.
**Succession follows the confirmations and stops before the frost.**
**A crop can begin at a seed or at a bought plant, and the beginning is a property of the planting.**
**Two answers make a planting `active`, one per beginning.**
**A planting can end, and three different authors write the ending.**
**The frost that ends a plant is the one of its own season, read off `started_on`.**
**An ending is a fact about a day, so it is read at the frost day and never at the day being asked about.**
**A fourth author asks, because a crop picked again and again has no ending anything can work out.**
**The spine is walked by `packages/task-engine/src/stage.ts`, and it advances on what is known rather than on what is likely**: only `elapsed_days` moves a planting inside `standingOn`, and `typical_duration_days` is deliberately not a substitute.
**A `user_observation` gate is asked as a job.**
**"Not yet" is a fourth answer, not a deferral and not a refusal.**
**Where a seed went is a fact about the planting.**
**One planting reaches one sowing rule and never both, and the planting's own `raised_under_cover` is what decides which**, which is `sowingRouteFor`; where nobody has answered, only a crop whose record states one way of starting is sown at all.
**A pick the product can plan no route for still records one**, which is `insistedRouteFor`, read where the pick is made: it is the route of the sowing `insisted.ts` would honour, so a press taken through "Grow it anyway" never writes a planting no sowing rule will speak for.
**The seeded fixture is a bad witness for anything about the planting lifecycle**, because three of its four plantings are hand-written `active`; prove a lifecycle claim on a garden built the way onboarding builds one.
**Hardening off is a run of daily cards, derived and counted from what the gardener confirmed.**
**A sowing under cover is a promise to plant out, and the product does not make one it cannot keep**, which is `reachesTheGround`.
**A climate cell records what was measured and the terrain guard decides what to plan against**, applied where a cell is read rather than where it is derived, so `data/climate` stays a measurement.
**A container and its fill are two questions.**
**The frost dates and the hardiness zone are checked against the published sources** in `docs/climate-validation.md`; changing a frost constant fails that test.
**The weather line is a closed set of five shapes, and the first one that fits is the whole line.**
**The day bar takes a second row when the date and the weather will not share one.**
**The forecast row carries wind and reference evapotranspiration.**
**Never state a folk measure.**
Design system amendment A5: every dimension stated to a gardener is a number with a unit, and the vocabulary is `packages/crop-schema/src/folk-measures.json`, read by an ESLint rule over the prose files and by `gardenerProse()` over the YAML.
Add to the file list in `eslint.config.mjs` the moment the product speaks from a new file.
**Never write a unit into a string.**
Amendment A6: `formatMeasurement` is the only place a number and a unit are joined, a template declares which slots are measurements, and a task stores the source's own figures and re-renders.
State the source's own number, never round finer than its precision, and never so coarse that a length reads as zero; curated prose carries `{{21.1 C}}`.
**A released task carries the words it was promoted with, and what a gardener is told is written again from its figures**, which is `retell`: it is total and falls back whole, and `synthesise` and `retell` are one function underneath.
**A diary entry quotes the stored headline rather than retelling it.**
**Never write a calendar date into a sentence, and `dayAndShortMonth` is the one form.**
**A comparison made in one unit and stated in another has to allow for both roundings**, which is `depthSuffices` and `DEPTH_ROUNDING_CM`; the sentence states the requirement once where both figures would read the same.
**An open band is planned at its floor, and only the top of a size band table is ever open**: `Under 10 cm` is nought to ten and is planned at its middle like any closed band, so no figure derived from a band exceeds what the gardener said.
**A container stores the band the gardener pressed beside the centimetres it means**, so a changed derivation moves every figure without anything guessing which band an old number came from; `packages/domain/src/container-size.ts` holds the tables, the answer and `redrawn`, and an absent band means somebody stated the figure itself.
**Frost is named in words, and every figure below freezing is marked.**
**A task carries four copy fields outside the diary and two of them are capped.**
**A container label may be plural, so no template makes it the subject of a verb.**
**A figure and the noun after it agree, and the template writes both.**
**The status kicker's cap is derived from the container floor and it is 27.**
**A status is one decision, and the hue, the glyph and the words are all read from it.**
**A task that says "get this" is dated backwards from the job that needs it.**
**What one acquisition job covers is stated once and read from both ends.**
**A sowing window has two ends and an acquisition reads both.**
**A job that pays for another is released ahead of it**, which is `orderForRelease`; fix an ordering fault here and never by raising `TASK_VOLUME_CAPS`, which is a promise about how much the product asks of somebody.
**The day's temperature is the median of four national models, never Open-Meteo's own pick**, because `best_match` chooses a different national model per location and every fixture here is Minneapolis.
**A day no national model answered for keeps its place and says that nobody answered**, which is `frostUnansweredDaySchema` beside `frostAnsweredDaySchema`: `ForecastDay` is the union of the two, so no reader can read a probability, a band or a count without asking first, and `frostWasAnswered` is the one place that question is asked.
**`frost_member_count` counts the members that really answered and is never raised to reach one**, nought included, and the row for such a night states no probability rather than a nought that would read as every model agreeing the night is safe.
**A plan is anchored on the day being planned and never on the first row of the forecast**, which is `SeasonInput.from`: a forecast the source gave an incomplete reading for can open on tomorrow, and a plan that opened with it left today in neither half of a rebuild, taking the cards on it and the diary filed against it.
**A forecast row is not a calendar day, and the type is what says so.**
A recording is a list of the days that were forecast and never a run of consecutive ones, because a day the source gave an incomplete reading for is missing from the middle of it, so a rule reads `ForecastReading` rather than the wire's own array: a day is reached by date, adjacency is asked of `dayAfter`, and a stretch states its own `daysReached` instead of leaving anybody to count rows.
`packages/domain/src/forecast-reading.ts` is the type and `readForecast` is the one crossing, made where a forecast is fetched, parsed or read off a stored season; the wire keeps the array, because that is what a recording is.
`packages/task-engine/src/a-forecast-row-is-not-a-calendar-day.test.ts` is the fixture holding the three shapes that used to compile, and the repository-wide typecheck is what fails when one of them starts compiling again.
The run and the window a card takes from it are two readings of it, and only the run stops there: `lastHotDayFrom` beside it spans a forecast cool day on purpose, so a heat card's own window can still reach across a day nothing forecast.
**A forecast that reaches a day and holds no row for it is silence, and a forecast that stops before the day is the ordinary distance of a plan**, which is `GenerationContext.forecastReach` and never a count of rows: it is stated where the whole forecast was still in hand, by `forecastFrom` in `packages/task-engine/src/replay.ts`, which reaches every day up to the last row of the recording it sliced, and by the pass assembly in `apps/engine`, which plans one day against a forecast issued for that day and so always reaches today; `hardeningWeatherHold` is the one reader, because hardening off is the weather family whose run reaches past the forecast horizon and a hold on every day past it would take the family out of the forward plan.
**Each stated temperature says where it came from, and the two say it apart**, which is `temperature_min_source` and `temperature_max_source`: the two fall back to the `best_match` aggregate on their own, the minimum is the figure the frost warning turns on, and one label over the pair would mark a genuine median as a fallback.
**The free tier of Open-Meteo is non-commercial.**
**The app bundle carries an address and a publishable key for each service and nothing else**; `env-contract.ts` is an allow list rather than a check, because Zod strips what it does not declare.
**The signed-in session lives in the phone's keystore, split across entries.**
**`apps/app` is bundled by Metro, not resolved by Node**: local imports carry no `.js`, the two build-time modules at the app's root are the exception, and `metro.config.js` rewrites a workspace package's `.js` request to the extensionless form.
A package the app reaches keeps its file reading behind a separate entry point, which is why `packages/task-engine` imports `@trellis/crop-schema/pure`.
**A module-scope throw inside a static `import` cannot be caught by the module that imports it**, so `apps/app/index.ts` loads the app with a `require`, which is a statement and stays where it is written.
**Never name `expo-env.d.ts` or the generated Expo types in the app's `include`**, or `expo start` reformats `tsconfig.json` and deletes every comment in it.
**The app's own source gets Hermes globals and nothing else**, with `no-undef` switched back on for exactly those files, because the program inherits the DOM library and `localStorage` typechecks and crashes on the phone.
**The React Compiler memoises the app, so nothing memoises it by hand**; a new `useMemo` needs profiler evidence.
**A setter takes the previous value from React, never from the render it was drawn in.**
**Every change to the season stores the whole season**, measured at 1.3 ms of JavaScript for the larger garden, which is not a lag anybody feels; `docs/season-write-cost.md` holds the figures and the fix that was therefore not built.
**The plan is trimmed back to the season the gardener is standing in.**
The boundary is the garden's rather than the calendar's, held back `PLAN_CARRY_DAYS` behind today because both `openIn` and `releasedInTheWeekBefore` reach backwards out of a rebuild.

## The design system

**The design system is the source of truth for anything a user sees.**
A silent one-off is the exact failure the system exists to prevent, and `docs/design-requests/` is where an extension is staged for hand-back.
**A design request is a dated record of what was asked on a day and never a statement of how the product behaves now**, so it is read against the design system and the code rather than believed over them; `docs/design-requests/README.md` is the convention, including the header block every request carries and the closing line one gets when its ask lands.

**One card is behind the rule it draws, and it is `screens-at-every-width.html`**: its container drawings are the capped column the captain reversed on 17 August 2026, and they are the redrawing that decision is still waiting for.
The card carries that warning itself and states no token removed at version 4.0.0 as a live cap, and its rail half was redrawn on 5 September 2026, so it is the container arrangement alone that is behind.

**A design card's literal is not the token.**
**The outdoor floor is two figures and neither of them is 15**: 17 for instructions a gardener follows while holding a trowel and 12 for everything else, which only capitals may reach, with `legend` at 13 the one sentence-case step below 15.
**A CSS rule the design system writes on one property has to arrive whole.**
**Token version 3.0.0 settled the line weights.**
**A focus ring is an outline rather than a border, so it has a scale of its own**, which is `focus.ringWidth`, `focus.ringOffset` and `focus.haloWidth`; an accessibility surface is not thinned to settle a question about borders.
**An inline mark beside text is `icon.size.sm`, and that is a floor rather than a size judged against the words.**
A chip that only states a fact is `layout.labelChipHeight`, and a chip you tick is a control and takes the touch floor.

**The tokens are in the repository, as `@trellis/design-tokens`**, and every file under `packages/design-tokens/src/generated/` is generated: the design system's two source files byte for byte, the typed module the app imports, the one sunlight figure the theme rule reads, and a SHA-256 of each source.
`pnpm design:pull` regenerates all five, **only firstmate pulls from the live design project**, and `pnpm design:check` is the offline half that fails when the five artefacts no longer agree.
**The drift check compares content and never the version**, because two copies both reading 3.3.0 differed at a `usage` string on 2026-08-13, and `usage` decides which type step a heading takes; the report names the key paths that moved and quotes both sides.
**The lint rules are what hold the policy up**: `tools/design-sync/eslint-design-rules.json` bans a hex colour, an off-scale size and a size worked out by arithmetic in `apps/app/**/*.tsx`, and the same file is what `tools/design-sync` tests.
`no-restricted-syntax` replaces its option array per file rather than merging, so any block that adds a selector carries `NO_WALL_CLOCK` forward itself.

**Every control is drawn with `apps/app/src/ui/pressable.tsx`, which carries the focus ring**, and ESLint refuses React Native's own `Pressable` everywhere else under `apps/app/src`, so a new control gets the ring by writing the import every other control writes.
**A shape inside an SVG is the one control that ban cannot see, so never give one `onPress`.**
**A glyph in a flex row must be given a box of its own size**, because a bare `<svg>` on the web is a flex item with the CSS default of shrinking while Yoga defaults to not shrinking, so a phone draws it right and only the picture is wrong.
**A mark the design system draws as a pseudo-element takes no space, and its counterpart may not take any either.**
**How far a heading stands under what precedes it is the caller's answer, not the heading's**, which is `TITLE_GAP_ABOVE`.
**A component that fills its parent through style alone is drawn wrong in the browser**: an `svg` stating no width takes its 300px intrinsic width however its insets read, so state `width` and `height` on a new one.
**A mark that promises a destination is drawn only where the destination exists.**
**A control drawn under the touch floor reaches past its own ink and is never grown to meet it**, through `hitSlop`, because 48 is the pressable area rather than the drawn control.
**Two faces are bundled and a step that names one is only safe because of a gate**: a family React Native cannot find substitutes rather than failing, so `BundledFontGate` holds the first frame until both are registered.
Never draw a text step with a family and never name `System`: the absence is what leaves San Francisco and Roboto to the platform.
**The one control this product does not own is the Sign in with Google button.**
**Which display step a heading takes is decided by the step's own `usage` string, never by measuring the card.**
**The task card headline is the one heading that splits by surface**, settled 2026-08-11: the serif `displayStage` on the day, where one job is the subject of the whole screen, and the text family in any list.

## The theme

**Theme is a condition rather than a preference, and the condition is measured.**
Both palettes ship; `apps/app/src/ambient-scheme.ts` decides which is drawn and is pure TypeScript, because the failure that matters happens on a phone in a garden.
**The lux ceilings are data rather than a threshold somebody chose**: `sunlight-results.json` records where every foreground-and-background pair drops through its floor, the dark palette gives out at 12,250 lux and the light one at 28,000, and `LIGHT_ABOVE_LUX` is the design system's own threshold capped by that measurement.
Dark is never the outdoor theme and the app enforces it.
**On iOS the gardener's setting wins when the light cannot be read**, the captain's decision of 2026-08-09: no guessing and no silent switch, so an explicit Light or Dark survives untouched and never falls back to the phone's own appearance.
**The palette change is a cross fade through the incoming canvas rather than two stacked trees**, which is why `useScheme()` lags `useTheme().scheme` and why the per-scheme stylesheets matter: the frame where every row restyles happens behind the cover.
**One part of the theme card is still not built**, which is the one-time band said the first time the light overrules a setting.

## Motion

**Every animation reads its curve and its duration from the tokens, through `apps/app/src/motion.ts`**, where `ARRIVING` and `LEAVING` are the system's two curves.
`motionDuration(ms, reduced)` collapses every duration to `motion.reducedDuration` rather than skipping the animation, so one code path reaches one end state; `use-reduced-motion.ts` subscribes rather than reading once.
**A shadow token is a pair rather than a value**, so it is read through `apps/app/src/ui/elevation.ts`: setting both halves is harmless until somebody tunes the one their phone throws away.

## The two test suites

`vitest.config.ts` declares two projects and the file extension is the line between them.
**`pure` is `*.test.ts`, plain Node, no React and no React Native.**
**`drawn` is `*.test.tsx` and mounts real components**, rooted in `apps/app` and running on `vitest-native`, which Flow-strips React Native's own source with the project's Babel preset and mocks only the native boundary.
**Do not sweep the app adding component tests.**
**`screens/onboarding-walkthrough.test.tsx` is the one test that walks the app the way a person does.**
A walk cannot press its way through the navigator, so it presses each half, and React Navigation is a stand-in here in full: `initialState` is ignored and a route's parameters can only come from `initialParams`.
**A mock factory is typed only where the module is named as an `import`**, and `vi.mock('./x', ...)` types nothing at all, so write the `import` form for a new mock of a module this repository owns.
What a drawn test needs to know: `render` is asynchronous and drives updates inside `act`; the clock is one module-scope object, so `vitest.setup.ts` unmounts after each test; reach the platform through public React Native rather than through internals; `react-native-safe-area-context` is replaced wholesale, so a test that says what the phone reserved has to `vi.mock` it; `Animated` finishes instantly, so `motion.test-helper.ts` holds every animation and releases them one at a time; and the zone cannot be changed, so a test that has to stand in two zones is a pure test.
**The engine's readers are proved against the real migrations rather than against a query written for the occasion**, through a PostgREST stand-in over an in-process PostgreSQL, so a garden written by `create_garden` as the signed-in role is read back as `trellis_app` and compared with the garden that went in.

## The visual harness

`pnpm shots:app` photographs every app surface at the phone's own size in both palettes, and `pnpm shots compare` judges each against a reference; `tools/visual-harness/README.md` says what the comparison proves and `SURFACES.md` names every surface.
**There are two references and they answer two different questions, so a run says which it asked**: `cards` is the design system's own drawings, so a green run means the app is drawn as the card draws it, and `baseline` is the frozen photograph of the app, so a green run means nothing has moved since that freeze and says nothing about the design.
`known-wrong.ts` is the register of what was already wrong when those pictures were frozen.
**The cards side photographs one phone specimen cut out of the card and never the page around it**, out of `tools/visual-harness/cards/`, which is vendored because reaching the design project needs a credential and CI deliberately has none; `pnpm cards:pull` refreshes it and what it copies is derived from the catalogue rather than listed.
**The stylesheet assertion is part of the capture rather than something a person remembers**, because a card served without `ds-shared.css` scores as catastrophic drift rather than as the missing file it is; the palette is set by writing `data-theme` and never by pressing the card's own theme bar.
**An app surface the cards have no counterpart for is reported as unreferenced with its own reason and never dropped from the report.**
**A picture cannot see a sentence swapped for another sentence, so the words are read as words and frozen beside it**: every capture writes a `.txt` of the same name, and the same walk answers the readiness gate, so there is one definition of what a person can read.
**A reading opens by naming the picture it was read off**, as `picture sha256:<digest>`, because the two halves did come apart once and the run called all 134 pairs matching; `frozen-together.test.ts` walks the checked-in baseline in `pnpm test`, which is the reader that would have caught it.
Commit every file `pnpm shots baseline` wrote and never a subset.
**A surface is reached once and photographed in both palettes from that one visit.**
**One visit costs a repaint**, because the browser carries a raster over from the palette before it; `docs/visual-comparison-capture-determinism-2026-08-29.md` is the measurement, and it is the instrument rather than the app.
**No surface asks the shutter to open on a moving page.**
**Every difference is accounted for before a refreeze.**
`pnpm shots compare` reports and does not gate, so reading every difference is the whole of what stands between a refreeze and a defect recorded as correct.
**A wave of branches refreezes once, on `main`, after the whole wave has landed.**
**The set was refrozen whole on 13 September 2026**, and `docs/visual-refreeze-2026-09-13.md` names every one of the 74 differences it blessed against the merge it came from.
**`garden-out-of-reach` is the one surface stale since that pass**, in both palettes, because the way out drawn under it the same day is in none of those pictures.
**A commit that touches `baseline/` is not necessarily a refreeze**, so read the last full one rather than the last commit: three commits after #357 looked like refreezes and were two sets of deletions and one two-surface partial, which is what left the 5 to 7 September wave stale under the 11 to 12 September one.
**Nothing under the harness reads the wall clock, and both pinned clocks are local rather than UTC.**
**`--capture` never refreshes a picture that is already on disk.** unless it is `all`, so `--capture missing` after a code change judges the picture from before it.
**`--via device` drives the captain's own phone rather than photographing whatever is open**, and it is the only route that sees more than one width; the shutter opens only after the tab bar proves which surface is on screen and `dumpsys window` proves the app is the focused window.
**A surface may never be keyed to a sentence the seeded season can move**, because that season is real data replayed against the wall clock; a surface that needs the job's own words stands on a fixture garden that states it, and `keyedToAJobNobodyStated` is the catalogue check.
**A surface says which module the line it waits on is written in and which binding draws it, and a browser run refuses to start where that module no longer writes it whole or that binding can no longer reach it**, through `writtenIn`, `drawnBy` and `refuseCopyNobodyDraws`, which reads the working tree and so never refuses a phone run, catches a line that moved to another screen, one that moved to another module and one that died with its words, and misses a line the screen assembles at run time or reads back off the device, one an older installed build never carried, and a longer sentence standing in for any of the nine declared fragments; the harness README names all three.
**The divergence register is empty, and the bar for the first entry back is higher than it was.**
**The browser antialiases the two sides differently, so the harness turns subpixel text off.**
**Width is an axis of the capture and `--frame` is how another one is asked for.**
**The app has a web target and it exists only for this.**
**A surface names which fixture garden it wants, and `harness-garden.ts` holds them all.**
**The fixture garden plants what the prototype planted, out of the whole curated catalogue.**
**Onboarding, sign-in and sign-out are photographed by naming the screen or the state rather than by walking to them.**
**A picture says nothing true about the network until the harness asks a host the page can reach.**
**What proves the app is ready is the router rather than any sentence.**
**A surface whose groups wait on reads of their own names one row per gated group.**
**A stand-in names its own file, and it is the only import in the app that names one.**
**The harness flag decides which stand-in is in the bundle and the platform decides what it answers where no state was named**, so a stand-in that only ever read through its own `catch` is dead rather than correct; `harness-inertness.test.ts` is the gate that no real module names a stand-in.
**The browser can only write into the system temporary directory**, so `screenshot` captures into `os.tmpdir()` and copies the file out; never point the browser straight at the destination.
**The focus ring is in every picture reached by a press.**
**Both sides are drawn in one pinned sans face, served out of the harness.**
**One check the harness makes is not about words.**
**A signed-in surface either holds the seeded season or names what the read of the garden answered**, or it draws the garden-read failure screen where its own screen belongs; `readsTheRealDatabase` is the rule and `surfaces.test.ts` runs it over the catalogue.
**Neither command belongs in `ci.yml`.**
**Two versions stand between a commit and a picture and the workflow pins both**, the wrapper and the browser server underneath it, because a server the wrapper resolves per spawn made `screenshot` print a path, exit 0 and write no file.
**A worktree the pool has handed out before carries a Metro cache from whoever had it last**, and clearing `node_modules/.cache/visual-harness-metro` is what stops it failing as a refused session.
**Pass `--port` when another session in this pool may be capturing**, and a capture that needs a stand-in has to start its own dev server, so `refuseReusedServer` stops a run rather than photographing the app's own garden under a fixture's name.
**`--via device` photographs the build installed on the handset and never the working tree.**

## Continuous integration

`.github/workflows/ci.yml` runs the gate on every pull request and on a push to `main`, in the same fail-fast order, then `pnpm test` and `pnpm db:verify`.
**It needs no service and no credential**, because every check reads committed data and the migrations are applied to an in-process PostgreSQL; a step that needs a secret does not belong in this workflow.
That workflow checks the code and the EAS workflows build and ship the app, so anything that builds, tests on a device or publishes an update belongs in `apps/app/.eas/workflows/` and never in `.github/workflows/`.
`.github/workflows/visual-comparison.yml` is the one workflow that starts a service and **nothing starts it any more**, by the captain's decision of 4 September 2026, because it reports rather than gates and the minutes were not worth spending.
`scripts/dev-setup.sh` is the prerequisites walkthrough for a new machine and `--check` reports without changing anything; everything above its `STAGES` marker is a shared library and is never hand-edited.

**A red check can say nothing at all about the branch it is on, and a job with no executed steps is the tell.**
A job that fails having executed zero steps never started, because the forge refused it a runner, which is a fact about the account rather than about the code: re-running, rebasing or reading the diff answers nothing, and the branch is neither green nor red until a runner takes it.
The reason is in the check-run annotation, and the annotation is addressed by the check-run id rather than the job id; reading that path with the job id gets a 404, which reads as "no annotation" rather than as "wrong id".

## Working in a worktree of this repository

**Never run `git stash` here.**
Several agents work this repository at once, each in its own treehouse worktree, and every worktree of one clone shares a single `refs/stash`, so a stash pushed in one is `stash@{0}` in all of them.
Measured on 21 August 2026: two workers stashed within twenty seconds of each other and each popped the other's work into their own tree.
To read the committed behaviour of a file while your own change is in the tree, use `git show <ref>:<path>` or `git checkout <ref> -- <path>` and put your own version back the same way.
Recovering from it is `git fsck --unreachable`, then `git stash store <commit>` to put the other worker's entry back on the list before touching anything.

## Agent skills

Issues live as GitHub issues on `tedsimonian/trellis`, driven through the `gh` CLI; see `docs/agents/issue-tracker.md`.
The five canonical triage roles keep their default label strings; see `docs/agents/triage-labels.md`.
Domain docs are single-context, one `CONTEXT.md` and one `docs/adr/` at the root for the whole workspace; see `docs/agents/domain.md`.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones, and keep entries concise.
**This file is attached to every session that reads a file under this project, so its size is a cost every agent pays**: it was 785,224 bytes on 12 September 2026, which is about 194,000 tokens per attach, and `docs/agents-md-long-form-2026-09-12.md` is what it was compacted into.
A new entry belongs here when it is a durable fact, an invariant, a convention or a safety boundary a contributor needs in most sessions; dated narration of how a screen used to behave, the evidence behind a decision and the measurement a figure came from belong in the dated document that owns them, with a one-line pointer left here.
