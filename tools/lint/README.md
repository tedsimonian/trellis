# Linting the repository in more than one process

`pnpm run lint` used to be `eslint .`, and on 1 September 2026 that ran out of memory on the CI runner and took the trunk red with it.

This is the same lint, in chunks.
It changes no rule, no ignore and no file's own configuration.
The only thing it changes is how many of the repository's TypeScript programs one process holds at once.

## What went wrong

Run `33388117870` on `main` aborted in step 15 with `FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory`, 111 seconds in, exit code 134.
Its last garbage collections report 2024 MB used of a 2081 MB heap, which is the heap Node gives itself unasked on a GitHub-hosted runner for a private repository.

The cause is measured rather than guessed.
`eslint.config.mjs` turns on `strictTypeChecked` and `stylisticTypeChecked` with `projectService: true`, so typescript-eslint builds a TypeScript program for every `tsconfig.json` it meets, and this repository has one per workspace project and one at the root.
Every program is held for the whole run, and every package here exports `./src/index.ts` rather than a build output, so each consumer's program parses its dependencies' sources again.
The memory is therefore the sum of the whole repository, in one process, and no heap figure is a fix for a sum that grows.

Measured on 1 September 2026, on a four-core machine, over this commit:

| Run                                                | Peak resident | Wall |
| -------------------------------------------------- | ------------- | ---- |
| `eslint .` as it stood                             | 3.52 GiB      | 68 s |
| the same with `disableTypeChecked` over everything | 0.93 GiB      | 22 s |

So the type-aware rule set is 77 per cent of the peak and two thirds of the time.

## What this does instead

It walks the repository, divides it into units, packs the units into chunks of at most `SOURCES_PER_CHUNK` source files, and runs ESLint once per chunk, one chunk at a time.
A chunk exits before the next one starts, so its programs are freed rather than accumulated, and the peak is the largest chunk rather than the repository.

**A unit is a directory kept whole where it fits the budget, and replaced by all of its children where it does not.**
That is the whole of the coverage argument.
A directory is only ever swapped for its own complete listing, so the union of the units is the tree the walk started from, whatever the budget is and however the repository is laid out.
Nothing is written down, so a directory added tomorrow is linted on the day it lands rather than on the day somebody remembers this file.

`chunks.test.ts` holds that invariant twice: over made-up trees at eight different budgets, and over the real repository, where it asserts that the chunks cover every file the walk found, exactly once.

## What it costs

The heap a run needs was found by bisection, and it is the figure that matters, because the runner's Node caps itself at 2048 MB.

| Run                    | Node  | Heap it needs                         | Wall  |
| ---------------------- | ----- | ------------------------------------- | ----- |
| `eslint .` as it stood | 24.19 | more than 2048 MB, at most 2304       | 68 s  |
| `eslint .` as it stood | 22.23 | more than 2048 MB: killed by signal 6 | 105 s |
| in chunks              | 24.19 | more than 1152 MB, at most 1280       | 79 s  |
| in chunks              | 22.23 | at most 1280 MB                       | 109 s |

Node 22 is the version the workflow installs, and `eslint .` aborts under it at exactly the heap the runner gives, which is run `33388117870` reproduced off the runner.
The two chunks peak at 1.72 GiB and 1.71 GiB resident under that heap, and at 2.20 GiB and 2.07 GiB under one large enough not to press them.

The repository was about 12 per cent over the runner's ceiling, which is why this was a sudden failure rather than a slow one.
In chunks it needs 1280 MB where 2048 is given, so there is 1.6 times the headroom, and the run takes about as long as it did.

## Why the budget is the number it is

`SOURCES_PER_CHUNK` is a memory budget written as a count of files, because a file count is the one thing about a chunk that can be read off the filesystem without linting it.

It sits just above the largest single TypeScript project here, which is `apps/app` at 627 files.
That is deliberate: `apps/app` is 56 per cent of the repository and its program is the most expensive one, so it neither shares a chunk nor gets split.
Adding `apps/curator`'s 13 files to it was measured and cost 256 MB of headroom, which is a bad trade for 13 files.

**A project that grows past the budget is split across chunks rather than refused**, and that is what makes this hold as the repository grows.
The pieces still load that project's program, so the chunk pays for it again, and the peak stays flat instead of climbing: `apps/app/src/garden` alone, 114 files, already costs 1.16 GiB, which is most of what all 627 cost.
So the peak here is a function of the largest program plus a bounded number of files, and not of the repository.
A thirty-second package changes the number of chunks and not the peak.

## What was weighed and not chosen

**Raising the heap with `NODE_OPTIONS`.**
The runner is a GitHub-hosted `ubuntu-latest` for a private repository, which is two cores and about 7 GB of memory, and Node helps itself to 2048 MB of that.
So there is room, and a bump would have worked today.
It is a ceiling, though, and the measurement above says the repository is already 12 per cent past the last one: a bump buys the next few months and then reads as the same failure, at a number nobody remembers choosing.
Nothing here forbids setting it as well, and nothing here needs it.

**ESLint's cache.**
It changes a cold run not at all, and every CI run is cold.

**ESLint's own `--concurrency`.**
Measured at `--concurrency=2`: 51 s, and 4.88 GiB resident across the process and its workers.
It is faster and it bounds each worker's heap, and the total is what the runner has to find: 4.88 GiB of about 7 GB, growing with the repository the same way the single process did.

## Running it

```
pnpm run lint          # the whole repository, in chunks
pnpm run lint:fix      # the same, with --fix
```

It takes flags and not paths, because a path argument would be added to every chunk and linted once per chunk.
Run `eslint` directly to lint one path.
A flag that takes a value has to be written `--flag=value`.

Two flags are always passed, and both restore what `eslint .` did rather than changing it.
`--no-error-on-unmatched-pattern` covers a chunk holding a directory with nothing lintable in it, such as `data`, which ESLint reports as an error when the path is named and cannot notice when it does the globbing itself.
`--no-warn-ignored` covers a file it is handed and then ignores, such as `turbo.json`.
Neither can hide a rule, and every path a chunk names is read off the filesystem rather than written down, so neither can hide a typo.
