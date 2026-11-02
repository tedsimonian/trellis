# @trellis/climate

Turns a reanalysis archive into the frost dates and hardiness zone a place is
planned by. It holds one derived file per grid cell in `data/climate/`, the code
that derives one, and the guard that pulls those dates in where the archive and
an official zone map disagree. The app, the engine and the tools all read it.

## What it does

`pnpm climate:derive` asks Open-Meteo's archive for daily minimum air and soil
temperature over a window it works out from `--today`, counts a p10/p50/p90 band
for the last spring and first autumn frost, derives a hardiness zone from the
yearly minima, and writes one YAML file into `data/climate/`. There is no `--help`.
Open-Meteo's free plan is non-commercial use only.

| Flag                       |                                                                       |
| -------------------------- | --------------------------------------------------------------------- |
| `--latitude` `--longitude` | Required. Rounded to two decimals, and that rounding is the cell key  |
| `--timezone`               | Required. The IANA name the archive is asked for                      |
| `--today`                  | Required. An ISO date. It sets the window and `computed_at`           |
| `--zone` `--zone-source`   | Optional pair. The source must be `usda_phzm` or `nrcan`, or it drops |

`pnpm climate:derive --latitude <lat> --longitude <lon> --timezone <IANA> --today <YYYY-MM-DD>`
fails on a missing flag before any request goes out.

`@trellis/climate/pure` is the derivation and the guard: `deriveClimateCell(input)`
returns a `ClimateCell`, and `guardFrostDates(cell)` returns it with its frost dates
pulled in and a warning, or unchanged and a `null` warning. `deriveClimateCell` throws `PlaceNotCoveredError` for a southern
latitude or a half-year with no frost. `@trellis/climate` adds `packages/climate/src/store.ts`,
which reads and writes `data/climate/`.

## Contributing

Change the counting in `packages/climate/src/derive.ts`; its thresholds are
constants in `packages/domain/src/constants.ts`. Keep file work in
`packages/climate/src/store.ts`: Metro bundles `packages/climate/src/pure.ts`
into the phone app, so no file that entry point reaches may import a Node
builtin, and `pnpm lint` refuses one. A file in `data/climate/` is generated, so
rerun the command over that cell with the flags its `source_note`, `computed_at` and
`zone_source` record. `packages/climate/src/check.ts` recomputes the hash `store.ts`
writes into the banner, and `pnpm generate:check` runs it.
