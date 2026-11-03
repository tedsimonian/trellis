# @trellis/copy-fit

Proves at gate time that every task template fits the card a gardener reads, without
rendering a single real task.

## What it does

`pnpm copy:check` measures the `headline` and `card_body` of every template that
`packages/task-engine/src/templates.ts` joins at its widest, and fails the gate naming each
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

Where a slot is filled from curated data, such as `plant_name` or `fault_names`, nothing holds
`data/crops/` to its budget, and `medium_volume` has no ceiling the product sets. A value over its
budget makes one long card and never a failure, so this check governs the fixed text a developer
writes. The caps are `HEADLINE_MAX_CHARS` and `CARD_BODY_MAX_CHARS` in `@trellis/domain`; the
clause slot's budget is `WEATHER_CLAUSE_MAX_CHARS`, beside them.

## Contributing

Add a slot a template fills to `SLOT_BUDGETS` in `src/index.ts`. A cap enforced where copy is
rendered throws at the gardener, so the check stays on files at gate time (`decisions/0073`).
