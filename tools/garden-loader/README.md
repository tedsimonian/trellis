# @trellis/garden-loader

Turns a garden written down on disk into the plain data the task engine takes.
It holds the reading and the refusing: the space file, the crop records and the
climate cell, each checked before a caller sees it.

## What it does

A relative space path resolves against `data/`, so a caller names
`fixtures/minneapolis-raised-bed.yaml`. The crop records and the climate cells
are found on their own, in `data/crops/` and `data/climate/`. A space no climate
cell covers is refused, with the `pnpm climate:derive` line that derives one.

| Entry point                         | What it takes back                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| `resolveSpacePath(given)`           | The path. An absolute one passes through, a relative one joins onto `data/`  |
| `loadSpaceFile(given)`              | One `GardenSpace`, parsed from YAML and put through `gardenSpaceSchema`      |
| `loadSpaceFiles(given)`             | One `GardenSpace` or more, never none. An empty list is `Missing --space.`   |
| `loadValidatedCrops()`              | Every `CropRecord`, or a refusal naming `pnpm crops:validate`                |
| `loadGuardedCell(space, today)`     | A `GuardedCell`: the `cell`, and a `warning` that is a string or `null`      |
| `unitPreferencesFrom(space, flags)` | `UnitPreferences`, from the flags below or from the space's country          |
| `timeBudgetFrom(given)`             | A `WeeklyTimeBudget` from `--time-budget`, or `null` when the flag is absent |
| `GARDEN_FLAG_OPTIONS`               | The three flags below, as `parseArgs` options                                |

Three flags are read by the caller's `parseArgs`. `--length` is `metric` or `imperial`,
`--temperature` is `celsius` or `fahrenheit`, and both fall back to what the
space's country says. `--time-budget` is one of the `weekly_time_budget` values.
There is no command. `pnpm dev:garden`, `pnpm simulate:season` and `pnpm generate` each drive it.

## Contributing

To change what a space file may say, change `gardenSpaceSchema` in
`packages/domain/src/garden.ts` rather than the reader here. To change what is
refused, change `tools/garden-loader/src/load.ts`; to change a flag,
`tools/garden-loader/src/arguments.ts`. The callers are
`tools/dev-garden/src/cli.ts`, `tools/season-seed/src/generate.ts` and
`tools/simulate-season/src/cli.ts`, only the last of which reads the flags.
`pnpm typecheck` names the callers a changed signature breaks.

`data/fixtures/` is fixed input, not sample data. All three callers name a space
file in it, so editing a fixture changes what they mean.
