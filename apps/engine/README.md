# @trellis/engine

The service that runs the Trellis task pipeline on a schedule.

It is the only thing in this product that decides _when_, and the only thing that writes a row into `tasks`.
It also holds one route that is not a schedule at all, which is where a gardener's sign-in identity is deleted.
Everything it decides _what_ with is a package that already exists: it imports `@trellis/task-engine`, `@trellis/agent`, `@trellis/climate`, `@trellis/weather` and `@trellis/domain`, and it holds no second copy of any rule in any of them.

## What it does

Five things.
The first two are the same pipeline behind two different triggers, and the last one is not the pipeline at all.

**The daily pass, per timezone bucket.**
`src/functions/daily-pass.ts`.
An hourly cron that asks which gardens are at five in their own morning, sweeps each one's elapsed windows, and runs a pass over each.
The bucket keys on `locations.timezone` rather than on `profiles.timezone`, because a Minneapolis bed does not become a Seoul bed when its owner moves.
One hourly cron rather than one cron per timezone, because forty crons have to be kept in step with a list of timezones nobody maintains.
It runs in production and is stood down in preview; see "Where the hourly crons run".

**Forecast-change revalidation.**
`src/functions/forecast-changed.ts`.
The same pass, on the `trellis/forecast.changed` event, without waiting for morning.
There is no revalidation-only path, because plan section 5.7's Thursday is its own Monday with a different forecast in it.

**The daily digest, per timezone bucket.**
`src/functions/daily-digest.ts`.
A second hourly cron that asks which gardeners are at their own chosen hour and sends each of them one message.
This bucket keys on `profiles.timezone`, which is deliberately the opposite of the pass: the pass is about a garden's morning and the digest is about a person's.
A gardener with no live space is sent nothing rather than a message about a garden they do not have.
It runs in the same two places the pass does, and for the same reasons.

**The expiry sweep.**
`runExpirySweep` in `src/pipeline/pass.ts`.
A window that closed with nobody answering gets a status event and a diary entry, filed against the instant the window closed rather than the instant the sweep ran.
It waits first, though.
A closed window is when the gardener is about to be asked, and `observe.confirm` raises that question after the family's own grace period, so expiring inside that span would expire a job the product is still asking about.
`confirmationOpportunityDays` in the task engine is the whole span, and the sweep and the season simulator read the one definition.

**Deleting a sign-in identity.**
`src/identity/`.
An HTTP route rather than a job, called by the gardener's own phone at the end of deleting their account, because the credential that can delete an auth user lives here and never in the app.
It is the whole of the next section.

## Taking a sign-in identity away

**`/api/identity` is the second route this service has, and the only one a gardener's own phone calls.**
`src/identity/` is the whole of it: `remove.ts` decides, `steps.ts` is the wiring, and `handler.ts` is the route.

Deleting an account has two halves and the migrations can reach only one of them.
`purge_profile` takes the `profiles` row and everything hanging off it, and no migration in this repository creates or references `auth.users`, so the sign-in identity is the platform's own record and survived it.
Signing in again then handed the same person a new empty profile under the identity they already had, which is not a deletion.
The captain settled on 25 August 2026 that a deletion leaves nothing, the identity included.

**It is here because the credential is here.**
Deleting an auth user needs Supabase's admin API and the secret key, and plan section 11.4 keeps that key in this service: the app bundle carries the project address and the publishable key and nothing else, which `apps/app/src/env-contract.ts` makes a property of the build rather than a rule somebody keeps.
A credential that can delete any user in the project is that same argument one turn harder.

**It refuses while the product still holds a profile for the caller.**
That is what makes the order a property rather than a convention: the phone purges the account, then asks for the identity, then ends the session, and a caller asking in any other order is refused.
An identity deleted first would leave a garden in the database with nobody able to sign in and reach it, and `purge_profile` is granted to the gardener alone, so nothing could ever delete it afterwards.

