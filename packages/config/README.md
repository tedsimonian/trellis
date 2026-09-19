# @trellis/config

Holds what a workspace needs before it can do work of its own: where the repository sits on disk,
what the environment may say, and how a command line starts and stops. Sixteen workspaces use it.

## What it does

`REPO_ROOT` comes from this module's own URL, three directories up from `packages/config/src/`.
Joined onto it are `DATA_DIR` (`data`), `ENUM_SOURCE_DIR` (`data/enums`), `CROP_DIR`
(`data/crops`), `CLIMATE_DIR` (`data/climate`), `MODEL_REGISTRY_DIR` (`data/models`),
`WEATHER_FIXTURE_DIR` (`data/fixtures/weather`), `CLIMATE_VALIDATION_FIXTURE_DIR`
(`data/fixtures/climate-validation`) and `MIGRATIONS_DIR` (`supabase/migrations`).

`loadEnv()` reads `process.env`, or a source handed to it. Every variable below has a default or is optional, so a missing
one is never an error. One that is there and wrong throws, naming it and what was expected.

| Variable                     | Value                                                                      |
| ---------------------------- | -------------------------------------------------------------------------- |
| `TRELLIS_FORECAST_HOST`      | A URL. Defaults to `https://api.open-meteo.com`                            |
| `TRELLIS_ARCHIVE_HOST`       | A URL. Defaults to `https://archive-api.open-meteo.com`                    |
| `TRELLIS_ENSEMBLE_HOST`      | A URL. Defaults to `https://ensemble-api.open-meteo.com`. Nothing reads it |
| `TRELLIS_FROST_PROVIDER`     | `multi_model`. `ensemble` is refused at load: `decisions/0006`             |
| `TRELLIS_WEATHER_SOURCE`     | `auto`, `live`, `archive` or `fixture`. Defaults to `auto`                 |
| `TRELLIS_REQUEST_TIMEOUT_MS` | A positive whole number of milliseconds. Defaults to `20000`               |
| `TRELLIS_OPEN_METEO_API_KEY` | A string with something in it. Optional, and there is no default           |

`readRepositoryEnvFile()` parses `.env` at the repository root, or `.env.production`, and gives
nothing back when absent. `packages/config/src/hosted-project.ts` turns a project reference into a Supabase
hostname and address, reads one back out of an address, and asks the DNS whether the project
answers. `refuseAProjectThatIsGone` throws when the name does not exist and warns when the lookup failed.

`runCommandLine(run)` hands `process.argv` to `run`, a `(argv: readonly string[]) => Promise<number>`,
sets `process.exitCode` to that number, and returns nothing. A throw prints its message and sets the
code to 1. `argument`, `required` and `argumentList` read `--name value` pairs out of that argv.

## Contributing

A new environment variable goes in the schema in `packages/config/src/env.ts`, with a default or optional
so a machine without it still starts. A new repository directory goes in `packages/config/src/paths.ts`,
a new file in `packages/config/src/index.ts`. `pnpm typecheck` and `pnpm lint` check it.
