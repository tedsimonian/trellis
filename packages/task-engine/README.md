# @trellis/task-engine

Decides what a gardener is asked to do today. Given one garden on one day, it
returns the tasks worth releasing and the reason each one is or is not ready.
It is the product's judgment, and nothing in it touches a database or a network.

## What it does

`generateCandidates(context)` takes a `GenerationContext` and returns the candidates it raises and
the ones it held, each held one with its reason. The context is plain data, assembled by the caller:

| In                                                                                 |                                                                                                              |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `today`, `at`, `units`                                                             | The garden's own day, already answered, and how to say a measurement                                         |
| `space`, `crops`                                                                   | The containers and plantings, and the curated records they point at                                          |
| `climate`, `forecast`, `forecastReach`                                             | The cell's frost dates and hardiness, the days ahead and the rain of the week before, and how far they reach |
| `minutesAWeek`                                                                     | What the gardener said they can give, or nothing                                                             |
| `openTasks`, `unanswered`, `recentlyReleased`, `releasedToday`, `releasedThisWeek` | What has already been asked                                                                                  |
| `answered`                                                                         | The open tasks the gardener has answered, which the open-task cap skips                                      |
| `heldSince`                                                                        | The day the weekly budget first held each job still waiting                                                  |
| `toldTooLate`                                                                      | The plantings already sent a too-late notice, open or answered, so none is sent twice                        |

The rules are functions in `generate.ts`, one to a task, in the lists `generateCandidates` walks.
Their judgments live one to a file: `frost-anchor.ts` anchors a sowing window to a frost date,
`capacity.ts` decides whether a crop fits a container, `watering.ts` and `hardening.ts` and the
rest each own one task's state. `templates.ts` holds the wording, `synthesise.ts` fills its slots.

`orderForDay` in `day-order.ts` puts the open tasks in the order the day screen lists them, so the
app and the daily digest name the same first task.

`establishedWeatherClauses`, `jobWeather` and `renderedSlots` are what the model layer's weather
clause step reads, kept for when it comes back (`decisions/0052`).

There is no command. `pnpm simulate:season` drives it over a recorded season.

## Contributing

To change when a task appears, change its rule in `generate.ts`. `validate.ts` can still refuse a
candidate the rule raised, so a task that never appears may be refused there instead. To change
what it says, change `templates.ts`. To add a kind of task, add its family to
`data/enums/task_family.yaml` and run `pnpm generate`. Every record that covers every `TaskFamily`
needs an entry for the new family. `pnpm typecheck` names the ones that are still missing. Write
the rule in `generate.ts` and put it in the rule list it belongs in. Give it a template in
`templates.ts`. A template's headline and card body have to fit the card at their widest, and
`pnpm copy:check` is the gate step that proves it; `tools/copy-fit/README.md` is how a slot is
budgeted.

Check a change by running `pnpm simulate:season --space <garden> --recording <recorded season>`
and reading the season it produces. `data/fixtures/` is fixed input, not sample data: the
simulator and the seeded season both read it, so editing a fixture changes what they mean.

Its scenario tests are in `tools/simulate-season/src/*.test.ts`.
