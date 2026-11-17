# @trellis/engine

Runs the task pipeline on a schedule and sends what comes out of it. It is the only thing that
decides when a gardener is asked something and the only thing that writes a task row.

## What it does

Serves three routes. `/api/inngest`, from `apps/engine/src/handler.ts`, hands Inngest the functions
`apps/engine/src/index.ts` exports. `/api/identity`, from `apps/engine/src/identity/handler.ts`,
answers a `DELETE` carrying a gardener's own session by deleting the sign-in identity behind it.
`/api/sensors/connect`, from `apps/engine/src/sensors/handler.ts`, answers a `POST` carrying a
gardener's session and their Ecowitt keys: it lists the stations the keys reach, or, given a sensor
the gardener owns, checks the keys reach its station and stores them encrypted.

The build also writes four public pages into `apps/engine/public/`: `/privacy`, `/help`, `/delete-account`
and `/licences`. They come from `apps/engine/src/site/`, name the operator in `packages/domain/src/site.ts`
and list the licences of the phone app's dependencies. `OPERATOR` holds placeholder values until launch.

| Function          | Fires on                   |                                                                              |
| ----------------- | -------------------------- | ---------------------------------------------------------------------------- |
| `dailyPass`       | `TZ=UTC 0 * * * *`         | A pass over every live space where it is hour 5 in that space's own timezone |
| `dailyDigest`     | `TZ=UTC 0 * * * *`         | The day's one message, to every gardener whose own chosen hour it is         |
| `forecastChanged` | `trellis/forecast.changed` | A pass over the one space the event names                                    |
| `pushReceipts`    | `trellis/push.sent`        | Fifteen minutes on, reads Expo's receipts and deletes the dead tokens        |
| `pullSensorDays`  | `TZ=UTC 0 * * * *`         | Each missing recent day of rain from every Ecowitt gauge at hour 3 locally   |

`dailyPass` and `forecastChanged` share `runSpacePass` in `apps/engine/src/pipeline/pass.ts`. A crop
record the schema refuses, or whose prose will not render, costs that crop and nothing more.
`dailyPass` then fails once every space is done (`decisions/0001`).

```
pnpm engine:dev                                              serve every route on port 3010, in Inngest dev mode
pnpm engine:pass --space <garden space id> [--at <instant>]  run one pass and print what it did
```

Both need `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the repository `.env` and check `process.env`
against the `TRELLIS_*` schema `@trellis/config` owns (`decisions/0006`). `apps/engine/src/schedules.ts`
keeps the hourly crons off a `preview` deployment.

## Contributing

The judgment is not here: when a task appears and what it says belong to `@trellis/task-engine`.
Under `apps/engine/src/`, `read/` reads, `write/` writes, `pipeline/` orders the pass, `sensors/`
reads a gardener's devices and `notify/` composes and sends. `apps/engine/src/clock.ts` is the only
file here allowed to read the wall clock.
A route needs a committed entry under `apps/engine/api/` and a target in `apps/engine/build.ts`.

## Running it locally

1. Write the repository `.env` first. `pnpm engine:dev` imports the handler at module scope, so it
   reads `SUPABASE_URL` and `SUPABASE_SECRET_KEY` before it serves anything and refuses without them.
2. Run `pnpm engine:dev`. It serves the same handler Vercel serves, over `node:http`, so the function
   list is not wired twice.
3. Run `npx inngest-cli@latest dev -u http://127.0.0.1:3010/api/inngest`. It discovers all five functions,
   runs the crons on their own schedule and gives a UI on `http://127.0.0.1:8288`. Without it nothing
   fires, because Inngest is what drives `dailyPass`, `dailyDigest`, `forecastChanged`, `pullSensorDays` and `pushReceipts`.
4. To run one pass by hand instead, `pnpm engine:pass --space <garden space id>`. A project with no
   garden in it has nothing to plan for; `tools/dev-garden/README.md` is how one is loaded.
