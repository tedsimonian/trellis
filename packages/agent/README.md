# @trellis/agent

The only part of this product that calls a language model. It holds the two jobs a
model may do, the registry that decides which model does each one, and the probe
suite that decides which models qualify at all. The engine does not call it today (`decisions/0052`).

## What it does

`createAgentLayer({ now })` reads `data/models/` and returns a `reviewer`, a
`clauseWriter` and the `registry` it loaded. The reviewer takes a batch of task
candidates and a `ReviewContext` and answers one verdict, approved or vetoed, for
each. The clause writer takes a `WeatherClauseRequest` and answers the sentence the
model picked off the list the caller offered. Both return an `AgentOutcome`: a
`Result`, and an `AgentRunRecord` of the model, the tokens and the cost.

A call site names a purpose and never a model. A purpose resolves through four files:

| File                                  | What it holds                                                                           |
| ------------------------------------- | --------------------------------------------------------------------------------------- |
| `data/models/purposes.yaml`           | Per purpose: the tier, the prompt ceiling, the judgement bar, the model ladder, and why |
| `data/models/<provider>/<model>.yaml` | A model this product may call, who owns the key, and a note                             |
| `data/models/catalogue.json`          | Price, context window and output ceiling, written by `pnpm models:pull`                 |
| `data/models/conformance.json`        | What the probes measured: the capabilities held, the tier earned, the judgement score   |

`route` in `packages/agent/src/router.ts` takes the first model on the ladder that
is registered, holds the tier, has room for the prompt and clears the judgement bar,
and records why it passed over each one it skipped. When none does, nothing is
called and the outcome is a degraded run the caller decides what to do with.
`promotesWhileDegraded` says which urgencies a caller may release on the validator alone.
The engine does not call this package (`decisions/0052`).

## Contributing

To change which model does a job, edit that purpose's ladder in
`data/models/purposes.yaml` and nothing else. To change what a model is told, edit
`packages/agent/src/prompt.ts`; the veto rules are `REVIEW_SYSTEM_PROMPT` there, and
the cases that measure whether a model follows them are
`packages/agent/src/judgement.ts`. Text a gardener typed reaches a prompt only
through `gardenerText` in `packages/agent/src/gardener-text.ts`, which strips the
fence markers first. Only `packages/agent/src/adapters/` may import a model SDK, and
`pnpm lint` refuses that import anywhere else. Check a change with `pnpm typecheck`
and `pnpm lint`.

## Probing a model

1. Write the entry at `data/models/<provider>/<name>.yaml`. It carries `id` as
   `provider/model` in lower case, `key_owner`, `min_cacheable_prefix_tokens`, which
   is null where the provider publishes no figure, and a `note`.
2. Run `pnpm models:pull`. That rewrites `data/models/catalogue.json` from the
   gateway listing. An entry naming a model the catalogue does not carry makes the
   registry refuse to load, and the error names the file.
3. Set `AI_GATEWAY_API_KEY`, in the environment or in the repository `.env`. It is
   the single credential every model call uses; there is no per-provider fallback.
4. Measure the one model first, with
   `pnpm exec tsx tools/model-registry/src/cli.ts probe --model <id>`. It prints the
   tier the model earned and every judgement round it lost, and writes nothing.
5. Only a model that earns the full tier is put to the judgement cases. A model
   below it carries no score, and a purpose that sets a judgement bar will not route
   to it.
6. Run the whole suite with `pnpm exec tsx tools/model-registry/src/cli.ts probe`.
   It probes every registered model in turn, one after another so the gateway's rate
   limit is not recorded as a capability a model lacks, and rewrites
   `data/models/conformance.json`. A committed record comes from a run of the whole
   suite, never from one model.
7. To put the model in front of a job, add its id to that purpose's `models` in
   `data/models/purposes.yaml`. Say in the same entry's `reasoning` what the run
   showed and why the order is what it is.

When you change the probes rather than the models, bump `SUITE_VERSION` in
`packages/agent/src/probe.ts` and `PROBE_SUITE_VERSION` in
`packages/agent/src/load.ts` together, then run step 6 again. The registry refuses a
`conformance.json` measured by a different suite version, so a stale file stops the
next load rather than routing on an old measurement.
