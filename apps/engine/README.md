# @trellis/engine

The service that runs the Trellis task pipeline on a schedule.

It is the only thing in this product that decides _when_, and the only thing that writes a row into `tasks`.
Everything it decides _what_ with is a package that already exists: it imports `@trellis/task-engine`, `@trellis/agent`, `@trellis/climate`, `@trellis/weather` and `@trellis/domain`, and it holds no second copy of any rule in any of them.

## What it does

Four things, and the first two are the same pipeline behind two different triggers.

**The daily pass, per timezone bucket.**
`src/functions/daily-pass.ts`.
An hourly cron that asks which gardens are at five in their own morning, sweeps each one's elapsed windows, and runs a pass over each.
The bucket keys on `locations.timezone` rather than on `profiles.timezone`, because a Minneapolis bed does not become a Seoul bed when its owner moves.
One hourly cron rather than one cron per timezone, because forty crons have to be kept in step with a list of timezones nobody maintains.
It does not run against production; see "Production is stood down".

**Forecast-change revalidation.**
`src/functions/forecast-changed.ts`.
The same pass, on the `trellis/forecast.changed` event, without waiting for morning.
There is no revalidation-only path, because plan section 5.7's Thursday is its own Monday with a different forecast in it.

**The daily digest, per timezone bucket.**
`src/functions/daily-digest.ts`.
A second hourly cron that asks which gardeners are at their own chosen hour and sends each of them one message.
This bucket keys on `profiles.timezone`, which is deliberately the opposite of the pass: the pass is about a garden's morning and the digest is about a person's.
A gardener with no live space is sent nothing rather than a message about a garden they do not have.
It does not run against production either, for the same reason.

**The expiry sweep.**
`runExpirySweep` in `src/pipeline/pass.ts`.
A window that closed with nobody answering gets a status event and a diary entry, filed against the instant the window closed rather than the instant the sweep ran.
It waits first, though.
A closed window is when the gardener is about to be asked, and `observe.confirm` raises that question after the family's own grace period, so expiring inside that span would expire a job the product is still asking about.
`confirmationOpportunityDays` in the task engine is the whole span, and the sweep and the season simulator read the one definition.

## Production is stood down

**Neither hourly cron runs against production.**
Captain's decision, 19 August 2026.
The production project has a schema and nothing in it: no crop catalogue, no profile and no garden space.
So both crons completed every hour over zero gardeners and wrote nothing, and an hourly green tick for a no-op is worse than the failure it replaced, because it is the signal a person would otherwise trust.

`src/schedules.ts` is the whole of it.
`hourlySchedulesRunIn` reads `VERCEL_ENV`, and `engineFunctionsFor` in `src/index.ts` leaves the two crons out of the list a production deployment hands Inngest.
Inngest archives a function it stops being told about, so the cron stops firing in that environment; it comes back the next time the app syncs holding it.

**Nothing is deleted, because this is deferred rather than declined.**
Both functions are built and exported exactly as they were, the schema is untouched, and `forecastChanged` is still served everywhere because it is not a schedule.
Development is unchanged: `pnpm engine:dev` sets no `VERCEL_ENV` at all, and a deployment from `develop` lands in a Vercel environment of that name, which is a custom one.
A custom environment may not be called Production and carries its own name in `VERCEL_TARGET_ENV` instead, so it is never read as this one.

**Turning it back on is deleting one condition**, and the day to do it is the day production has a crop catalogue and a gardener in it.
`src/schedules.test.ts` proves what the condition does, by reading the triggers off the functions each environment would serve rather than by trusting their names.

**It rests on one platform setting**, which is the only part of this a test cannot reach.
`VERCEL_ENV` is a system environment variable, so a project with _Automatically expose System Environment Variables_ switched off hands the deployment nothing to read, and a deployment that reads nothing keeps running.
That direction is deliberate, because the other one would silence a developer's own machine.
The setting is on, checked against `autoExposeSystemEnvs` on the Vercel project on 2026-08-19.

**The confirmation was run on 2026-08-19 and it failed, for a reason outside this file.**
The stand-down was deployed to production at 09:28:55Z that morning, and Inngest's production environment still lists all three functions with nothing archived, and still fires both crons every hour.
The deployment stopped serving them and Inngest was never told, because nothing syncs this project; see "How it reaches Inngest" below.
So the condition here is doing what its tests say and the stand-down has not taken effect, and it will take effect on the first deployment that syncs.

## The shape of a pass

`runSpacePass` in `src/pipeline/pass.ts` is the whole of plan section 5.1, in order.

