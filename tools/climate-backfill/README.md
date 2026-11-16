# @trellis/climate-backfill

Gives a climate cell stored earlier the warm nights day and the warm soil day it lacks. A cell is a
shared row and a client never rewrites one, so a cell stored before a day field existed keeps a null
there until this runs.

## What it does

`pnpm climate:backfill` reads every stored cell that lacks the warm nights day or the
`warm_soil_never` marker. For each one it downloads the thirty-year archive over the window its
`computed_at` names, derives both, and writes only a field that is still null. The warm soil day and
its marker are written together, so a cell whose soil never warms enough is marked never and keeps a
null day. A stored day or marker is never replaced. The archive is asked to name the timezone from the
coordinates, because a stored cell does not keep one. A cell whose warm nights day derives null is
left null, so a second run writes nothing it did not write the first time.

```
--expect-project-ref <ref>   refuse unless .env names that project
--dry-run                    print what each cell would be given, write nothing
```

The project is `SUPABASE_PROJECT_REF`, `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, read from the
repository `.env` and then the environment, which wins. There is no `--help`.

## Contributing

The derivation is `packages/climate/src/derive.ts`, and this command reads only its warm nights and warm soil fields.
Which fields are filled is `tools/climate-backfill/src/plan.ts`. It is not a `pnpm gate` step, because
it needs the secret key. Run it once after the migration that adds a day field reaches the project,
and again whenever a failed cell is reported.

## Running it after a migration

1. Apply the migration to the project.
2. Run `pnpm climate:backfill --expect-project-ref <ref> --dry-run` and read one line per cell.
3. Run the same command without `--dry-run`. A cell that failed is named, and the exit code is 1. Run
   it again: a filled day is kept.
