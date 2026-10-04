# @trellis/copy-fit

Proves at gate time that every task template fits the card a gardener reads, without
rendering a single real task.

## What it does

`pnpm copy:check` measures the `headline` and `card_body` of every template in
`packages/task-engine/src/templates.ts` at its widest, and fails the gate naming each
template that does not fit and by how much.

The widest rendering is the template's fixed text plus a declared character budget for
each slot it fills. `SLOT_BUDGETS` in `src/index.ts` holds one number per slot: the most
characters that slot can put on the card once it is rendered, counted in the unit system
that renders longest. A slot written as `{count:job|jobs}` costs the longer of the two
words, because the figure itself is never printed.

| Failure                           | What it means                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------- |
| `... reads as N ... over`         | The template's own copy is too long. Shorten it, or lower a budget wider than reality |
| `... which no slot budget covers` | A template fills a slot nothing has budgeted. Add it to `SLOT_BUDGETS`                |

Each budget is a stated ceiling, not a measurement of today's data. `container_label` is `your `
plus `NAME_MAX_CHARS`, the same number the naming card hands its text field, so the width this
check measures and the width a gardener can type cannot drift apart. A date is `30 Sep`, and a
measurement is its widest rendering in either unit system, which is usually the imperial one.

Where a slot is filled from curated data, such as `plant_name` or `fault_names`, the budget is
what the product says a card gives that slot, and nothing holds `data/crops/` to it:
`pnpm crops:validate` bounds a stage observation, which is a whole card body, and no other
curated string. `medium_volume` is a container volume times a quantity and has no ceiling the
product sets at all. A value over its budget makes one long card and never a failure, which is
why the half this check governs is the fixed text a developer writes.

The caps themselves are `HEADLINE_MAX_CHARS` and `CARD_BODY_MAX_CHARS` in
`@trellis/domain`, beside `WEATHER_CLAUSE_MAX_CHARS`, which is the budget the model is
handed for a weather clause and therefore this check's budget for the clause slot. A
clause is a whole card body wide, so a card body that fills one cannot fit, and this
check is what says so.

## Why it is not a runtime cap

A cap enforced where copy is written or read throws at the gardener rather than at the
developer: one over-long card would abort a promotion pass or take down the day screen,
and copy that fits when stored can still overflow when a notification re-renders it under
the recipient's units. Slot values have no ceiling the product controls, and the fixed
text does. This check governs the half that is ours, on files on disk, before anything
ships.
