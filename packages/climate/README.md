# @trellis/climate

Turns a reanalysis archive into the frost dates and hardiness zone a place is
planned by. It holds one derived file per grid cell in `data/climate/`, the code
that derives one, and the guard that pulls those dates in where the archive and
an official zone map disagree. The app, the engine and the tools all read it.

## What it does

`pnpm climate:derive` asks Open-Meteo's archive for daily minimum air and soil
temperature over a window it works out from `--today`, counts a p10/p50/p90 band
for the last spring and first autumn frost, derives a hardiness zone from the
yearly minima, and writes one YAML file into `data/climate/`. Open-Meteo's free
plan is non-commercial use only. There is no `--help`.

| Flag                       |                                                                       |
| -------------------------- | --------------------------------------------------------------------- |
| `--latitude` `--longitude` | Required. Rounded to two decimals, and that rounding is the cell key  |
| `--timezone`               | Required. The IANA name the archive is asked for                      |
| `--today`                  | Required. An ISO date. It sets the window and `computed_at`           |
| `--zone` `--zone-source`   | Optional pair. The source must be `usda_phzm` or `nrcan`, or it drops |

A missing flag fails before any request goes out:
`pnpm climate:derive --latitude <lat> --longitude <lon> --timezone <IANA> --today <YYYY-MM-DD>`

Two entry points. `@trellis/climate/pure` is the derivation and the guard:
`deriveClimateCell(input)` returns a `ClimateCell`, and `guardFrostDates(cell)`
returns it with its frost dates pulled in and a warning, or unchanged and a
`null` warning. `deriveClimateCell` throws `PlaceNotCoveredError` for a southern
latitude or a half-year with no frost; `refuseSouthernLatitude` is the first check alone.
`@trellis/climate` adds `packages/climate/src/store.ts`, which
reads and writes `data/climate/`.

## Contributing

Change the counting in `packages/climate/src/derive.ts`; its thresholds are
constants in `packages/domain/src/constants.ts`. Keep file work in
`packages/climate/src/store.ts`: Metro bundles `packages/climate/src/pure.ts`
into the phone app, so no file that entry point reaches may import a Node
builtin. `pnpm lint` refuses one, and also
holds the gardener's sentence in `packages/climate/src/frost-confidence.ts` to a
stated unit. A file in `data/climate/` is generated, so rerun the command over that
cell rather than editing it, with the `--timezone`, `--today`, `--zone` and
`--zone-source` it was derived with, which its own `source_note`, `computed_at` and
`zone_source` record. `packages/climate/src/store.ts` writes a hash of the cell's
values into the file's banner, `packages/climate/src/check.ts` recomputes it offline,
and `pnpm generate:check` runs that as a gate step.
