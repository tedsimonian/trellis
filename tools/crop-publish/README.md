# Publishing the crop catalogue

`pnpm crops:publish` copies the curated crop records at `data/crops/*.yaml` into the `crops` tables of a Supabase project.

The YAML files stay the source of truth.
The database holds a validated copy so the engine can join against it, which is what `supabase/migrations/0003_crops.sql` says the tables are for.

## What it writes

One curated record fills six tables.

| Table                     | What goes in it                                                      |
| ------------------------- | -------------------------------------------------------------------- |
| `crops`                   | One row per record, plus the whole validated record in `document`.   |
| `crop_stages`             | The stage spine, numbered from one along the record's own order.     |
| `crop_greenhouse_targets` | The curated temperature, humidity and light targets, per stage.      |
| `crop_problems`           | The curated pests, diseases and disorders.                           |
| `crop_sources`            | Every citation, filed under the field group that made the claim.     |
| `crop_conflicts`          | Every recorded disagreement between sources, and how it was settled. |
| `crop_revisions`          | The published version, appended and never rewritten.                 |

Three columns on `crops` are left null, because no curated field answers them.
`sow_indoor_weeks_before_last_frost_min` and `_max` would be arithmetic over two other cited figures, which the task engine already does against a real climate cell.
`soil_temp_germination_optimal_c` and `water_mm_per_week` are a band on the record and one number in the column, and picking a point out of a band would state a figure no source published.
Nothing is lost: the whole record is in `document`.
See `NOT_CURATED` in `src/rows.ts`.

## Which project it writes to

**The production project, since 31 August 2026.**

It reads `SUPABASE_PROJECT_REF`, `SUPABASE_URL` and `SUPABASE_SECRET_KEY` from the repository's `.env` at the root.
That file held development values until the captain collapsed the two environments into one, and local work now points at the production Supabase project, so a run of this command from a maintainer's own machine writes to the database real gardeners are planned against.
The production values still carry the same names in `.env.production` and this command still never opens that file, but that is no longer a separation between two projects: both files name one project now.

It prints the project reference before it writes anything.
**`--expect-project-ref <ref>` is the only thing standing between a mis-set `.env` and the live catalogue, and it matters more now than it did rather than less.**
A wrong value used to fail safe, because the worst it could reach was a development project nobody was reading; there is no second project to land in any more, so the flag is the whole of the check that the run is writing where it was meant to.
Pass it on every run.

The repository `.env` has not been switched across yet and still names `eqexvbkgkutxjahrywve`, the old development project, so a run today writes there and the flag below would refuse it.
`rlxoujuugtjgepoxuqoh` is the production reference and is the value `.env` is going to hold.

## Running it

```
pnpm crops:publish --expect-project-ref rlxoujuugtjgepoxuqoh
```

`--dry-run` plans and prints without writing.

Running it again is safe.
A record whose version is already published and whose content has not changed is left alone, so a second run writes nothing and bumps nothing.

## What it refuses

`crop_revisions` is append-only, and every task and diary entry pins the crop version it was built from, so a published version is a promise about what the gardener was told at the time.

- A record edited without a new `version` is refused.
  Raise `version` in the YAML.
- A record whose `version` is behind the database is refused, because publishing it would be a silent rollback.
- Any record that fails the schema or the consistency linter stops the whole run, before the first write.

A crop that is in the database and no longer has a file is reported and left alone, because deleting it would take its revisions with it.

## How it proves the write landed

The run reads the database back afterwards and re-derives the same decision from what it found.
Every crop has to come back as already published and matching its record, which is a stronger claim than any write reporting success.

## Why it is not in CI

It needs a secret and writes to a live project.
`.github/workflows/ci.yml` runs only checks that read committed data, and it stays that way.