1. **Assemble.** `src/pipeline/assemble.ts` and `src/read/`. One pure read, and nothing below it talks to a database.
2. **Generate.** `generateCandidates` from the task engine, unchanged.
3. **Revalidate.** `src/pipeline/revalidate.ts`. Explained below, because it is the part that could most easily have become a second copy of a rule.
4. **Validate.** `validateCandidates` from the task engine, which is the blocking gate.
5. **Review.** `src/pipeline/review.ts` through `@trellis/agent`. Advisory, veto-only, and safe to lose.
6. **Synthesise and promote.** `src/write/promote.ts`.
   Every judged candidate is recorded, then each approved one is synthesised and handed to `promote_candidate`, which reads the candidate row back and builds the task from it.
   Migration `0015` revoked the application role's INSERT on `tasks`, so that function is the only door and it refuses a candidate that is not approved.
7. **Interrupt.** `raiseFrostInterrupt` in `src/pipeline/pass.ts`.
   The one send that is not on a timer.
   It runs after promotion, over the tasks the pass has just released together with the ones it left open, so a frost task written this minute can warn tonight.

**Revalidation re-implements nothing.**
The generator is a pure function of the assembled context and reads nothing about which tasks are open, so running it against today's forecast asks exactly "would this job be proposed now".
A weather-dependent open task that today's candidate list no longer holds has lost the weather that justified it, and it is cancelled with the generator's own words for why.
Only weather-dependent families are tested, which is plan section 5.4's own table: every weather-independent family's "invalidated by" column reads "nothing weather-related".

**The review pass degrades rather than failing.**
`@trellis/agent` resolves a provider outage, a capability shortfall and a schema violation alike into a stated failure, and this turns that into a policy.
Because the reviewer is veto-only, its absence is identical to it approving everything, so the only question left is whether waiting a day costs a plant.
`promotesWhileDegraded` answers it: urgency 4 is loss within 72 hours and promotes on the validator's verdict alone, and everything below it waits for the next pass.

**The clock is read once, at the edge, and injected everywhere below.**
`src/clock.ts` is the only file here that reads it, and ESLint enforces that.
The reading is taken inside an Inngest step of its own, because each `step.run` is a separate invocation of the same handler: a clock read in the function body would run again on every step, and a pass over twelve gardens would plan the last one against a later instant than the first.

## Running it locally

```
pnpm engine:dev
npx inngest-cli@latest dev -u http://127.0.0.1:3010/api/inngest
```

The first serves the same handler Vercel serves, over `node:http`, so there is no second wiring of the function list.
The second discovers both functions, runs the cron on its own schedule, and gives you a UI on `http://127.0.0.1:8288`.

To run one pass by hand against the same project the service writes to:

```
pnpm engine:pass --space <garden space id>
```

Nothing writes a garden at run time yet, so a fresh project has no garden for a pass to plan for.
`pnpm dev:garden --space fixtures/minneapolis-app-seed.yaml --profile <profile id>` loads a committed fixture into one, which is the same garden the simulator prints a season for.

## Sending

Two channels reach a gardener and both are sent from here, over Expo's push service.
`src/notify/` is the whole of it, and it is split the way every other decision in this repository is: `digest.ts`, `interrupt.ts`, `copy.ts` and `order.ts` decide, and `push.ts` and `deliver.ts` are the wiring.

**The digest is one message a morning and it always says something.**
A day with work names the job with the nearer window end, because the design system's first copy rule is never to count.
A day with none says so, because a silent morning is indistinguishable from a broken sync.
Which of the two channels carries it is decided by whether there is work, never by how much attention the product would like.

**The interrupt is not scheduled at all.**
It fires on a frost task that is open and urgent, from the same forecast the pass already read, and it names the temperature because a beginner acts on a number rather than on the words _frost warning_.
One message per space per frost, not one per plant: every breaking task in the space is claimed together.

**A send is claimed before it goes out, never after.**
`record_notification` in migration `0016` takes an advisory lock on the profile, counts the day's sends against the cap, claims each task through the `task_notifications` primary key, and answers whether the send may go.
The push only follows a claim that was granted, so two passes racing on one frost send one message.
That order costs a message when the push itself fails, and the alternative costs a duplicate; a missed message is followed by tomorrow's, and a duplicate is the failure the whole budget exists to prevent.

**The digest claims nothing and is capped by the day instead.**
`task_notifications` is exactly once per task per threshold, so a digest that claimed the job it names would go silent on the second morning that job was still open.

