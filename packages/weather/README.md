# @trellis/weather

Turns what Open-Meteo publishes into the `Forecast` the product plans against. It holds the frost
probability model, the mapping from the daily series onto a forecast day, and the recordings on disk
that stand in when no live forecast reaches the day being planned. `apps/engine` and `apps/app` both
call it; `tools/season-seed` and `tools/simulate-season` read its recordings.

## What it does

`fetchForecast(request, issuedAt)` asks the forecast endpoint for the aggregate daily series and the
per-model minima together, and returns a `Forecast`: the cell, the place, the moment it was issued, a
line of provenance, one `ForecastDay` a day, and `recent_rain`, the rain measured on each of
the days before today that the watering hold counts. The stated temperature is the median of the models
that answered and the frost probability is the share of them reaching the frost threshold.
`fetchObserved(request, retrievedAt)` returns the same shape from the reanalysis archive, where the
probability is one or nothing because the day has happened. Hosts, the timeout and the frost provider
come from `packages/config/src/env.ts`. `pnpm weather:record` records one to
`data/fixtures/weather/` and prints what it wrote.

| Flag                                      |                                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------------- |
| `--latitude`, `--longitude`, `--timezone` | The place. All three are required                                            |
| `--now`                                   | Required. The day the recording is issued on, as a calendar day              |
| `--observed-from`                         | Read the archive from this day instead of the forecast                       |
| `--days`                                  | How many archive days to ask for. Writes to `seasons/` inside that directory |
| `--replay-as`                             | Relabel the dates from this day onward. The numbers do not change            |

Two entry points. `@trellis/weather/pure` is `packages/weather/src/frost.ts` and
`packages/weather/src/open-meteo.ts` alone, because Metro bundles it into the phone app and no file
it reaches may import a Node builtin, which `pnpm lint` refuses. `@trellis/weather` adds
`packages/weather/src/source.ts`, which reads and writes the recordings and whose
`resolveForecast(request, options)` answers a day from the live forecast or from a recording, and
`packages/weather/src/observed.ts`, which asks the reanalysis archive.

## Contributing

The frost model is `packages/weather/src/frost.ts`, but the bands it reads are
`FROST_BAND_THRESHOLDS` in `packages/domain/src/constants.ts`, so a band moves there. The variables
asked for are two separate lists, `packages/weather/src/open-meteo.ts` for the forecast and
`packages/weather/src/observed.ts` for the archive, so a field added to a forecast day is added in
both and in `forecastSchema` in `packages/domain/src/weather.ts`, which is strict. `refuseWhatTheMappingLost` throws when a day Open-Meteo answered
completely does not survive the mapping, so a field that quietly drops days fails loudly. Check a
change with `pnpm typecheck` and `pnpm lint`, then record a forecast and read the days it prints.
