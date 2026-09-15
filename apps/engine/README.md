# @trellis/engine

Runs the task pipeline on a schedule and sends what comes out of it. It is the only thing in the
product that decides when a gardener is asked something, and the only thing that writes a task row.
It holds one route that is not a schedule at all, where a sign-in identity is deleted.

## What it does

Serves two routes. `/api/inngest`, from `apps/engine/src/handler.ts`, is Inngest's, and hands it the
functions `apps/engine/src/index.ts` exports. `/api/identity`, from `apps/engine/src/identity/handler.ts`,
answers a `DELETE` carrying a gardener's own session by deleting the sign-in identity behind it.

| Function          | Fires on                   |                                                                                                                                     |
| ----------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `dailyPass`       | `TZ=UTC 0 * * * *`         | A pass over every live space where it is hour 5 in that space's own timezone, after expiring the windows that closed with no answer |
| `dailyDigest`     | `TZ=UTC 0 * * * *`         | The day's one message, to every gardener whose own chosen hour it is                                                                |
| `forecastChanged` | `trellis/forecast.changed` | A pass over the one space the event names                                                                                           |

`dailyPass` and `forecastChanged` share `runSpacePass` in `apps/engine/src/pipeline/pass.ts`: assemble,
generate and validate through `@trellis/task-engine`, review through `@trellis/agent`, promote what
survives, retire what no longer holds, and warn on a frost night.

```
pnpm engine:dev                                              serve both routes on port 3010
pnpm engine:pass --space <garden space id> [--at <instant>]  run one pass and print what it did
```

Both read `SUPABASE_URL` and `SUPABASE_SECRET_KEY` from the repository `.env` and refuse to start
without them. `apps/engine/src/schedules.ts` keeps both crons off a deployment that names itself `preview`.

## Contributing

The judgment is not here. When a task appears and what it says belong to `@trellis/task-engine`;
this service assembles the context, files what comes back and sends it. Under `apps/engine/src/`,
`read/` reads, `write/` writes, `pipeline/` orders the pass and `notify/` composes and sends.
`apps/engine/src/clock.ts` is the only file here allowed to read the wall clock, and `eslint.config.mjs`
carves it out by name. A route needs an entry under `apps/engine/api/` and a target in
`apps/engine/build.ts`; Vercel matches `api/` against the cloned tree before it builds, so those
entries are committed and the bundles they re-export are not. Check a change with `pnpm gate`, which
typechecks, lints and formats this workspace.