**Quiet hours hold the digest and never the interrupt.**
`NOTIFICATION_CHANNELS` in `@trellis/domain` is the one table both ends read: the engine sends against it and the phone creates its Android channels from it, because Android reads a channel's importance off the channel rather than off the payload.

**A token the push service reports dead is deleted.**
`DeviceNotRegistered` is the only ticket error acted on, and it removes that row from `push_devices`.

## How it deploys

The Vercel project is `trellis-engine`, with `apps/engine` as its root directory.

**A push to `develop` deploys, and production does not.**
The project's deployment record reads `develop` for every push to that branch and `Preview` for a pull request, and both are branch deployments rather than production ones.
The only two production deployments it has ever had are dated 13 August 2026 and carry the commit of a feature worktree, which is what a `vercel --prod` run from a checkout looks like.
So production is deployed by hand, nothing in this repository does it, and **a change here reaches production only when somebody deploys it there**.
That is the sentence to read beside "Production is stood down" above: merging the condition does not stop the crons, and the deployment that carries it does.

**The deployed function is bundled, and it is the only thing in this repository that is.**
Every workspace package here declares `"exports": { ".": "./src/index.ts" }`, which is what lets Metro and `tsx` read the source directly and is the reason the repository has no build step.
Vercel's Node builder compiles the entry it is given and rewrites that file's relative imports, but it does not compile TypeScript reached through `node_modules`, so a deployed function was left importing `@trellis/agent/src/index.ts` and exited before the handler ran.
`build.ts` is one esbuild invocation that resolves that at the one Node consumer, and nothing else in the repository changes shape for it: the phone still bundles through Metro, and `pnpm engine:dev` and `pnpm engine:pass` still run this source through `tsx`.

Three files, and which is committed matters.
`src/handler.ts` is the source, `dist/inngest.js` is the bundle, and `api/inngest.js` is two lines re-exporting it.
**The last of those is committed and the bundle is not**, because Vercel matches `api/` against the tree it cloned before any build command runs: a generated entry there is a function the deployment never finds, and a build from a clean checkout produced a service with no route at all.

`dist/inngest.js` does not exist in a fresh checkout, so that re-export is the one import in this repository nothing can resolve statically.
`ignoreUnresolvedImports` in `.fallowrc.json` names it, which is the setting fallow documents for a generated specifier; nothing else is exempt.

The bundle's own path is not free either.
`@trellis/config` resolves the repository root by counting directories up from its own file, bundling inlines that count, and the deployed function reads `data/models` off that root.
`build.ts` refuses to emit at a depth that would move it.

**Nothing is listed in `includeFiles` and nothing should be.**
Measured on 2026-08-13 against the real builder: a glob reaching outside the project root, which `../../data/models/**` did, is recorded in the function's `filePathMap` and the files are never copied in, so the registry the review pass needs was absent.
Without it the tracer follows the path constants out of the bundle and copies the registry in.
Check the function itself rather than the build log if that ever needs proving again: `vercel build` writes it to `.vercel/output/functions/api/inngest.func`.

**`public/` is what this deployment publishes, and it holds one page on purpose.**
A project with no framework publishes its root directory when no `public` exists, which had this service serving its own TypeScript at `/src/*.ts`.

**`.vercelignore` is what keeps the repository's `.env` out of a deployment.**
The Vercel CLI does not read `.gitignore`, so before that file existed a deploy from a checkout uploaded the working tree as it stood, and the tracer then found `readRepositoryEnvFile`'s own `path.join(REPO_ROOT, '.env')` and copied the file into the function.
Any deployment made before 2026-08-13 still holds it.

## How it reaches Inngest

**Deploying is not syncing, and nothing in this repository syncs.**
Inngest learns a deployment's function list by calling that deployment's own `/api/inngest`, and from then on it fires against the URL it learned rather than against whatever is deployed now.
So an unsynced deployment changes nothing Inngest believes: the alias moves, the new code answers, and the function list Inngest already holds keeps firing into it.
That is why a stand-down, a new cron and a renamed function all reach Inngest on a sync and never on a deploy.

**A sync has not happened since 2026-08-13, in any environment.**
Four readings on 2026-08-19, all read-only:

- the production deployment carrying the stand-down went live at 09:28:55Z, and its runtime log holds no `PUT /api/inngest` at all, only the hourly cron POSTs and two probes made by hand;
- Inngest's production environment still lists `trellis-engine-daily-pass` and `trellis-engine-daily-digest` with `archived_at` unset, and both answer `500 No function ID found in request` every hour, which is Inngest asking a deployment for a function it no longer serves;
- seven deployments into the `develop` custom environment took no runtime request whatsoever over twenty-four hours, so nothing called them to read a function list;
- no Inngest deployment check is registered against any deployment, although the integration holds the scope for one.

