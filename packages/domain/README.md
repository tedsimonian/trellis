# @trellis/domain

The words the rest of the repo speaks. Every closed vocabulary, every shape that
crosses a package boundary, and the small judgments that go with them. `TIERS.md` lists what
imports it. Nothing in it reaches a database, a file or a network.

## What it does

There is no command. The package exports one path, `packages/domain/src/index.ts`,
which re-exports every module below. Nothing else can be imported from it.

| File                                                                                                                                            | What it holds                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/domain/src/generated/enums.ts`                                                                                                        | Every vocabulary in `data/enums/`, as a values array, a union and a Zod schema                                                                                                                                                                          |
| `packages/domain/src/brands.ts`                                                                                                                 | `CalendarDay`, `MonthKey`, `PositiveInt`, `UnitInterval`, `ClockHour`. All but `MonthKey` have a constructor that throws                                                                                                                                |
| `packages/domain/src/garden.ts`, `packages/domain/src/container-size.ts`, `packages/domain/src/container-name.ts`                               | The space, container and planting records, the size bands a container may be answered in instead of a measurement, the small, medium or large a planter is answered in, and the plain name a container takes and the phrase a task sentence uses for it |
| `packages/domain/src/weather.ts`, `packages/domain/src/forecast-reading.ts`, `packages/domain/src/climate.ts`                                   | A forecast day, an observation (`WeatherObservation`), a climate cell and the zone number its label leads with, the reader that finds a day by date rather than by row position, and the overlay that puts a whole sensor day over the grid's rain      |
| `packages/domain/src/task.ts`, `packages/domain/src/status.ts`, `packages/domain/src/held.ts`                                                   | A candidate and a released task, the character caps its copy is measured against, its window state, which status changes are allowed, why one was held                                                                                                  |
| `packages/domain/src/constants.ts`                                                                                                              | The figures the rules read, and the tables keyed by task family: window bounds, withholding cost, repeat                                                                                                                                                |
| `packages/domain/src/units.ts`, `packages/domain/src/time-investment.ts`                                                                        | Length, temperature and volume measurements, unit preferences and the prose renderer; the time a gardener said they can give                                                                                                                            |
| `packages/domain/src/entitlements.ts`, `packages/domain/src/notifications.ts`, `packages/domain/src/identity.ts`, `packages/domain/src/site.ts` | Plan ceilings, the notification channel table and quiet hours, the request that deletes a sign-in identity, and who runs the public pages and where they live                                                                                           |
| `packages/domain/src/clock.ts`, `packages/domain/src/result.ts`                                                                                 | The time units, date arithmetic at UTC midnight, weekday and month names written out, the date order and clock a locale uses, and `Result`, `ok`, `err`, `assertNever`                                                                                  |

## Contributing

`packages/domain/src/generated/` is written by `tools/codegen` and must never be
edited by hand. To add or change a value, change `data/enums/*.yaml` and run
`pnpm generate`. `pnpm generate:check` is a gate step and it compares both
generated files against the source, so a hand edit to either one fails the build.

Everything else is written by hand. A new shape goes in the module it belongs to
and is exported from `packages/domain/src/index.ts`, or no caller can see it. A
record keyed by `TaskFamily` in `packages/domain/src/constants.ts` needs an entry
for every family, and `pnpm typecheck` names the ones that are missing.
`APPROACHING_WINDOW_HOURS` and `NAME_MAX_CHARS` are the two figures the database
repeats, so moving either takes a migration as well; `tools/codegen/README.md`
has the procedure.

A change here reaches every workspace that imports it, so `pnpm gate` is the check.
