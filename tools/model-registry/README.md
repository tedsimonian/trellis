# @trellis/model-registry-tool

Writes the two measured files under `data/models/`. One says what the gateway
offers and what it costs, the other says what each registered model can actually
do. `@trellis/agent` reads both when it routes a job to a model.

## What it does

Two subcommands, and both call the gateway. Both need `AI_GATEWAY_API_KEY`, in the
environment or in the repository `.env`.

| Command                                                            | What it writes                                                                                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm models:pull`                                                 | `data/models/catalogue.json`: every language model the gateway quotes a price for, with its price, context window and output ceiling |
| `pnpm exec tsx tools/model-registry/src/cli.ts probe`              | `data/models/conformance.json`: per registered model, the capabilities it held, the tier it earned and its judgement score           |
| `pnpm exec tsx tools/model-registry/src/cli.ts probe --model <id>` | Nothing. It prints that one model's tier and every judgement round it lost                                                           |

The root script bakes the word `pull` in, so it takes no subcommand of its own.
`probe` has no root script. It reads the ids out of `data/models/<provider>/*.yaml`
and calls each model in turn. `--model` takes the id as the next argument.

`tools/model-registry/src/index.ts` is the entry point for a caller that wants the
artefact without the writing. `pullCatalogue(now)` returns a `GeneratedArtefact` and
the model count.
`runProbes(ids, now, onProgress)` returns a `GeneratedArtefact` and a `ProbedModel`
for each id. Neither touches the disk.

## Contributing

This workspace only drives the measurement and writes the file. The listing shape
and the price arithmetic are `packages/agent/src/catalogue.ts`, and the probes
themselves are `packages/agent/src/probe.ts`. Change those there.

Neither file is a `pnpm generate:check` artefact. That step covers the codegen and
season-seed outputs and the climate cells only. The gate's `format` step checks how
these two are laid out, never whether they are current, so a hand edit stands until
someone runs the command again. Do not make one. Check a change with `pnpm typecheck`
and `pnpm lint`.

Registering a model, probing it and putting it in front of a job is one procedure,
and it is in `packages/agent/README.md`.
