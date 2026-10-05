# @trellis/engine

Runs the task pipeline on a schedule and sends what comes out of it. It is the only thing in the
product that decides when a gardener is asked something, and the only thing that writes a task row.
It holds one route that is not a schedule at all, where a sign-in identity is deleted.

## What it does

Serves two routes. `/api/inngest`, from `apps/engine/src/handler.ts`, is Inngest's, and hands it the
functions `apps/engine/src/index.ts` exports. `/api/identity`, from `apps/engine/src/identity/handler.ts`,
answers a `DELETE` carrying a gardener's own session by deleting the sign-in identity behind it.

| Function          | Fires on                   |                                                                                                                                                                   |
| ----------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dailyPass`       | `TZ=UTC 0 * * * *`         | A pass over every live space where it is hour 5 in that space's own timezone, after filing the closed windows the phone answered and expiring the ones nobody did |
| `dailyDigest`     | `TZ=UTC 0 * * * *`         | The day's one message, to every gardener whose own chosen hour it is                                                                                              |
| `forecastChanged` | `trellis/forecast.changed` | A pass over the one space the event names                                                                                                                         |

`dailyPass` and `forecastChanged` share `runSpacePass` in `apps/engine/src/pipeline/pass.ts`: assemble,
generate and validate through `@trellis/task-engine`, review through `@trellis/agent`, refuse what will
not render into card text, promote what survives, retire what no longer holds, and warn on a frost night.

A crop record the schema refuses, or whose prose will not render, costs that crop and nothing more: the
pass skips it and plans every other crop in the garden. `dailyPass` then fails once every space is done,
naming the crop, the field, the error and how many gardens were affected, so the run stays red until the
file is fixed. `decisions/0001-the-stored-crop-record-is-a-copy.md` says why.

```
pnpm engine:dev                                              serve both routes on port 3010
pnpm engine:pass --space <garden space id> [--at <instant>]  run one pass and print what it did
```

Both read `SUPABASE_URL` and `SUPABASE_SECRET_KEY` from the repository `.env` and refuse to start
without them, and both check `process.env` against the `TRELLIS_*` schema `@trellis/config` owns, so a
value it refuses stops the engine at the start rather than part way through a pass
(`decisions/0006-the-ensemble-setting-is-refused-until-someone-writes-it.md`). `apps/engine/src/schedules.ts` keeps both crons off a deployment that names itself `preview`.

## Contributing

The judgment is not here. When a task appears and what it says belong to `@trellis/task-engine`;
this service assembles the context, files what comes back and sends it. Under `apps/engine/src/`,
`read/` reads, `write/` writes, `pipeline/` orders the pass and `notify/` composes and sends.
`apps/engine/src/clock.ts` is the only file here allowed to read the wall clock, and `eslint.config.mjs`
carves it out by name. A route needs an entry under `apps/engine/api/` and a target in
`apps/engine/build.ts`; Vercel matches `api/` against the cloned tree before it builds, so those
entries are committed and the bundles they re-export are not. Check a change with `pnpm gate`, which
typechecks, lints and formats this workspace.

## Running it locally

1. Write the repository `.env` first. `pnpm engine:dev` imports the handler at module scope, so it
   reads `SUPABASE_URL` and `SUPABASE_SECRET_KEY` before it serves anything and refuses without them.
2. Run `pnpm engine:dev`. It serves the same handler Vercel serves, over `node:http`, so the function
   list is not wired twice.
3. Run `npx inngest-cli@latest dev -u http://127.0.0.1:3010/api/inngest`. It discovers all three functions,
   runs the crons on their own schedule and gives a UI on `http://127.0.0.1:8288`. Without it nothing
   fires, because Inngest is what drives `dailyPass`, `dailyDigest` and `forecastChanged`.
4. To run one pass by hand instead, `pnpm engine:pass --space <garden space id>`. A project with no
   garden in it has nothing to plan for; `tools/dev-garden/README.md` is how one is loaded.
