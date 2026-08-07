# Trellis

A gardening assistant that tells one gardener what to do in their own garden this week, from curated crop data and real local weather.

At this point the repository holds slices 1 to 4 of the build plan: the monorepo and migrations, the enumeration catalogue and crop schema, climate and weather, and a command line season simulator.
There is no app, no sign-in, no AI model and no job scheduler yet.

## Gate policy

**Merge green-lit code.** Recorded 2026-08-07.

The three cheap checks run once over a branch before it merges, not on every commit.
Commits stay cheap, and nothing unchecked lands on the base branch.

The checks, in this order so it fails fast:

1. `fallow audit`
2. `pnpm typecheck`
3. `pnpm lint` and `pnpm format`

Add `pnpm enums:check` to that list, because a hand-edited generated artefact has to fail the build rather than drift quietly.

Tests and the build are deliberately absent from that list.
They belong to branch validation, which runs them anyway.

## Running it

```
pnpm simulate --space fixtures/minneapolis-raised-bed.yaml --date 2027-04-15
```

That is the milestone for slices 1 to 4.
`--space` resolves against `data/`, `--date` is the day being simulated, and `--now` overrides the wall clock for a reproducible run.
`data/fixtures/minneapolis-greenhouse.yaml` is the same garden's unheated greenhouse and exercises the greenhouse field group.

Other commands:

| Command                                 | What it does                                                                                            |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `pnpm enums:generate`                   | Rewrites the four generated artefacts from `data/enums/*.yaml`.                                         |
| `pnpm enums:check`                      | Fails when a generated artefact and the catalogue disagree.                                             |
| `pnpm crops:validate`                   | Schema, bounds, citations and the cross-crop consistency linter.                                        |
| `pnpm curator`                          | The crop curation tool, on `http://127.0.0.1:4319`. Local only, no framework, writes the YAML in place. |
| `pnpm climate:derive --lat .. --lon ..` | Derives a climate cell from the ERA5-Land archive into `data/climate`.                                  |
| `pnpm weather:record --lat .. --lon ..` | Records a forecast, or replays observed weather, into `data/fixtures/weather`.                          |
| `pnpm db:verify`                        | The Appendix A immutability probes, against the real migrations.                                        |

## Where the data lives

| Path                            | What is in it                                                                     |
| ------------------------------- | --------------------------------------------------------------------------------- |
| `data/enums/*.yaml`             | The enumeration catalogue. The only place a closed vocabulary is declared.        |
| `data/crops/<slug>.yaml`        | One curated crop record per file, with three citations behind every field group.  |
| `data/climate/<lat>_<lon>.yaml` | Derived frost percentiles, hardiness zone and soil gate for a rounded coordinate. |
| `data/fixtures/weather/`        | Committed weather recordings, so a simulator run is reproducible.                 |
| `data/fixtures/*.yaml`          | Example gardens, which is what `--space fixtures/...` resolves against.           |

## The database

The migrations in `supabase/migrations` are the schema, in filename order.
`0001_enums.sql` is generated and must not be hand-edited.

Local Supabase is `supabase start`, which needs Docker and the Supabase CLI.
**Neither is installed in this environment, so it has never been run here.**
The migrations are verified instead by `pnpm db:verify`, which applies every one of them to an in-process PostgreSQL (PGlite) along with the test-only `supabase/probes/auth-shim.sql`, then runs the Appendix A probes.
That is the same SQL Supabase would run, so a probe failure is a real failure.

There is no `supabase/config.toml` yet, and no `db:migrate` or `db:seed` script.
Both belong to slice 5, which is the first slice that reads or writes the database at runtime.

## Things that are load bearing

**Never read the clock inside the engine.**
`taskWindowState(task, at)` and every generator rule take the time as an argument.
The wall clock is read exactly once, at the edge, in `tools/simulate/src/cli.ts`.
The SQL side agrees: `trellis_task_window_state(status, start, end, at)` holds the rule and `task_view` passes `now()` into it.

**Never hand-edit a generated file.**
`packages/domain/src/generated/`, `apps/curator/src/generated/` and `supabase/migrations/0001_enums.sql` all come from `data/enums/*.yaml`.
Change the YAML and run `pnpm enums:generate`.

**Never invent a number.**
Every figure a task states comes from a curated crop record with three citations behind it.
Nothing averages two sources, and nothing substitutes a constant for a value that exists in the data.

**The free tier of Open-Meteo is non-commercial.**
See `docs/licensing.md`.
It is a release gate, not a preference.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
