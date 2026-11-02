# @trellis/dead-exports

Names an exported symbol that nothing outside its own file mentions.

## What it does

`pnpm dead:check` reads every tracked `.ts` and `.tsx` file under `apps/*/src` and
`packages/*/src`, collects each `export` name, and looks for that word in any other tracked
text file. It fails on a name found nowhere else.

Fallow reads a module behind `export *` as published surface, so it never calls anything there
dead. This check covers that gap. Naming the symbol in the package README is how a package
says an export is surface waiting on a caller.

## Contributing

The check is a word match, so a symbol that shares its name with a word in a document passes.
Change what it reads in `src/cli.ts`.
