# @trellis/season-seed

The second half of `pnpm generate`. It runs the curated data under `data/` through
the task engine one day at a time and writes the season, and the whole crop catalogue
beside it, into `apps/app/src/generated/`.

## What it does

Replays one garden across one recorded forecast and writes two artefacts, neither
of which may be edited by hand.

| In                                                   |                                                                               |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| `data/fixtures/minneapolis-app-seed.yaml`            | The garden it plans for, named by `SEED` in `tools/season-seed/src/season.ts` |
| `data/fixtures/weather/44.98_-93.26_2026-08-18.json` | The recorded forecast for that garden's cell, found by cell key and first day |
| `data/crops/`                                        | Every curated crop record, validated and linted before use                    |
| `data/climate/`                                      | The frost dates and hardiness for the cell, after the terrain guard           |

| Artefact                                   | What is in it                                                                                                                    |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `apps/app/src/generated/seeded-season.ts`  | `SEEDED_SEASON`, and a re-export of the five wire types from `apps/app/src/model/wire-season.ts`, where they are written by hand |
| `apps/app/src/generated/crop-catalogue.ts` | `CROP_CATALOGUE`, every curated record keyed by slug, in slug order                                                              |

The app reads the five wire types, and only as types; it imports `SEEDED_SEASON`
nowhere, which is what the `ignoreExports` entry in `.fallowrc.json` records.

```
pnpm generate        write them
pnpm generate:check  fail if they disagree with the curated data
```

## Contributing

Change the curated data under `data/`, never a generated file. `generate:check`
is a gate step and compares file contents, so a hand edit to either artefact
fails the build. To move the season, move `SEED` in `tools/season-seed/src/season.ts`
and the planting dates in the fixture with it, record the weather that covers the new
first day with `pnpm weather:record`, then regenerate. The generator is
`tools/season-seed/src/generate.ts`, which also holds the header each artefact carries,
and `tools/season-seed/src/run.ts` is what drives it.
