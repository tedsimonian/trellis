# 0076 — A task family gets its own rule file

This changes the "Why generate.ts is safe" section of `decisions/0004`. That section
held that a long rule file was fine because every limit measures a function. It is
still true that no limit measures a file. It is no longer the reason to leave one long.

## The question

`packages/task-engine/src/generate.ts` holds every rule in one file, and
`templates.ts` holds every card's wording in another. Do they stay whole, and how far
does a split go?

## What we chose

One file per task family, under `packages/task-engine/src/rules/` for the rules and
`packages/task-engine/src/templates/` for the wording.

- `generate.ts` keeps the rule lists and `generateCandidates`. `templates.ts` stays the
  entry point that `index.ts` exports from.
- `rules/builder.ts` holds the `Builder` and the helpers every rule shares: `push`,
  `hold`, `stageFor`, `stageWanting`, `containerLabel`.
- A rule file imports from `builder.ts` and from the root. It never imports from
  `generate.ts`, so the entry point can import every rule file without a loop.
- A helper two families use moves to the file that owns the idea, or to `builder.ts`,
  in the slice that first needs it.
- One slice per pull request, smallest family first, each merged before the next
  starts. A slice moves code and changes no behaviour. `pnpm simulate:season` output
  is byte-identical before and after.
- The task-engine root stays flat. `stage.ts`, `observe.ts`, `end.ts`, `context.ts`
  and `generate.ts` are named by applied migrations, so they cannot move, and a
  half-grouped root is worse than a flat one.
- Files are renamed as a slice touches them: `once.ts` to `one-time-jobs.ts`, `move.ts`
  into `templates.ts`, `insisted.ts` to `insisted-sow-window.ts`, `starting.ts` to
  `starting-routes.ts`.

## What it rules out

- Grouping all task-engine files into concern directories, as `decisions/0008` does
  for the phone app.
- A file per scope, such as container, planting and space rules. Each would still be
  over a thousand lines.

## What we refused

Leaving it. The file is the most changed in the repository, and every change to one
family conflicts with every other open change to another.