**The caller is read from the session and never from a request body**, so there is no identifier for a caller to name and a gardener can only ever delete their own identity.
That is the ownership rule every `SECURITY DEFINER` function in `supabase/migrations` keeps, made here by having nothing else to read rather than by a predicate.

**An identity the platform says it has never heard of counts as gone.**
What matters is that there is none left rather than which attempt took it, and a gardener whose profile has already gone has nothing left to press.

**It is deliberately not served by `src/handler.ts`.**
That file is Inngest's, and the first thing it does is `refuseUnrunnableSchedules()`, which declines the whole route where a deployment holds no credentials for a cron.
This route is neither a cron nor Inngest's, so it answers on its own entry and a deployment stood down from the crons can still let a gardener leave.
It is bundled separately for the same reason, because one shared bundle would put the scheduler, its function list and every package it reaches into the cold start of a route that deletes one record.
`maxDuration` in `vercel.json` is 30 seconds rather than the scheduler's 300, because this route is two round trips with a gardener watching a control and a longer ceiling would only hold a phone open on a request that has already failed.

## Where the hourly crons run

**Running in production, stood down in preview, and running in every environment that is not named.**
Today that is production and a developer's own machine, because those are the only two environments there are.
A custom environment added later, a second lane for instance, would carry both crons until somebody names it.
That is the deny-list's deliberate direction rather than an oversight: the alternative is a list of the environments that carry on, which silences a machine the day it gains a name nobody added.
`src/schedules.ts` is the whole of it.
`hourlySchedulesRunIn` reads the environment the platform says the deployment is in, and `engineFunctionsFor` in `src/index.ts` leaves the two crons out of the list a stood down deployment hands Inngest.
Inngest archives a function it stops being told about, so the cron stops firing in that environment; it comes back the next time the app syncs holding it.
`forecastChanged` is served everywhere, because it is not a schedule.
So a stood down deployment serves one function and every other deployment serves three.

**The scheduler went online in production on 31 August 2026**, by the captain's decision of that day.
Inngest points at `https://trellis-engine.tedsimonian.dev`, which is the production deployment, so the daily pass and the daily digest register there and fire hourly against the one database this product has.
AGENTS.md, under "One database", is where that project is named; nothing here restates the reference.
It was stood down between 19 and 31 August 2026 and the reason it was is worth keeping: the project it then read had a schema and nothing in it, no crop catalogue, no profile and no garden space, so both crons completed every hour over zero gardeners and wrote nothing, and an hourly green tick for a no-op is worse than the failure it replaced, because it is the signal a person would otherwise trust.
That is exactly the condition that changed, so the stand-down ended rather than being overruled.

**It then read a project that had been deleted, and said so every hour for two days.**
The deployment still held that project's credentials, so from 2026-08-31T12:01Z both crons failed on their first read, on the steps `spaces-due-now` and `gardeners-due-now`, with `Invalid API key ... might also be owned by another Supabase project`; measured from the Vercel runtime errors on 1 September 2026.
The deployment's own settings were repointed at the one database and it was redeployed on 2 September 2026, and the first firing after that, at 04:02 UTC, succeeded.
Nothing in this repository could have corrected that, because the credentials are held on the deployment, and `refuseUnrunnableSchedules` below cannot catch it either: it asks whether a pass has the credentials it needs, not whether the project they name still answers.

**Preview is stood down**, by the captain's decision of 22 August 2026, and stays so.
A preview deployment holds no database credentials, so both crons failed on their first line, every hour, in every open pull request at once.
Measured that morning: 433 HTTP 500s in one hour against 8 successes on the staging lane of the day, across 51 branches that had each registered a scheduler app of their own, or about eleven thousand failed calls a day.
Giving previews the credentials was refused as the cure, because it would put every open pull request on an hourly write schedule against real gardens, which is worse than the noise it would quiet.