**The Vercel half of the integration is installed and is not what is wrong.**
The integration is `icfg_8yt1WFHM5MyvSbYKgkHifeOL` on the team, project selection "all", holding `read-write:deployment`, `read:project` and `read-write:project-env-vars`.
Every documented cause of a missed sync is ruled out on this project: `ssoProtection`, `passwordProtection` and `trustedIps` are null on the project and on the `develop` custom environment, a Protection Bypass for Automation key exists anyway, the serve path is Inngest's own default, and the `develop` custom environment carries its own `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`, which is Inngest's documented setup for a Vercel custom environment.
What is left is the Inngest half, which is the Vercel integration settings page in the Inngest dashboard, where each Vercel project is enabled and given its path.
Nothing in this repository can read it and no credential here reaches it: the only Inngest key committed anywhere is the production environment's signing key, and it scopes the REST API to that one environment.

**The develop lane is a branch environment, and a branch environment archives itself.**
Inngest archives a branch environment three days after its latest sync and extends that date on each one, so the lane created on 2026-08-13 stopped between the 13:00 firing on 2026-08-16 and the 14:00 one that never came.
Syncing on every deployment resets that timer, which is the decision of 2026-08-17.
Inngest's own documentation for a Vercel custom environment prescribes an Inngest **custom** environment rather than a branch one, and a custom environment never archives, so it holds through a quiet three days with no merge as well.

## What it needs

| Name                  | What it is                                                                       |
| --------------------- | -------------------------------------------------------------------------------- |
| `SUPABASE_URL`        | The project this engine reads and writes.                                        |
| `SUPABASE_SECRET_KEY` | The key it authenticates with. It is not `authenticated` and never has been.     |
| `AI_GATEWAY_API_KEY`  | Read by `@trellis/agent`. The one credential for every model this product calls. |
| `INNGEST_EVENT_KEY`   | Sending an event to Inngest. Not needed against the local dev server.            |
| `INNGEST_SIGNING_KEY` | Verifying that a request on `/api/inngest` came from Inngest. Same.              |

The engine authenticates with the secret key, which bypasses row level security.
Both of its writes still go through a `SECURITY DEFINER` function rather than through a grant, because both functions do work no caller should be trusted with: `promote_candidate` builds the task from the recorded candidate rather than from what it was passed, and `set_task_status` holds the status lattice and files the diary entry in the same transaction as the event.

## What is not built

**A typed cancellation reason.**
Every cancellation is filed as `precondition_false` with the generator's own prose in `reason_detail`.
`status_reason` also declares `hard_freeze_in_window` and `rain_satisfied`, and choosing between them would mean the task engine emitting a typed reason beside its sentence, which it does not do yet.
Classifying the prose here would be this service inventing a classification the engine did not make.

**A delivery receipt.**
Expo answers a send with a ticket, and a ticket is an acceptance rather than a delivery: the receipt arrives later, on a second call, and is where a token that has quietly stopped working is reported.
`notification_sends` records what was accepted and has no column for what happened afterwards, so the only failure acted on today is the one the ticket itself carries.
The row a receipt would amend is written before the push, which is why that column would have to be an update rather than an insert, and nothing else in this schema is amended after the fact.

**A deep link.**
The push payload carries the space the message is about, which is what a link to that space's task list would be built from.
Nothing reads it: the app opens on the Tasks tab, which is that list for a garden of one space, and a router for a garden that does not exist yet would be furniture.

**Four tables are still ungranted.**
`task_notifications` and `notification_sends` are granted as of migration `0016`.
`crop_corrections`, `planting_stage_events` and `enum_extensions` are not, and each needs a reader before its privilege model can be chosen.

**Four planting columns, and they landed.**
`last_watered_on`, `hardening_off_days_done` and `last_hardened_off_on` arrived on `plantings` with `0031_what_the_gardener_did_on_the_day.sql`.
`src/read/space.ts` reads all three off the row, and `src/read/history.ts`, which built them out of the task history, is deleted as its own note said it would be.
`shade_up_until` is the fourth, with `0032_what_the_shade_is_standing_until.sql`, and it is the one a pass needs most: `readOpenTasks` reads released tasks alone, so an answered cover card stops suppressing at once and a bed would be asked for again every morning of a hot spell.
