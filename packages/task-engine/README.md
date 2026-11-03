# @trellis/task-engine

Decides what a gardener is asked to do today. Given one garden on one day, it
returns the tasks worth releasing and the reason each one is or is not ready.
It is the product's judgment, and nothing in it touches a database or a network.

## What it does

`generateCandidates(context)` takes a `GenerationContext`, plain data the caller assembles, and
returns the candidates it raises and the ones it held, each held one with its reason.
`GenerationContext` in `packages/task-engine/src/context.ts` names every field.

`generate.ts` holds the rule lists `generateCandidates` walks. A rule is a function, one to a task,
and a family has its own file in `rules/<family>.ts` (`decisions/0077`). `rules/builder.ts` holds what every rule shares, and `rules/cold-night.ts`,
`rules/sowing-heat.ts` and `rules/sowing-opens.ts` hold the holds more than one family reads.
Their judgments live one to a file: `frost-anchor.ts` anchors a sowing window to a frost date,
`capacity.ts` decides whether a crop fits a container, `watering.ts` and `hardening.ts` and the
rest each own one task's state. `templates.ts` joins the wording, which lives one family to a file in
`templates/<family>.ts`, and `synthesise.ts` fills its slots.

`orderForDay` in `day-order.ts` puts the open tasks in the order the day screen lists them, so the
app and the daily digest name the same first task.

`establishedWeatherClauses`, `jobWeather` and `renderedSlots` are what a weather clause step would
read. No model layer reads them today (`decisions/0076`).

There is no command. `pnpm simulate:season` drives it over a recorded season.

## Contributing

To change when a task appears, change its rule in `rules/`. `validate.ts` can still refuse a
candidate the rule raised, so a task that never appears may be refused there instead. To change
what it says, change its family's file in `templates/`. To add a kind of task, add its family to
`data/enums/task_family.yaml` and run `pnpm generate`. Every record that covers every `TaskFamily`
needs an entry for the new family. `pnpm typecheck` names the ones that are still missing. Write
the rule in its own file under `rules/` and put it in the rule list it belongs in. Give it a template in
`templates/<family>.ts`, listed in `templates.ts`. A template's headline and card body have to fit the card at their widest, and
`pnpm copy:check` is the gate step that proves it; `tools/copy-fit/README.md` is how a slot is
budgeted.

Check a change by running `pnpm simulate:season --space <garden> --recording <recorded season>`.
`data/fixtures/` is fixed input, not sample data. Its tests are the scenario tests in
`tools/simulate-season/src/`.