**A custom environment is told from a preview by `VERCEL_TARGET_ENV`, not by `VERCEL_ENV`.**
A Vercel custom environment is a branch deployment, so it reads `preview` in `VERCEL_ENV` exactly as a pull request's deployment does.
That is what the first version of this condition got wrong.
`VERCEL_TARGET_ENV` carries the custom environment's own name, so a lane reads its own name there and a pull request reads `preview`.
Measured against the real project on 2026-08-22, while the staging lane still existed: a push to that lane was aliased `trellis-engine-env-<lane>-*` and a pull request `trellis-engine-git-*`.
There is no custom environment on the project since 31 August 2026, when the lane and its five credentials were deleted, so the pair is carrying nothing at the moment.
It stays because reading `VERCEL_ENV` alone would stand the next one down without saying so.

**Reading the pair rests on one platform setting, and the fallback between them has one silent direction.**
`VERCEL_ENV` and `VERCEL_TARGET_ENV` are both Vercel system environment variables, so a project with _Automatically expose System Environment Variables_ switched off hands the deployment neither of them to read.
That setting gates the `VERCEL_*` names alone and never a project's own values, so `SUPABASE_URL` and `SUPABASE_SECRET_KEY` still reach a deployment that has lost both names.
The setting is on, checked against `autoExposeSystemEnvs` on the Vercel project on 2026-08-19.
Where `VERCEL_TARGET_ENV` stops reaching a deployment and `VERCEL_ENV` still does, a custom environment reads `preview` and is stood down with it, and nothing reports that at all: `refuseUnrunnableSchedules` returns early because there is no cron left to check, the deploy stays green, and the hourly pass and the daily digest simply stop.
That is the opposite direction to the failure this was written to fix and it is exactly as quiet, and it is the one silent direction the condition introduces.
Nothing in this repository can catch its absence, which is why it is written down here.
The fallback stays this way round even so, because a preview that stopped naming itself has to stay stood down, and the cost of the other direction was about eleven thousand failed calls a day.

**With that exposure off the answer is one per environment, and there is nothing left to know about.**
A preview reads no name so it keeps its crons, and it holds no credentials either, so `refuseUnrunnableSchedules` refuses it out loud.
Production reads no name, keeps its crons and holds its credentials, so it runs, which is what production wants since 31 August 2026.
That last sentence was the one hole in this check until that day: production was stood down by name alone, so an exposure-off production deployment would quietly have started running both crons again with nothing here able to see it.
The hole closed by the stand-down ending rather than by anything being built, and the general shape of it stands: reading a credential is evidence about whether the work can be done and never about whether it should be, so the check can never speak for an environment that is stood down for a reason other than credentials.

**The condition names what stops rather than what carries on, and preview does not break that.**
The argument for naming the stopped environments is that a list of the ones that carry on stands a machine down the day it gains a name nobody added, and that a deployment saying nothing about itself should keep running, because that direction cannot silence a developer's own machine by accident.
Preview is not a name that was forgotten.
It is the one environment on this platform that structurally cannot hold a credential, because the whole point of it is that it is built from an unreviewed branch.
So it is named for what it is, and everything else still carries on until somebody decides otherwise.

**Nothing is deleted, because the stand-down is deferred rather than declined.**
All three functions are built and exported exactly as they were and the schema is untouched.
Turning an environment back on is deleting one name from the list, which is what production got on 31 August 2026 once it had a database with gardens behind it.
`src/schedules.test.ts` proves what the condition does, by reading the triggers off the functions each environment would serve rather than by trusting their names.

