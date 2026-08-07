# Trellis

A gardening assistant that tells one gardener what to do in their own garden this week.

Every instruction it gives is built from a curated crop record with citations behind it and from real weather for the gardener's own coordinates.
It does not invent numbers, and where it does not know something it says so instead of guessing.

Right now this is a command line season simulator.
There is no app and no sign-in yet.

## Try it

```
pnpm install
pnpm simulate --space fixtures/minneapolis-raised-bed.yaml --date 2027-04-15
```

You get the day's tasks for a real raised bed in Minneapolis, each one showing the crop record and the precondition it came from, along with everything the engine decided **not** to say and why.

```
2027-04-15  Minneapolis, MN  zone 5a  last frost p50 04/21  tmin 7.1C  P(frost) 0%

RELEASED  urgency 3  window 04-15 -> 05-06  open
  Sow radish in the back raised bed
  The ground is warm enough now, at 11.3 C against the 4.4 C this crop needs.
  Make a shallow drill about 12.7 mm deep and sow thinly along the row.
  ...

HELD      sow.direct basil
  the outdoor sowing window opens on 2027-05-03, which is the date nine years in
  ten have finished frosting rather than the average

REJECTED  harvest.pick
  crop field radish.harvest.harvest_window_days is marked low confidence, so no
  task may be built from it
```

`data/fixtures/minneapolis-greenhouse.yaml` is the same garden's unheated greenhouse.

## How it decides things

**Dates are never calendar months.**
A crop record says "four weeks before the last spring frost", and the local frost dates come from thirty years of reanalysis for the gardener's own grid cell.
One record then works in every temperate region.

**A tender crop waits longer than a hardy one.**
Radish is anchored on the average last frost date.
Basil and tomato are held to the date nine years in ten have finished frosting, because the cost of being early is the whole planting.

**Nothing is said without a source.**
Every field group on a crop record carries three independent references, at least one of them from a national or state agricultural authority.
A field nobody publishes is marked low confidence, and a low confidence field blocks the task that would have quoted it.
That is why the run above refuses to write a harvest task.

**Weather is truncated at seven days.**
A fourteen day forecast is not information, so the engine never sees one.

## What is here

| Directory              | What is in it                                                                    |
| ---------------------- | -------------------------------------------------------------------------------- |
| `packages/domain`      | Shared types, the enumeration unions, and the window state rule.                 |
| `packages/crop-schema` | The crop record schema, the bounds, and the cross-crop consistency linter.       |
| `packages/climate`     | Hardiness zone and frost percentiles, derived from the reanalysis archive.       |
| `packages/weather`     | The forecast client and the frost probability providers.                         |
| `packages/task-engine` | The deterministic generator, the blocking validator, and template synthesis.     |
| `packages/db`          | The immutability probes, run against the real migrations.                        |
| `apps/curator`         | A local tool for writing crop records, with no framework and no deployment.      |
| `tools/simulate`       | The command line above.                                                          |
| `data/`                | The enumeration catalogue, the crop records, the climate cells and the fixtures. |
| `supabase/migrations`  | The schema.                                                                      |

## Working on it

See [AGENTS.md](AGENTS.md) for the commands, where the data lives and what is load bearing.
See [docs/licensing.md](docs/licensing.md) before any release: the weather API's free tier is non-commercial and that is a gate on shipping.
See [docs/enum-extension.md](docs/enum-extension.md) before adding a value to any closed vocabulary.
