# @trellis/dead-exports

Names an exported symbol that nothing outside its own file mentions.

## What it does

`pnpm dead:check` reads every tracked `.ts` and `.tsx` file under `apps/*/src`,
`packages/*/src` and `tools/*/src`, collects each `export` name, and looks for that word in any
other tracked text file. It fails on a name found nowhere else. A barrel's re-export list, a
README mention and an entry in the complexity baseline do not count as use.

Fallow reads a module behind `export *` as published surface, so it never calls anything there
dead. This check covers that gap.

## Contributing

The check is a word match, so a symbol that shares its name with a word in a document passes.
Change what it reads in `src/cli.ts`.

`src/dormant-model-layer.ts` names the exports `decisions/0052` keeps until `packages/agent` is
deleted. The check fails on an entry that is no longer unused.