**A deployment that would register a cron it cannot run refuses the whole route.**
`refuseUnrunnableSchedules` in `src/schedules.ts`, called from `src/handler.ts` before the handler is built.
Inngest learns a function list once and then fires against the URL it learned for as long as that app lives, so a cron registered by a deployment that cannot serve it does not fail once, it fails every hour for ever in an environment nobody is watching.
The check is the credentials the pass itself needs, so a deployment holding none is refused with the same reason its first run would have died of.
Since 31 August 2026 that check is made on the production deployment as well, which is correct rather than incidental: production is now the deployment that registers the crons, and it is the deployment that holds the credentials, so the one environment the check has real work to do in is the one it now reaches.
**The failure is reported against the sync and not against the deploy.**
A module-scope throw in the bundled entry runs on the function's first invocation rather than during the Vercel build, so the deployment still reports Ready, and it is Inngest's own `PUT /api/inngest` that takes the 500.
Inngest then reports a failed sync and never learns the app, which is the property worth having, because an app it never learned holds no cron and fires none.
Somebody reading the deployment list alone sees none of that.
It reads the credentials rather than the environment's name a second time, because a name can be wrong in ways this repository cannot see: a project with _Automatically expose System Environment Variables_ switched off hands the deployment nothing to read and it then looks exactly like a laptop, and a custom environment created next year carries a name nobody here has heard of.

**Merging a stand-down does not unregister the apps that already hold the crons.**
Inngest fires against what it was last told, and a preview deployment is built from the pull request branch's own head, so a branch that predates the change registers both crons again on every redeploy of its own code.
A pull request stops registering them only once its own branch carries the change, which is after it takes `main` and then redeploys.
A branch that never takes `main`, and a branch nobody touches again at all, keeps its two crons until its app is archived in Inngest by hand.
That is the captain's dashboard and no credential here reaches it.
So merging a stand-down does not by itself end the incident for the branches already registered, because archiving those apps is a separate act.

## The shape of a pass

`runSpacePass` in `src/pipeline/pass.ts` is the whole of plan section 5.1, in order.

1. **Assemble.** `src/pipeline/assemble.ts` and `src/read/`. One pure read, and nothing below it talks to a database.
2. **Generate.** `generateCandidates` from the task engine, unchanged.
3. **Revalidate.** `src/pipeline/revalidate.ts`. Explained below, because it is the part that could most easily have become a second copy of a rule.
   It proposes and writes nothing; the writes are step 7.
4. **Validate.** `validateCandidates` from the task engine, which is the blocking gate.
   It reads the open set those proposals would leave, and is told which of those tasks are being replaced rather than dropped, so a replacement is refused neither as a duplicate of the very card it replaces nor by the volume cap.
5. **Review.** `src/pipeline/review.ts` through `@trellis/agent`. Advisory, veto-only, and safe to lose.
6. **Synthesise and promote.** `src/write/promote.ts`.
   Every judged candidate is recorded, then each approved one is synthesised and handed to `promote_candidate`, which reads the candidate row back and builds the task from it.
   Migration `0015` revoked the application role's INSERT on `tasks`, so that function is the only door and it refuses a candidate that is not approved.
7. **Retire.** `cancellationsToFile` in `src/pipeline/revalidate.ts`, then `set_task_status` through `src/write/status.ts`.
   A job that stopped being needed is filed whatever happened above.
   A frost card that is being replaced is filed only once its replacement is really out, because a retirement written ahead of one that never landed leaves the gardener holding nothing at all about a night they were warned about.
8. **Interrupt.** `raiseFrostInterrupt` in `src/pipeline/pass.ts`.
   The one send that is not on a timer.
   It runs after promotion, over the tasks the pass has just released together with the ones it left open, so a frost task written this minute can warn tonight.

**Revalidation re-implements nothing, and since 29 August 2026 it holds neither of its two judgements.**
Both live in the task engine, because the device replays the same rules with no `tasks` table to cancel anything in, and two spellings of one question is how the two ends come apart.
The generator is a pure function of the assembled context and reads nothing about which tasks are open, so running it against today's forecast asks exactly "would this job be proposed now".
A weather-dependent open task that today's candidate list no longer holds has lost the weather that justified it, and `unjustifiedWeatherTasks` is that judgement.
Only weather-dependent families are tested, which is plan section 5.4's own table: every weather-independent family's "invalidated by" column reads "nothing weather-related".
A card is never taken back on its own last day, whatever the pass now thinks of the weather, because there is no later pass to put it back before the window shuts.
Nor is one taken back when the pass has no answer about the day the card is for, which is `theCardsDayWasAnswered` in the task engine: a day the models went quiet about leaves the generator proposing nothing, exactly as a job that has really gone does, and it means the opposite thing.

