# @trellis/engine

The service that runs the Trellis task pipeline on a schedule.

It is the only thing in this product that decides _when_, and the only thing that writes a row into `tasks`.
Everything it decides _what_ with is a package that already exists: it imports `@trellis/task-engine`, `@trellis/agent`, `@trellis/climate`, `@trellis/weather` and `@trellis/domain`, and it holds no second copy of any rule in any of them.

## What it does

Three things, and the first two are the same pipeline behind two different triggers.

**The daily pass, per timezone bucket.**
`src/functions/daily-pass.ts`.
An hourly cron that asks which gardens are at five in their own morning, sweeps each one's elapsed windows, and runs a pass over each.
The bucket keys on `locations.timezone` rather than on `profiles.timezone`, because a Minneapolis bed does not become a Seoul bed when its owner moves.
One hourly cron rather than one cron per timezone, because forty crons have to be kept in step with a list of timezones nobody maintains.

**Forecast-change revalidation.**
`src/functions/forecast-changed.ts`.
The same pass, on the `trellis/forecast.changed` event, without waiting for morning.
There is no revalidation-only path, because plan section 5.7's Thursday is its own Monday with a different forecast in it.

**The expiry sweep.**
`runExpirySweep` in `src/pipeline/pass.ts`.
A window that closed with nobody answering gets a status event and a diary entry, filed against the instant the window closed rather than the instant the sweep ran.
It waits first, though.
A closed window is when the gardener is about to be asked, and `observe.confirm` raises that question after the family's own grace period, so expiring inside that span would expire a job the product is still asking about.
`confirmationOpportunityDays` in the task engine is the whole span, and the sweep and the season simulator read the one definition.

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

**A notification.**
`task_notifications` and `notification_sends` are still ungranted and nothing here writes them.
Promotion is where a send would be queued from when that slice lands.

**Three planting columns.**
`last_watered_on`, `hardening_off_days_done` and `last_hardened_off_on` have no column yet.
`src/read/history.ts` derives all three from the day completed tasks were effective on, which is the same fact the columns will hold, and it is the file that gets deleted the day they land.
