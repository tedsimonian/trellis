# @trellis/simulate-season

Runs the task engine forward over a recorded season, one day at a time, with a scripted gardener
answering some of what it asks. It judges a change to a rule in `packages/task-engine` over a spring.

## What it does

Reads the garden spaces named on the command line, the crop records in `data/crops/` and one
recorded season, then prints what the engine released and what became of each card.

```
pnpm simulate:season \
  --space fixtures/minneapolis-raised-bed.yaml \
  --recording 44.98_-93.26_2027-03-01.json \
  --behaviour realistic
```

| Flag             | What it takes                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| `--space`        | A garden space file, relative to `data/` or absolute. Repeat it to walk spaces together. Required |
| `--recording`    | A season file, relative to `data/fixtures/weather/seasons/` or absolute. Required                 |
| `--behaviour`    | `diligent`, `realistic`, `absent`, `reports_readings` or `never_reports`. Defaults to `realistic` |
| `--seed`         | Names the choices the scripted gardener makes. Defaults to `trellis`                              |
| `--from`, `--to` | The days to walk between. Default to the first and last day the recording holds                   |
| `--time-budget`  | A band from `data/enums/weekly_time_budget.yaml`. Unset means no band was answered                |
| `--length`       | `metric` or `imperial`. Defaults to the first space's country                                     |
| `--temperature`  | `celsius` or `fahrenheit`. Defaults to the first space's country                                  |

The climate cell comes from the first `--space`, found in `data/climate/` by its coordinates.
Every choice the scripted gardener makes is seeded, so the same arguments give the same report.

## Contributing

`tools/simulate-season/src/simulate.ts` walks the days and keeps the ledger, and is the package
entry point: `simulateSeason` takes a `SeasonRun` and gives back a `SeasonResult`. The scripted
gardener is `tools/simulate-season/src/behaviour.ts` and the wording of the report is
`tools/simulate-season/src/report.ts`. To add a gardener, add a name to `BEHAVIOUR_NAMES` and answer
for it in `willDo`. A task that never appears is a rule in `packages/task-engine` rather than a
fault here. The tests are in `tools/simulate-season/src/scenarios/<family>/`, one folder per kind of card. `pnpm typecheck`, `pnpm lint` and `pnpm test` check a change; the tests walk a recorded season.

## Recording a season

1. Look in `data/climate/` for a cell at the garden's coordinates, named
   `<latitude>_<longitude>.yaml`. Without one the run stops, because the frost dates and
   the hardiness zone are read from there.
2. If there is none, derive it:

   ```
   pnpm climate:derive --latitude 44.98 --longitude -93.26 \
     --timezone America/Chicago --today 2027-03-01
   ```

3. Record the weather. `--observed-from` reads the archive instead of the forecast,
   `--replay-as` relabels the dates onto the season you want to walk, and `--days` says
   how long the recording runs:

   ```
   pnpm weather:record \
     --latitude 44.98 --longitude -93.26 --timezone America/Chicago \
     --now 2026-08-12 --observed-from 2025-03-01 --replay-as 2027-03-01 --days 245
   ```

4. Passing `--days` puts the file in `data/fixtures/weather/seasons/`, so a season is
   never mistaken for a forecast. The dates are relabelled and the numbers are not,
   which the provenance line the recording carries states in full. That line is printed
   at the top of every report.
5. Write a garden space file under `data/fixtures/`, with `location` holding the same
   coordinates as the cell. `data/fixtures/` is fixed input rather than sample data:
   `tools/season-seed` reads `fixtures/minneapolis-app-seed.yaml` out of it, so editing
   an existing fixture changes the seeded season as well.
6. Run the command with `--space` and `--recording` naming the two new files.