**One withdrawal is filed under two sentences, for two audiences.**
The generator's own words name models, cells and dates, so they go to the event log as `reason_detail` and nothing a gardener reads ever quotes them.
The diary entry takes the rule's own gardener-facing sentence, and where the rule wrote none it says the weather that justified the card has changed.

**A weather card is replaced rather than repeated, and the judgement is not this service's either.**
A frost window closes on the frosty night and a heat window on the last hot day of the spell, so one card spans the whole event and cannot be reworded once it is written.
`supersededWeatherTasks` in the task engine decides which card a fresher candidate replaces, because the device replays the same rule with no `tasks` table to cancel anything in, and this service only files what it decides: the stale card is retired as `superseded_by_new_task` and the fresh one is promoted in the same pass.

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

**`pnpm engine:dev` refuses to start where the repository holds no `.env`.**
`dev-server.ts` imports the handler at module scope, and a machine that names no Vercel environment keeps its crons, so the credentials read runs before anything is served.
A fresh clone is that case, because `.env` is not in git.
A treehouse worktree is not: `.worktreeinclude` lists `.env`, so treehouse seeds it in.
Refusing is the right answer anyway: a dev server that cannot reach the database would serve the route and do no work, and the pipeline it exists to prove would fail on its first step.
Write the repository `.env` that `packages/config` reads, which is what the refusal now says.

To run one pass by hand against the same project the service writes to:

```
pnpm engine:pass --space <garden space id>
```

A fresh project holds no garden until somebody sets one up in the app, so a pass there has nothing to plan for; see "The engine" in `AGENTS.md`.
`pnpm dev:garden --space fixtures/minneapolis-app-seed.yaml --profile <profile id>` loads a committed fixture into one, which is the same garden the simulator prints a season for.

## Sending

Two channels reach a gardener and both are sent from here, over Expo's push service.
`src/notify/` is the whole of it, and it is split the way every other decision in this repository is: `digest.ts`, `interrupt.ts`, `copy.ts` and `order.ts` decide, and `push.ts` and `deliver.ts` are the wiring.

**The digest is one message a morning and it always says something.**
A day with work names the job with the nearer window end, because the design system's first copy rule is never to count.
A day with none says so, because a silent morning is indistinguishable from a broken sync.
Which of the two channels carries it is decided by whether there is work, never by how much attention the product would like.

**The interrupt is not scheduled at all.**
It fires on an open frost task, from the same forecast the pass already read, and it names the temperature because a beginner acts on a number rather than on the words _frost warning_.
It speaks on the night of the frost and on no other night: a task is claimed on this channel exactly once and a frost card now spans every night of the warning, so spending the claim on the morning the card was raised left the night itself silent.
The earlier notice is not lost with it, because the card is on the day screen from that same morning.
How hard the frost is is read off that night's own band in the forecast rather than off the urgency frozen onto the task, so a snap that sharpens after the card was written still breaks through.
One message per space per frost, not one per plant: every breaking task in the space is claimed together.

**Nothing is sent that the gardener did not ask for.**
Every kind of message is theirs to switch off, including the frost warning, which nothing gated until the captain's playtest of 11 September 2026.
`isWantedBy` in `deliver.ts` is the whole of the gate, and it is asked of every send rather than of the sweep that picks the audience, because the interrupt has no sweep.
It reads `NOTIFICATION_KIND_BY_CHANNEL` in `@trellis/domain`, which is total over the channels, so a channel added to the catalogue cannot be sent until somebody has said which kind it carries.
The answer itself is a row in `notification_preferences` from migration `0051`, and no row means the kind's own declared default; `readDigestSubscribers` carries the rows it already has and `readNotificationAnswers` fetches them for the interrupt, which has no profile read to carry them on.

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

**Production answers on `https://trellis-engine.tedsimonian.dev`, and that is where Inngest points since 31 August 2026.**
A pull request still gets a branch deployment, which reads `Preview` and is stood down from the crons.
The staging lane that took every push to the second long-lived branch was deleted on 31 August 2026 along with that branch, its five credentials and the domain `trellis-engine-dev.tedsimonian.dev`, so there is one deployed lane.

**A merge into `main` deploys production, and Vercel's own GitHub integration is what does it.**
Read off the project's deployment record on 3 September 2026: every merge since the collapse has produced a `production` deployment carrying that merge's own commit on `main`, created within seconds of the push that landed it and marked as the integration's rather than as a run from somebody's checkout.
So **a change here reaches production when it lands on `main`**, and that is the sentence to read beside "Where the hourly crons run" above: merging a change to what the crons do is what changes what production is running.

**This said the opposite until that reading, and the collapse is what moved it.**
The record behind the old sentence was two production deployments up to 31 August 2026, both dated 13 August and both carrying the commit of a feature worktree, which is what a `vercel --prod` run from a checkout looks like.
That was a fact about where the work was landing rather than about the integration: `main` was already the project's production branch, and every change was going to the second long-lived branch, which took a preview deployment like any other push.
So the first commit to reach `main` after the collapse was the merge itself, and it deployed to production without anybody asking.

**The deployed function is bundled, and it is the only thing in this repository that is.**
Every workspace package here points its `exports` at TypeScript source rather than at built output — `@trellis/db` at `./garden` and `./postgrest`, every other package at `.` — which is what lets Metro and `tsx` read the source directly and is the reason the repository has no build step.
Vercel's Node builder compiles the entry it is given and rewrites that file's relative imports, but it does not compile TypeScript reached through `node_modules`, so a deployed function was left importing `@trellis/agent/src/index.ts` and exited before the handler ran.
`build.ts` is one esbuild invocation that resolves that at the one Node consumer, and nothing else in the repository changes shape for it: the phone still bundles through Metro, and `pnpm engine:dev` and `pnpm engine:pass` still run this source through `tsx`.

Three files per route, and which is committed matters.
`src/handler.ts` is the scheduler's source, `dist/inngest.js` is its bundle, and `api/inngest.js` is two lines re-exporting it; `src/identity/handler.ts`, `dist/identity.js` and `api/identity.js` are the same three for the identity route.
**The entries under `api/` are committed and the bundles are not**, because Vercel matches `api/` against the tree it cloned before any build command runs: a generated entry there is a function the deployment never finds, and a build from a clean checkout produced a service with no route at all.

Neither bundle exists in a fresh checkout, so those two re-exports are the only imports in this repository nothing can resolve statically.
`ignoreUnresolvedImports` in `.fallowrc.json` names both, which is the setting fallow documents for a generated specifier; nothing else is exempt.

A bundle's own path is not free either.
`@trellis/config` resolves the repository root by counting directories up from its own file, bundling inlines that count, and the deployed function reads `data/models` off that root.
`build.ts` refuses to emit either bundle at a depth that would move it.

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

**Deploying is not syncing, and nothing in this repository does the syncing.**
Inngest learns a deployment's function list by calling that deployment's own `/api/inngest`, and from then on it fires against the URL it learned rather than against whatever is deployed now.
So an unsynced deployment changes nothing Inngest believes: the alias moves, the new code answers, and the function list Inngest already holds keeps firing into it.
That is why a stand-down, a new cron and a renamed function all reach Inngest on a sync and never on a deploy.

**Every deployment syncs, and that is what turned a wrong condition into an incident.**
Measured on 2026-08-22 off the project's own runtime log, read-only.
A pull request's deployment took `GET`, `PUT` and `POST /api/inngest`, all 200, within the same second it went live, and the `PUT` is the sync: from that moment Inngest held an app for that branch and fired both hourly crons into it.
Every firing failed on `loadEngineEnv`, with `Invalid input: expected string, received undefined at SUPABASE_URL`, because a preview deployment holds no credentials.
Over three hours the project answered 1,360 HTTP 500s across 51 branches and 29 successes, 20 of them on the staging lane.
The two readings before it, on 2026-08-19, found the opposite: nothing had synced since 2026-08-13 in any environment, which is why the production stand-down deployed that morning and left both crons firing.
So the Inngest half of the integration was repaired between those two dates, and the condition it then started publishing was the wrong one.

**A deployment still reaches the route, and whether Inngest accepted the sync is not knowable from here.**
Read on 29 August 2026 off the project's own runtime log, read-only, over the seven days to that date.
`/api/inngest` answered 164 times on the staging lane and between three and six times each on four pull request branches, and the same window filtered to error, fatal and warning level returned no rows at all.
Three calls in a burst is the shape of the `GET`, `PUT` and `POST` the 2026-08-22 reading measured, so deployments are still calling the route and the 1,360-an-hour failure above has stopped, which is what "Preview is stood down" and `refuseUnrunnableSchedules` were merged for.
Those are grouped counts and not the log lines behind them: individual lines fall outside the plan's runtime-log retention within a day or so, so a later reader gets the counts and not the methods, and the burst shape is read off the counts rather than off a `PUT` seen again.
**That reading cannot say whether Inngest holds an app for any of those branches**, because a sync is Inngest accepting the `PUT` rather than this route answering it, and the list of apps and enabled environments is on the Inngest dashboard.
Nothing in this repository reaches that dashboard and no credential here can, so only whoever holds that account can settle it, and archiving an app that already holds a cron is settled there too.
The Vercel half was read from a machine already logged in to the Vercel account, which is not a credential this repository carries either.

**Which is why the function list is the only thing standing between a deployment and an hourly cron.**
It is read at the `PUT` and never again, and a wrong list is not a failed deploy: it is a green sync followed by a failure every hour in an environment nobody opens.
"Where the hourly crons run" above says what refuses that at the sync itself.

**The Vercel half of the integration.**
It is `icfg_8yt1WFHM5MyvSbYKgkHifeOL` on the team, project selection "all", holding `read-write:deployment`, `read:project` and `read-write:project-env-vars`.
Read on 2026-08-22, while the staging lane still existed: `ssoProtection`, `passwordProtection` and `trustedIps` were null on the project and on that custom environment, a Protection Bypass for Automation key exists anyway, the serve path is Inngest's own default, and the custom environment carried its own `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`, which is Inngest's documented setup for a Vercel custom environment.
The custom environment and those two keys went with the lane on 31 August 2026, so production's own pair is the one in use.
The Inngest half is a dashboard page the captain holds; nothing in this repository can read it and no credential here reaches it, so which projects and which environments are enabled to sync is settled there and not here.

**A branch environment archives itself and a custom one does not.**
Inngest archives a branch environment three days after its latest sync and extends that date on each one, which is what stopped the staging lane between 16 and 19 August 2026.
Syncing on every deployment resets that timer, which is the decision of 2026-08-17.
Inngest's own documentation for a Vercel custom environment prescribes an Inngest **custom** environment rather than a branch one, and a custom environment never archives, so it holds through a quiet three days with no merge as well.
None of that reaches the scheduler today: production is an Inngest production environment rather than a branch one, so it never archives on a timer at all, and the paragraph is kept for the day somebody stands a second lane back up.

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

**A typed cancellation reason for which precondition failed.**
Two reasons are filed today and both are facts about the card rather than about the weather: a job that stopped being needed is `precondition_false`, and a frost card a fresher warning replaced is `superseded_by_new_task`, each with the generator's own prose in `reason_detail`.
`status_reason` also declares `hard_freeze_in_window` and `rain_satisfied`, and choosing between those two would mean the task engine emitting a typed reason beside its sentence, which it does not do yet.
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
