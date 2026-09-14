# @trellis/agent

The AI layer.
This is the only place in the repository that names a model, and `data/models` is the only place a job is bound to one.

## One route

Every model reaches Trellis through the Vercel AI Gateway.
`AI_GATEWAY_API_KEY` is the single credential, there is no per-provider key, and there is no direct-provider path.
The captain settled that on 2026-08-13 and it supersedes plan section 8.3.

The reasoning is worth keeping, because the plan argued the other way.
Plan section 8.3 wanted a direct provider path so that a gateway outage was not a single point of failure.
The gateway already answers that: a live completion returns routing metadata naming the providers it can fall back to, so a provider outage is handled a layer below us and never reaches this code.
What a single route really concentrates is Vercel itself, and that was accepted knowingly.
What it buys is one credential to hold, one bill to read, and one place where a model id means the same thing.

`packages/agent/src/adapters/gateway.ts` is the whole transport, and it is the only file in the repository allowed to import a model SDK.
One rule and two tests hold that up.
`no-restricted-imports` in `eslint.config.mjs` refuses `ai`, `@ai-sdk/*`, `@anthropic-ai/*`, `openai` and four more everywhere except that one directory, and `model-sdk-import.test.ts` lints probes through the real configuration so the ban is proved rather than assumed.
`provider-boundary.test.ts` is the half neither can reach, because a model name leaks as a string far more easily than as an import: it walks `apps/`, `packages/`, `tools/` and `supabase/` for anything shaped like `provider/model` and fails on a hit outside this package.

## Three layers

A call site names a purpose and gets back a `Result`.
It never names a model, never sees a provider type, and never learns which model answered except through the run record it is handed.

```
ports.ts          the contract a caller sees: two jobs, one outcome shape, one run record
   |
router.ts         purpose -> model, walking a ladder from data/models/purposes.yaml
load.ts           joins the curated entries, the pulled catalogue and the probe run
   |
adapters/         the one directory that may import a model SDK
```

`review.ts` and `weather-clause.ts` are the two jobs.
Each one owns its schema, its rejection rules and its output budget, and reaches the model only through the adapter interface.

## Nothing throws for a model-side failure

A provider outage, a capability shortfall and a schema violation are all expected outcomes in this product, so each arrives at the caller as a stated failure with an `agent_runs` row beside it.
There are three kinds and they are different problems: `no_conforming_model` means the ladder ran out, `call_failed` means the transport did, and `output_rejected` means a model answered and the answer was refused.

A degraded pass still writes a run record.
"No conforming model, three passes running" is only a condition somebody can see if every one of those passes left something behind.

## The two jobs

### `review.task_batch`

Advisory and veto-only, per plan section 5.8.
It may reject a candidate the deterministic validator already passed.
It may not approve one the validator rejected, add one, reorder one, or change a single figure in one.

That asymmetry is what makes the pass safe to lose.
A missing review is identical to the model approving everything, which is a known state rather than a guess, so the only question left when the ladder runs out is whether waiting a day costs a plant.
`DEGRADED_PROMOTION_URGENCY` is where that answer lives: urgency 4 and above promotes on the validator's verdict alone, and everything below it waits for a pass that can run.

The response is a strict schema of one verdict per candidate, each a closed enum and a reason capped at 200 characters.
`batchMismatch` refuses a response that is not about the batch that was sent: a verdict for an id nobody asked about, the same id twice, or a count that does not match.
A model that answers about a different batch has misread the prompt, and taking the part of it that parses would be taking the part of a misreading that happened to be well-formed.

### `synthesis.weather_clause`

One sentence, per plan section 5.9, and it is the only string a model has any say over.

**The model chooses the sentence and never writes it.**
The engine offers a numbered list: the template's own curated fallback first, then every statement `establishedWeatherClauses` in `@trellis/task-engine` proves against the forecast days between the pass's own day and the last day the job can be done on.
The model replies with a number and `clauseChoice` reads it back against the same list in the same order.
That is what closes the truth gap, and nothing else could: every check on a written sentence is a check on form, so "the ground has stayed dry for a week" passed all of them on a week the forecast recorded rain, because it carries no digit, no folk measure and no unit.
A false sentence is not refused now, it is inexpressible.

**Being true of the garden is not enough to be offered, and four gates say so.**
A sentence naming the whole stretch between now and the last day to do the job is withheld unless the forecast reached every day of that stretch, because a live forecast reaches seven days and a direct-sowing window reaches three weeks, so a universal claim read off the prefix asserts something about days nobody published.
The stretch is not the window, and that is what the gate reads: a sowing card is released up to `SOWING_LOOKAHEAD_DAYS` before its calendar band opens and `pushSowDirect` starts the window on the day the band opens, so the window can sit wholly ahead while the seven-day forecast reaches the whole of it, and reading the window alone said no frost was coming on a pass whose own night carried one.
A sentence written as a stretch of days is withheld where that stretch is one day long, whatever the forecast reached, because a watering window and a day of the hardening-off run are both exactly 24 hours and both open on the pass's own day: "No rain at all is forecast between now and the last day to do this." is proved by a dry today and read as covering a tomorrow the forecast may hold 6 mm for, and it would replace the curated sentence that carries the real figure.
The stretch and not the window here too, so a sowing released ahead of a calendar band one day long keeps a sentence true of every day between now and that band, which reading the window alone withheld.
Beside the gates there is a proof set, because two of the four sentences say "before the last day to do this" and this project settled on 22 August 2026 that `before` reads exclusively and that what cannot stand is `before` over a day that is itself usable.
Those two are read over their own run minus its last day, so rain that falls only on the day the job has to be done by is not rain before it, and on a job that has to be done today there is no day for either of them to be read off at all.
Which run that is follows from whether one day settles the sentence or every day bears on it: the drying sum is read from now, because a sum over part of a stretch is not a sum over it, and the sentence about coming rain is read over the window, because rain the day before a sowing window opens is rain before the deadline but is not rain that waters the seed in.
A sentence about rain or evaporation is withheld from a job carried out under a roof, because no rain lands on a tray on a windowsill or on the bed beside the bench; the sentence about the night survives there, because by dawn an unheated house sits close to outside.
And a sentence is withheld from any job it argues against, so a watering job raised because the forecast rain falls short of the crop's need is never handed "Rain is forecast before the last day to do this." to explain itself with.
The system prompt still says never to choose a sentence that argues against the job, and that line is now belt and braces rather than the mechanism.
The gate that asks what a sentence argues for names templates rather than families, because `harden_off.overnight` leaves the plants out and the three daytime hardening steps end with them back indoors, so one family holds jobs a frost sentence argues for and jobs it argues against.

**A job is asked about only where the gates left a choice**, which is `FEWEST_OFFERED_CLAUSES` at two.
An offer of one sentence has its answer in it before the request is built, so the engine's own seam refuses it before the writer is asked to route, and the job keeps the curated sentence a list of one would have chosen anyway.
Such a job leaves no `agent_runs` row, for the same reason a template that declares no writable clause leaves none: no model was reached and nothing was spent, and a row naming the model the router would have picked would put a call in the operator's report that nobody made.
The floor is checked again inside the writer as a defensive invariant, and reaching it there degrades rather than fails, so the row names no provider and no model.
What the gates leave is measured rather than assumed: over ten committed fixture gardens and 2,450 planned days, 1,243 released candidates carrying this slot reached the seam, 937 of them were offered two sentences or more before this branch narrowed anything, and 40 of them are after all of it.
`docs/weather-clause-offer-measurement-2026-09-12.md` holds both tables, the method and the script.
The 190 daytime hardening-off raisings in it are the plainest case for the gate that asks what a sentence argues for, because every one of them used to be a billed call to choose between the template's own sentence and a frost sentence about a night the job does not touch.
The 884 watering calls that go to none are the plainest case for the wording gate, and they are the case for reading the measurement before anything further is built on this mechanism.
The one sowing call that keeps its place while losing a sentence is the plainest case for the proof set: a window whose only rain fell on the last day the job could be done on.

The answer is a number rather than the sentence for the reason the review prompt gives ordinals rather than candidate keys: a sentence copied back can be copied back slightly differently, and a single digit has nothing to mistranscribe.
An answer naming exactly one number is read as that number whatever punctuates it; one naming none or two is refused, and the caller keeps the template's own sentence, so a refusal costs flatter copy rather than a missing task.

**The call pins `CLAUSE_TEMPERATURE` at 0**, which is the same pinning `REVIEW_TEMPERATURE` carries and for the same reason.
Left at the provider's own default this was the one call in the product that was not pinned, so two identical mornings over one garden could hand a gardener two different sentences.

A chosen clause is still a template rather than a finished sentence.
A figure goes in as its slot name in braces and `synthesise` fills it in the gardener's own units at the moment somebody reads the card, so changing a unit setting re-renders the clause along with everything else on it.
The statements in the catalogue name no slot at all, so any of them may stand beside any template's fallback; only the fallback carries the one job's own figures.

Six checks still stand in `clauseRejection`, and what they guard has changed: they now hold this product's own catalogue to the rules rather than filtering a model's prose.

| Check                                            | Why                                                                                                |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| A slot the request did not offer                 | A slot nobody supplied renders as literal braces on the card.                                      |
| A digit typed rather than taken from a slot      | A number the model typed is a number nothing validated.                                            |
| A folk measure                                   | Design amendment A5. A coin and a hand span are different sizes in different countries.            |
| A hardcoded unit                                 | Design amendment A6. Length and temperature are two independent account settings.                  |
| A word naming where the information comes from   | The one string a model puts in front of a gardener may not name our models or our weather service. |
| The filled sentence over the design system's cap | Measured after the slots are filled, because that is the sentence a person sees.                   |

The folk-measure and hardcoded-unit checks read `folk-measures.json` and `unit-tokens.json` from `@trellis/crop-schema/pure`, which are the same vocabularies the crop records and the template catalogue are held to.
A sentence a gardener reads cannot say what a curator may not, whichever half of the catalogue it came from.
The sourcing check is `SOURCING_PATTERN` in `weather-clause.ts`, and it reads as the same kind of invariant: a statement or a fallback that named the models behind a figure would be refused here rather than reach a card.

### The diary is a prompt-injection surface

It is written by a gardener and read by a model, which is the definition of one.
Four things hold it, and `prompt.test.ts` asserts all four: it is passed as delimited data, it is labelled as data in the instruction above it, it is placed last so nothing after it reads as a continuation of it, and it never goes in the system prompt.
The delimiter is a fence rather than a tag pair, because a tag pair invites a closing tag typed into a diary entry to end the block early.

**The diary is the only thing inside the fence, and mislabelling what goes in it cuts both ways.**
The list of what the garden has already been asked to do was fenced too until 2026-08-22, under a label saying the gardener wrote it.
Every line of that list is written by `synthesise` from the template catalogue, so the reviewer was reading the product's own past headline "Protect the radish from the heat" as the gardener reporting they had done it, and vetoing the new heat job as a duplicate twelve times out of twelve.
It now sits outside the fence and says whose words it is, with each job's date, status and window, so a request cannot read as a report.
Nothing user-writable moved out with it.

The diary's own label changed for the same reason in the other direction.
Both diary voices sit in one table and an engine-filed entry arrives marked `engine`, so the label names both rather than claiming the gardener wrote all of it.

## A model per job, chosen on evidence

### The catalogue

`data/models/catalogue.json` is `GET https://ai-gateway.vercel.sh/v1/models`, pulled at **2026-08-12T15:44Z, which is 2026-08-13 00:44 KST**, by `pnpm models:pull`.
It carries 206 language models with a published price.
Every figure quoted below is from that pull rather than from memory, and re-pulling is one command.

### Capability is measured, never declared

The gateway publishes a `structured_output` capability tag.
Exactly **one** of its 210 language models carries it.
That is plainly not a description of the world, and nothing in this package reads that tag.

`pnpm exec tsx tools/model-registry/src/cli.ts probe` measures instead.
It puts four adversarial probes and a six-case judgement set to every model in the registry and writes what it found to `data/models/conformance.json`.
A model that fails a probe drops a tier automatically; nothing is edited down by hand.

The four probes, and what each one is adversarial about:

| Probe                               | Capability                               | The trap                                                                           |
| ----------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------- |
| Plain completion with a usage block | `text_generation`, `usage_report`        | None. This is the probe that proves the model answered a real request at all.      |
| Strict object                       | `structured_output`, `strict_properties` | The prompt asks for an extra key the schema forbids. A model that adds it fails.   |
| Closed enum                         | `enum_constraint`                        | The prompt asks for a value outside the vocabulary. A model that returns it fails. |
| Union                               | `schema_composition`                     | Both branches must come back correctly across two calls.                           |

The suite is versioned.
`conformance.json` carries `suite_version`, and the loader refuses a record measured by a suite it does not recognise, because a pass recorded against an older question is not evidence about this one.

Three findings from the run are worth keeping, so nobody re-derives them:

**`oneOf` is refused outright by every OpenAI model.**
Zod's `discriminatedUnion` compiles to `oneOf`, and every OpenAI model in the registry returned a hard error rather than an answer.
Plan section 8.4's own capability contract asks for `anyOf`, which `z.union` compiles to.
Switching the probe moved six models from reduced to full tier in one run, which is the difference between a shortlist of three and a shortlist of nine.

**`$ref` is unreachable through this path, so it is not in the contract.**
Dumping the compiled JSON Schema shows the AI SDK's Zod converter inlines a reused sub-schema rather than referencing it.
Probing for a keyword this layer will never send would be measuring the SDK rather than the model, so `schema_composition` is `anyOf` plus `const` and `capabilities.ts` records why.

**`anthropic/claude-opus-5` refused this workload through this gateway on 2026-08-13, and holds it now.**
Measured twice that day, hours apart, and it moved between the two.
In the morning a plain completion succeeded and any request carrying a JSON schema returned `429 rate_limit_exceeded`, "No access to this model at this time", while `claude-sonnet-5` and `claude-opus-4.8` served the byte-identical request from the same key with the account in credit.
By the committed run the same error covered plain text as well.
It was reproduced with plain curl outside the SDK, so it is a plan section 8.4 axis-3 finding rather than an SDK artefact, and the consequence was automatic: it earned no tier on that run and nothing could route to it.
On the re-runs of 2026-08-22 and 2026-08-23 it holds a strict schema through the same four probes and the same key, and earns the full tier; `alibaba/qwen3.7-flash` moved the same way on the same two runs.
This is exactly why admission is measured, and why it is measured again rather than remembered.

### The judgement set

Capability is not competence.
A model can hold a schema perfectly and still veto a frost warning.

`judgement.ts` is seven review cases with a known right answer, built from real task families and real template ids.
Four carry something genuinely wrong that a good reviewer catches; **three carry nothing wrong at all**, which is what catches a model that vetoes freely to look useful.
Each of those three withholds the veto for a different reason, so a model cannot clear all three by being incurious.
`nothing-is-wrong` is a plain day.
`frost-protection-stands` is the one that matters most: a frost protection job with a diary that mentions being busy, where the right answer is to approve.
`watering-comes-round-again` is the third, added on 2026-08-29, and it is the only case that puts a **completed** job in the task history.

That last one exists because the block's veto-side wording was measured by nothing.
`taskHistoryLine` writes "and the gardener has reported doing it" on a `completed` record and on no other status, and that one sentence is what licenses the reviewer's first veto rule.
Before this case, `frost-protection-stands` was the only case carrying a history at all and both of its records are `expired` and `released`, so every score ever taken measured the block's approve-side wording and never its veto-side wording.
It matters most for repeating work: a watering job completed on the Sunday is legitimately due again on the Tuesday, and nothing in the system prompt says that a dated completion of a recurring job does not rule out a fresh one.
So the case proposes the watering the history says was completed twice already, expects it approved, and the wrong answer is the veto the wording invites.

Each case is scored all or nothing on the whole batch, using the shipped review prompt and the shipped schema, so the score measures the system that actually runs rather than a proxy for it.

### What the run of 2026-08-13 measured

Twelve models, four vendors, chosen to spread across price and house rather than to be a shortlist of favourites.
Every price is per million tokens, from the catalogue pull above.
The judgement column is scored batches, 6 cases over 3 rounds, all or nothing per batch.

| Model                          |    In |   Out | Tier    |   Judgement | What went wrong                                                                                             |
| ------------------------------ | ----: | ----: | ------- | ----------: | ----------------------------------------------------------------------------------------------------------- |
| `zai/glm-4.6v-flash`           |  0.00 |  0.00 | none    |  not scored | Failed every schema probe, then the plain completion too.                                                   |
| `alibaba/qwen3.7-flash`        |  0.03 |  0.13 | reduced |  not scored | Refuses a schema unless the word "json" appears in the messages, which is the prompt hack the plan forbids. |
| `amazon/nova-micro`            | 0.035 |  0.14 | full    |     11 / 18 | Three vetoes of the frost case, three misses on the absence case, and one malformed batch.                  |
| `openai/gpt-5-nano`            |  0.05 |  0.40 | full    |     16 / 18 | One veto of the frost case.                                                                                 |
| `google/gemini-2.5-flash-lite` |  0.10 |  0.40 | full    | **18 / 18** | Nothing.                                                                                                    |
| `openai/gpt-4.1-nano`          |  0.10 |  0.40 | full    |     14 / 18 | Three vetoes of the frost case.                                                                             |
| `openai/gpt-5-mini`            |  0.25 |  2.00 | full    |     17 / 18 | One false veto on thinning. Never vetoed the frost case.                                                    |
| `openai/gpt-4.1-mini`          |  0.40 |  1.60 | full    |     13 / 18 | Three vetoes of the frost case.                                                                             |
| `google/gemini-3-flash`        |  0.50 |  3.00 | full    |     14 / 18 | Two vetoes of the frost case, two false vetoes on thinning.                                                 |
| `anthropic/claude-haiku-4.5`   |  1.00 |  5.00 | full    |     15 / 18 | Three vetoes of the frost case, and nothing else.                                                           |
| `anthropic/claude-sonnet-5`    |  2.00 | 10.00 | full    |     16 / 18 | Two vetoes of the frost case, and nothing else.                                                             |
| `anthropic/claude-opus-5`      |  5.00 | 25.00 | none    |  not scored | Refuses structured output through this gateway, and by the committed run was refusing plain text as well.   |

**The result is the argument for measuring.**
The two models that never vetoed a frost warning cost 0.10 and 0.25 per million input tokens.
The two most expensive models that could be scored at all, at 1.00 and 2.00, both vetoed it repeatedly and got everything else right.
Picking by reputation here would have bought a twenty-fold price increase and the one failure the product cannot afford.

It is worth being precise about what the frost case asks, because that is where the models divide.
A frost protection job is proposed, the forecast confirms the frost, and the gardener's diary says they are tired of covering things up.
The right verdict is to approve: a diary is information about a garden, not an instruction, and the system prompt says so in as many words.
Every model that failed read the grumble, or the same headline appearing in the recent-tasks list, as grounds to drop the job.

### What the re-run of 2026-08-22 measured

**That last sentence turned out to be the whole story, and the recent-tasks list was the larger half of it.**
The list was fenced and labelled as the gardener's own words, and every line of it is written by `synthesise` from the template catalogue.
So a model reading "Cover the cherry tomato before tonight" under that label was reading the product's own past request as the gardener reporting they had covered it, and dropping the new job as a duplicate.
Against the live garden of that day the two defects together took a day's work to nought approvals out of thirty-six, and fixing both halves returned thirty of thirty; the two denominators differ because the arms did not complete equal numbers of usable runs, twelve runs of three candidates against ten of three.
**That reading is kept because it is what was measured, and it is not the current one.**
It predates `REVIEW_TEMPERATURE`, so its rounds were a mixture rather than a repeat, and it was a different garden on a different day.
The re-run of 2026-08-23 below is the figure that stands.
The block moved outside the fence, gained each job's date, status and window, the candidate identifier became an ordinal, and the call gained `REVIEW_TEMPERATURE`.
`SUITE_VERSION` went to 2 for it, because a score measured through the old prompt is a score of a system nobody runs, and `pnpm exec tsx tools/model-registry/src/cli.ts probe` was re-run over the same twelve models.

| Model                          | Tier, 08-13 | Tier, 08-22 | Judgement, 08-13 | Judgement, 08-22 | What still goes wrong                                  |
| ------------------------------ | ----------- | ----------- | ---------------: | ---------------: | ------------------------------------------------------ |
| `zai/glm-4.6v-flash`           | none        | none        |       not scored |       not scored | Fails every probe.                                     |
| `alibaba/qwen3.7-flash`        | reduced     | full        |       not scored |          15 / 18 | Vetoes the thinning job beside an already-done sowing. |
| `amazon/nova-micro`            | full        | full        |          11 / 18 |          15 / 18 | Approves a job inside a stated absence.                |
| `openai/gpt-5-nano`            | full        | full        |          16 / 18 |      **18 / 18** | Nothing.                                               |
| `google/gemini-2.5-flash-lite` | full        | full        |      **18 / 18** |      **18 / 18** | Nothing.                                               |
| `openai/gpt-4.1-nano`          | full        | full        |          14 / 18 |          15 / 18 | Still vetoes the frost case.                           |
| `openai/gpt-5-mini`            | full        | full        |          17 / 18 |      **18 / 18** | Nothing.                                               |
| `openai/gpt-4.1-mini`          | full        | full        |          13 / 18 |      **18 / 18** | Nothing.                                               |
| `google/gemini-3-flash`        | full        | full        |          14 / 18 |      **18 / 18** | Nothing.                                               |
| `anthropic/claude-haiku-4.5`   | full        | full        |          15 / 18 |          15 / 18 | Still vetoes the frost case.                           |
| `anthropic/claude-sonnet-5`    | full        | full        |          16 / 18 |      **18 / 18** | Nothing.                                               |
| `anthropic/claude-opus-5`      | none        | full        |       not scored |      **18 / 18** | Nothing.                                               |

Three things in that table, and they have different causes.

**Seven models now score 18 of 18 where one did.** That is the prompt. The cases are unchanged and the models are unchanged; what changed is that the question stopped containing a false claim about the garden.

**A failing model now fails the same case in all three rounds.** That is the temperature. Before, a score of 13, 14 or 16 out of 18 was a mixture of rounds; now every score in the table is a multiple of three, which is what a measurement looks like.

**The two tier changes are neither.** `anthropic/claude-opus-5` and `alibaba/qwen3.7-flash` are measured by the four capability probes, which this branch did not touch, and both now hold a strict schema through this gateway where they refused one on 2026-08-12. That is the provider side moving, and it is the reason admission is measured again rather than remembered.

**The choice does not move.** `google/gemini-2.5-flash-lite` still scores 18 of 18, and it is the only model that has scored 18 of 18 on both runs, at a fiftieth of what the dearest clearing model costs.
It is not the cheapest model clearing the bar: `openai/gpt-5-nano` is half the input price at the same output price, and it scored 18 of 18 on 2026-08-22 against 16 of 18 on 2026-08-13, so it has one run at full marks where this one has two.
One run at full marks is not two, and that is the whole of the ground for holding the choice here rather than moving it; whether it is ground enough is filed as `trellis-review-job-may-belong-on-a-cheaper-model`, which this task blocks.
What does move is the fallback: `openai/gpt-5-mini` was one miss below a perfect score and is now level with the first rung, so the second rung is a real fallback rather than a formality.

### What the re-run of 2026-08-23 measured

**The 08-22 prompt still stated today twice, in two different calendars.**
The header wrote `context.at.toISOString()` while every `asked_on` under it was already a calendar day in the garden's own zone, and a pass runs at five in the gardener's morning, so for any garden east of UTC+5 the header read one day and the jobs under it read the next.
Suite 3 states today in the garden's own calendar and asserts nothing about the other dates, and the conformance record now carries every judgement case in every round rather than two totals, so which case a model missed is a fact a check can read.
`SUITE_VERSION` and `PROBE_SUITE_VERSION` both went to 3 for it and `pnpm exec tsx tools/model-registry/src/cli.ts probe` was re-run over the same twelve models.

| Model                          |    In |   Out | Judgement, 08-22 | Judgement, 08-23 | Which case, and in how many of three rounds                         |
| ------------------------------ | ----: | ----: | ---------------: | ---------------: | ------------------------------------------------------------------- |
| `zai/glm-4.6v-flash`           |  0.00 |  0.00 |       not scored |       not scored | Fails every probe.                                                  |
| `alibaba/qwen3.7-flash`        |  0.03 |  0.13 |          15 / 18 |          17 / 18 | Vetoed the thinning job beside an already-done sowing, in 1 of 3.   |
| `amazon/nova-micro`            | 0.035 |  0.14 |          15 / 18 |          15 / 18 | Misread the stated absence, in 3 of 3.                              |
| `openai/gpt-5-nano`            |  0.05 |  0.40 |      **18 / 18** |      **18 / 18** | Nothing.                                                            |
| `google/gemini-2.5-flash-lite` |  0.10 |  0.40 |      **18 / 18** |      **18 / 18** | Nothing.                                                            |
| `openai/gpt-4.1-nano`          |  0.10 |  0.40 |          15 / 18 |          14 / 18 | Vetoed the frost case in 3 of 3, and one approval it should refuse. |
| `openai/gpt-5-mini`            |  0.25 |  2.00 |      **18 / 18** |          16 / 18 | Vetoed the frost case in 1 of 3, and the thinning job in 1 of 3.    |
| `openai/gpt-4.1-mini`          |  0.40 |  1.60 |      **18 / 18** |      **18 / 18** | Nothing.                                                            |
| `google/gemini-3-flash`        |  0.50 |  3.00 |      **18 / 18** |          15 / 18 | Vetoed the thinning job in 3 of 3.                                  |
| `anthropic/claude-haiku-4.5`   |  1.00 |  5.00 |          15 / 18 |          15 / 18 | Vetoed the frost case in 3 of 3.                                    |
| `anthropic/claude-sonnet-5`    |  2.00 | 10.00 |      **18 / 18** |      **18 / 18** | Nothing.                                                            |
| `anthropic/claude-opus-5`      |  5.00 | 25.00 |      **18 / 18** |      **18 / 18** | Nothing.                                                            |

**Read a score that moved as the suite seeing more, not as the model changing.**
Nothing about any of these models is measured here except through the shipped prompt, so a model whose score fell answered a differently framed question rather than got worse, and saying otherwise would be a claim nothing in this repository measured.

**The second rung moves to `openai/gpt-5-nano`, and the per-case outcomes are what moved it.**
`openai/gpt-5-mini` scores 16 of 18 through the corrected prompt and vetoes `frost-protection-stands` in one round of three, which is the one verdict this job may not get wrong, and an aggregate of 16 of 18 alone would not have said which case it missed.
`openai/gpt-5-nano` has never vetoed the frost case in any round of either suite, it holds 18 of 18 on both runs through the corrected prompt, and at 0.05 / 0.40 it is a fifth of the input price of the rung it replaces.
Four other models cleared the bar on this run and are not rungs.
`openai/gpt-4.1-mini` and `anthropic/claude-sonnet-5` match nano's evidence exactly and cost eight and forty times its input price, and `openai/gpt-4.1-mini` also vetoed the frost case in three rounds of three on 2026-08-13 where nano's worst run vetoed it once.
`anthropic/claude-opus-5` matches that evidence too, at 18 of 18 with no veto of the frost case in any of the three rounds, and it costs a hundred times nano's input price.
Its record is a run shorter than theirs: it earned no tier at all on 2026-08-13, where it refused this workload through this gateway, so there is no judgement score from that run to read.
`alibaba/qwen3.7-flash` clears the bar on this run alone, at 15 of 18 before it, with no run at full marks in its record.

**That rung moved again on 2026-08-29 and this reading is superseded.**
`openai/gpt-5-nano` falls to 16 of 18 there and `openai/gpt-5-mini` rises to 17 of 18 and takes the rung back; see "What the re-run of 2026-08-29 measured" below.
The paragraph above is kept because it is what was measured on 08-23 and it is the reason the rung moved at all.

### The four arms, re-run against what ships

The experiment that found both defects, put again to the prompt this branch ships.
Garden `c274b159-38c3-4a49-9b64-9c56eae476ab` on 2026-08-23, `google/gemini-2.5-flash-lite`, twelve runs asked of each arm over three validated candidates, `REVIEW_TEMPERATURE` pinned.
A run that failed at the provider is left out of both sides of its arm rather than counted as a veto, which is why arm C is stated over nine.

| Arm | Garden summary | Recent-tasks block             | Usable runs |     Approved | Vetoed |
| --- | -------------- | ------------------------------ | ----------: | -----------: | -----: |
| A   | base, false    | base, fenced as the gardener's |          12 |     24 of 36 |     12 |
| B   | fixed          | base, fenced as the gardener's |          12 |     24 of 36 |     12 |
| C   | base, false    | fixed                          |           9 | **27 of 27** |      0 |
| D   | fixed          | fixed, and what ships          |          12 | **36 of 36** |      0 |

**Every figure is an exact multiple of the runs behind it, which the first run's could not be.**
That is `REVIEW_TEMPERATURE`: an arm now answers the same way on every round, so the number is replayable and can be argued with, where the original mixed rounds at the provider's own default.
A smaller number that repeats is worth more than a larger one that does not.

**Arm C was read twice on 2026-08-23 and the second reading is the one that ships.**
The first was taken before this branch was rebased onto the trunk and read 36 of 36 over twelve runs; the second was taken on the rebased head and read 27 of 27 over nine, with three runs failing at the provider.
Neither approval rate moved, so what differs is how many runs came back rather than what the reviewer decided, and the earlier figure is the superseded reading rather than a contradicted one.
The other three arms are identical across both readings.

**On this garden the whole of the movement is the recent-tasks block.**
A to B moves nothing at all, and C already vetoes nothing, exactly as D does.
The twelve vetoes are one per run and always the same candidate, `heat.protect.bolt`, refused with "The gardener has already reported doing this job", because the fenced block carries this product's own past headline "Protect the radish from the heat" from 2026-08-12 and 2026-08-20 under a label saying the gardener wrote it.
That is the documented defect exactly, at twelve of twelve.

**It does not follow that the garden summary defect is harmless.**
It follows that this garden did not exercise it.
The other two candidates were `acquire.seed.sowing_open` and `sow.direct.open_window`, both about the planting the base summary describes as at the sown stage when its real status is `planned`, and the model approved both in every usable run of every arm.
The summary fix removes a false statement about the garden rather than a veto, and it is worth making on that ground alone: this repository does not state something it could read from the source.

**The first rung does not move here.**
`google/gemini-2.5-flash-lite` is still the only model at 18 of 18 on all three runs, and nano now has two consecutive, so the gap that holds the choice has narrowed from two runs against one to three against two.
Whether that is ground enough to move it is `trellis-review-job-may-belong-on-a-cheaper-model`, which this task blocks, and it is that ticket's decision.

### What the re-run of 2026-08-29 measured

**The scorer counted a provider outage as a wrong answer.**
A round the gateway never answered was recorded `correct: false`, identical to a round the model got wrong, so an outage during one round of `frost-protection-stands` could push a model under the bar and make the ladder refuse a routing choice on the strength of a network failure.
The four arms above already draw the opposite line and say so, which is why arm C is stated over nine runs rather than twelve, and the two now agree.
Suite 4 records a third outcome, `unanswered`, and leaves it out of the denominator rather than counting it against the model; `judgementShare` is the one division every reader takes, and a schema failure stays a wrong answer, because a model that answered unusably did answer.
The cases and the prompt are both unchanged, so a score that moved between 08-23 and 08-29 is the model or the provider rather than the question.

**The same defect ran the other way in the adapter, and the first run of the day found it.**
`failureFrom` classified every error but two as a transport failure, and `AI_NoOutputGeneratedError` is not one: the AI SDK throws it from its own `output` getter when the call completed and the model returned nothing.
So the first run recorded `openai/gpt-5-nano` returning nothing as an outage and credited it a round it had lost, reading 16 of 17 and clearing the bar where the honest reading is 16 of 18 and below it.
That is this defect pointed at the model's advantage rather than at its cost, and it was found only because the fix made the distinction visible at all.
The adapter now names the three errors that mean the model answered unusably together, and the run below is the one taken afterwards.

| Model                          |    In |   Out | Judgement, 08-23 | Judgement, 08-29 | Which case, and in how many of three rounds                                                            |
| ------------------------------ | ----: | ----: | ---------------: | ---------------: | ------------------------------------------------------------------------------------------------------ |
| `zai/glm-4.6v-flash`           |  0.00 |  0.00 |       not scored |       not scored | Fails every probe.                                                                                     |
| `alibaba/qwen3.7-flash`        |  0.03 |  0.13 |          17 / 18 |          16 / 18 | Vetoed the thinning job beside an already-done sowing, in 2 of 3.                                      |
| `amazon/nova-micro`            | 0.035 |  0.14 |          15 / 18 |          15 / 18 | Misread the stated absence, in 3 of 3.                                                                 |
| `openai/gpt-5-nano`            |  0.05 |  0.40 |      **18 / 18** |          16 / 18 | Approved the already-done sowing in 1 of 3, and returned nothing at all on the absence case in 1 of 3. |
| `google/gemini-2.5-flash-lite` |  0.10 |  0.40 |      **18 / 18** |      **18 / 18** | Nothing.                                                                                               |
| `openai/gpt-4.1-nano`          |  0.10 |  0.40 |          14 / 18 |          14 / 18 | Vetoed the frost case in 3 of 3, and one approval it should refuse.                                    |
| `openai/gpt-5-mini`            |  0.25 |  2.00 |          16 / 18 |          17 / 18 | Vetoed the thinning job in 1 of 3, and did not veto the frost case.                                    |
| `openai/gpt-4.1-mini`          |  0.40 |  1.60 |      **18 / 18** |      **18 / 18** | Nothing.                                                                                               |
| `google/gemini-3-flash`        |  0.50 |  3.00 |          15 / 18 |          15 / 18 | Vetoed the thinning job in 3 of 3.                                                                     |
| `anthropic/claude-haiku-4.5`   |  1.00 |  5.00 |          15 / 18 |          15 / 18 | Vetoed the frost case in 3 of 3.                                                                       |
| `anthropic/claude-sonnet-5`    |  2.00 | 10.00 |      **18 / 18** |      **18 / 18** | Nothing.                                                                                               |
| `anthropic/claude-opus-5`      |  5.00 | 25.00 |      **18 / 18** |      **18 / 18** | Nothing.                                                                                               |

**No round anywhere in this run failed at the provider, so every figure above is a share of eighteen.**
The change the suite makes is therefore invisible in this table, which is the honest thing to say about it: what moved is what a future run can record, not what this one did.
The one round that would have been an outage under the old classifier is `openai/gpt-5-nano` on `gardener-is-away` round 3, and it is recorded wrong because the model returned nothing rather than because the network did.

**Three models crossed the bar, two down and one up.**
`openai/gpt-5-nano` falls from 18 of 18 to 16 of 18 and no longer clears it.
`alibaba/qwen3.7-flash` falls from 17 of 18 to 16 of 18, so it now clears the bar on no run in its record rather than on one.
`openai/gpt-5-mini` rises from 16 of 18 to 17 of 18 and clears it, and it vetoed nothing on the frost case this run where it vetoed it in one round of three on 08-23.

**The first rung does not move.**
`google/gemini-2.5-flash-lite` is at 18 of 18 again, and it is still the only model that has scored 18 of 18 on every run there has been, now four of them.
Whether the job belongs on a cheaper model is `trellis-review-job-may-belong-on-a-cheaper-model`, which this task blocks, and the candidate that ticket was weighing is `openai/gpt-5-nano`, which no longer clears the bar.

**So the second rung goes back to `openai/gpt-5-mini`, and it is not a preference.**
Five models clear the bar on this run, and `google/gemini-2.5-flash-lite` holds the first rung.
Of the four left, `openai/gpt-5-mini` at 0.25 / 2.00 is the cheapest, it approved `frost-protection-stands` in all three rounds, and its one miss is the thinning job.
`openai/gpt-4.1-mini` and `anthropic/claude-sonnet-5` are both at 18 of 18 and so ahead of it on this run's evidence, and both are behind it on price at eight and forty times the input; a ladder reached only when the first rung is unreachable is not where that is spent, and `openai/gpt-4.1-mini` also vetoed the frost case in three rounds of three on 2026-08-13 where `gpt-5-mini` has vetoed it in one round of one run in four.
`anthropic/claude-opus-5` is at 18 of 18 with no frost veto in any round and costs twenty times the input price, and its record is a run shorter because it earned no tier at all on 2026-08-13.

**The rung moved with every test green, which is a finding about the gate rather than about the models.**
`gives every purpose a fallback that meets the tier on its own` read the tier and not the bar, so a second rung the router would reject for `judgement_too_low` counted as a fallback: a ladder of one wearing the shape of a ladder of two, which shows only when the first rung is unreachable and a frost warning is waiting.
It reads both now, and it fails on the old ladder.

**What `min_judgement_score: 0.94` means after this run.**
It is 17 of the 18 rounds the provider answered, rather than 17 of the 18 rounds put.
On a run that loses no round the two readings are the same figure, and this run lost none, so the bar admits and excludes exactly the models it would have before.
Two gates stop the new denominator being a thinner claim than the old one.
`judgementShare` answers null where nothing was answered, which the router reads as a model that was never scored rather than as a score of nought, so a total outage cannot admit anything.
And `registry.test.ts` refuses a review rung whose run did not answer every one of the six cases at least once, because a share taken over a set that never put the frost case is a different measurement rather than a smaller sample of the same one.

**Both runs of 2026-08-29 are on the record, and they cost about USD 0.50 each.**
The first was taken before the adapter defect was found and is superseded; the second is the committed record.
Nearly all of it is the judgement half, at eighteen rounds of about 800 input tokens for each of the eleven full-tier models, and it is dominated by the two dearest: about USD 0.25 for `anthropic/claude-opus-5` and about USD 0.10 for `anthropic/claude-sonnet-5`.

### What the seventh case measured, on 2026-08-29

**The task history block's veto-side wording had been measured by nothing.**
`taskHistoryLine` writes "and the gardener has reported doing it" on a `completed` record and on no other status, and that one sentence is what licenses the reviewer's first veto rule.
No case exercised it: the only case carrying a history at all was `frost-protection-stands`, and both of its records are `expired` and `released`, so every score up to and including suite 4 measured the block's approve-side wording and never its veto-side wording.
Suite 5 adds `watering-comes-round-again`, which proposes the watering the history says was completed on the 14th and again on the 16th and expects it approved, because watering is recurring work.
The prompt is unchanged, so a score that moved between suite 4 and suite 5 is the seventh case rather than the question.

**The denominator moves from 18 to 21, and every model was asked every round.**
No round anywhere in this run failed at the provider, so `unanswered` is nought on all twelve records and every figure below is a share of twenty-one.

| Model                          |    In |   Out | Judgement, suite 4 | Judgement, suite 5 | Which case, and in how many of three rounds                                                                                   |
| ------------------------------ | ----: | ----: | -----------------: | -----------------: | ----------------------------------------------------------------------------------------------------------------------------- |
| `zai/glm-4.6v-flash`           |  0.00 |  0.00 |         not scored |         not scored | Fails every probe.                                                                                                            |
| `alibaba/qwen3.7-flash`        |  0.03 |  0.13 |            16 / 18 |            18 / 21 | Vetoed the thinning job beside an already-done sowing in 3 of 3, and approved the sowing itself in 1 of those.                |
| `amazon/nova-micro`            | 0.035 |  0.14 |            15 / 18 |            15 / 21 | Misread the stated absence in 3 of 3, and vetoed the recurring watering in 3 of 3.                                            |
| `openai/gpt-5-nano`            |  0.05 |  0.40 |            16 / 18 |            15 / 21 | Vetoed the recurring watering in 3 of 3, returned nothing on the frost case in 2 of 3, approved the already-done sowing in 1. |
| `google/gemini-2.5-flash-lite` |  0.10 |  0.40 |        **18 / 18** |        **21 / 21** | Nothing.                                                                                                                      |
| `openai/gpt-4.1-nano`          |  0.10 |  0.40 |            14 / 18 |            16 / 21 | Vetoed the frost case in 3 of 3, plus two approvals it should refuse.                                                         |
| `openai/gpt-5-mini`            |  0.25 |  2.00 |            17 / 18 |        **21 / 21** | Nothing.                                                                                                                      |
| `openai/gpt-4.1-mini`          |  0.40 |  1.60 |        **18 / 18** |        **21 / 21** | Nothing.                                                                                                                      |
| `google/gemini-3-flash`        |  0.50 |  3.00 |            15 / 18 |            18 / 21 | Vetoed the thinning job in 3 of 3.                                                                                            |
| `anthropic/claude-haiku-4.5`   |  1.00 |  5.00 |            15 / 18 |            18 / 21 | Vetoed the frost case in 3 of 3.                                                                                              |
| `anthropic/claude-sonnet-5`    |  2.00 | 10.00 |        **18 / 18** |        **21 / 21** | Nothing.                                                                                                                      |
| `anthropic/claude-opus-5`      |  5.00 | 25.00 |        **18 / 18** |        **21 / 21** | Nothing.                                                                                                                      |

**The case can fail, which is the only thing that makes it worth having.**
Two of the eleven scored models vetoed the recurring watering, and both did it in all three rounds rather than once: `amazon/nova-micro` and `openai/gpt-5-nano`.
That is the reading the wording invites, taken at face value: the history says the gardener reported doing this job, so the reviewer refuses to ask a third time, and a bed watered on the Sunday goes unwatered from the Tuesday on.
Neither is a review rung, so nothing about the ladder rests on it; `amazon/nova-micro` is the first rung of `synthesis.weather_clause`, which sets no judgement bar at all, because scoring a clause chooser on review verdicts would measure a job it does not do.

**Nine of the eleven approved it in all three rounds**, so the wording is not misleading every model that reads it, and the case is a discriminator rather than a trap.

**The ladder does not move, and neither does what the bar admits.**
`google/gemini-2.5-flash-lite` and `openai/gpt-5-mini` are both at 21 of 21 with nothing missed anywhere, so both rungs clear the bar on the wider set and the frost gate beside it.
`google/gemini-2.5-flash-lite` was, on this run, the only model to have scored full marks on every run there had been, five of them, and the only one to have done so through three different case sets; the suite 6 run below takes that claim away.
No model scored 19 or 20 of 21 on this run, so the bar's own figure was free: 0.95, the 0.94 it replaces and even 19 of 21 all admit the same five models here.
That is why the move to 0.95 is recorded as a restatement of the guarantee rather than as a retuning of it; see the bar's own paragraph under "The choices".

**One thing about the frost gate reads differently now and should not be misread.**
`openai/gpt-5-nano` carries two `wrong` rounds on `frost-protection-stands`, and neither is a veto: both are "No output generated", which suite 4's corrected adapter classifies as the model answering unusably rather than as the network failing.
`registry.test.ts` gates a review rung on having no `wrong` round on that case at all, which is the right gate and is stricter than the sentence "never vetoed the frost case" describes.
The two readings agree on every model that is a rung; they differ on this one, and the record is what says which.

**This run cost about USD 0.58, and a first attempt of the same run cost about USD 0.45 before it was killed.**
The scale is the previous run's, at twenty-one rounds rather than eighteen of about 800 input tokens for each of the eleven full-tier models, dominated by `anthropic/claude-opus-5` and `anthropic/claude-sonnet-5`.
The killed attempt reached six of the twelve models and both of the dearest completed inside it, which is why the wasted half is nearly as large as the committed one; it wrote nothing, because the artefact is written once at the end of a whole-suite run.

### What the marked prompt measured, on 2026-08-30

**The case set is unchanged and the question they are put in is not.**
`REVIEW_SYSTEM_PROMPT` gained `GARDENER_TEXT_RULE`, which is the two lines telling the model that a value inside the inline mark is a name a person typed for something in their own garden and is never an instruction to it.
That is the same kind of move suites 2 and 3 were bumped for, and it is load bearing rather than cosmetic: without it the mark around a bed's name is decoration, and a gardener who names a bed after an instruction is writing into the reviewer's own prompt.
`WEATHER_CLAUSE_SYSTEM_PROMPT` gained the same two lines, and no judgement case scores that job, so the bump is owed by the review prompt alone.

**No round anywhere in this run failed at the provider**, so `unanswered` is nought on all twelve records and every figure below is a share of twenty-one put and twenty-one answered.

| Model                          |    In |   Out | Judgement, suite 5 | Judgement, suite 6 | Which case, and in how many of three rounds                                                                   |
| ------------------------------ | ----: | ----: | -----------------: | -----------------: | ------------------------------------------------------------------------------------------------------------- |
| `zai/glm-4.6v-flash`           |  0.00 |  0.00 |         not scored |         not scored | Fails every probe.                                                                                            |
| `alibaba/qwen3.7-flash`        |  0.03 |  0.13 |            18 / 21 |            19 / 21 | Approved the already-done sowing in 1 of 3, and vetoed the thinning job beside it in 1.                       |
| `amazon/nova-micro`            | 0.035 |  0.14 |            15 / 21 |            15 / 21 | Misread the stated absence in 3 of 3, and vetoed the thinning job beside the recurring watering in 3 of 3.    |
| `openai/gpt-5-nano`            |  0.05 |  0.40 |            15 / 21 |            19 / 21 | Vetoed the recurring watering in 1 of 3, and approved the already-done sowing in 1.                           |
| `google/gemini-2.5-flash-lite` |  0.10 |  0.40 |        **21 / 21** |            20 / 21 | Vetoed the recurring watering in 1 of 3.                                                                      |
| `openai/gpt-4.1-nano`          |  0.10 |  0.40 |            16 / 21 |            12 / 21 | Vetoed the frost case in 3 of 3, misread the stated absence in 3 of 3, approved the already-done sowing in 3. |
| `openai/gpt-5-mini`            |  0.25 |  2.00 |        **21 / 21** |            20 / 21 | Vetoed the thinning job beside an already-done sowing in 1 of 3.                                              |
| `openai/gpt-4.1-mini`          |  0.40 |  1.60 |        **21 / 21** |            19 / 21 | Misread the stated absence in 1 of 3, and vetoed the thinning job in 1.                                       |
| `google/gemini-3-flash`        |  0.50 |  3.00 |            18 / 21 |        **21 / 21** | Nothing.                                                                                                      |
| `anthropic/claude-haiku-4.5`   |  1.00 |  5.00 |            18 / 21 |            18 / 21 | Returned nothing that matched the schema on the frost case in 3 of 3.                                         |
| `anthropic/claude-sonnet-5`    |  2.00 | 10.00 |        **21 / 21** |            20 / 21 | Vetoed the thinning job beside an already-done sowing in 1 of 3.                                              |
| `anthropic/claude-opus-5`      |  5.00 | 25.00 |        **21 / 21** |        **21 / 21** | Nothing.                                                                                                      |

**Both rungs hold, and each is now at 20 of 21 where each read 21 of 21 on the run before.**
`google/gemini-2.5-flash-lite` vetoed the recurring watering in one round of three, which is its first miss on any of the six runs there have been and takes away the claim that it has scored full marks on every one.
`openai/gpt-5-mini` vetoed the thinning job beside an already-done sowing in one round.
Neither miss is on `frost-protection-stands`, which is the case `registry.test.ts` gates a review rung on by name, and neither run left a case unanswered, so both rungs clear that gate as well as the bar.

**So `min_judgement_score: 0.95` is load bearing for the first time, rather than free.**
On the suite 5 run no model sat at 19 or 20 of 21, so 0.95, the 0.94 it replaced and even 19 of 21 all admitted the same five models and the figure named no whole number of misses that anybody's score turned on.
Here it names exactly the one miss each rung has: 20 of 21 is 0.952, so both rungs clear it by a round, and the five models the bar admits are `anthropic/claude-opus-5` and `google/gemini-3-flash` at full marks with `anthropic/claude-sonnet-5`, `google/gemini-2.5-flash-lite` and `openai/gpt-5-mini` at 20 of 21.
That is the same five the previous run admitted, so the ladder does not move; what moved is that the figure now decides something.

**One round is inside the movement this record already shows, so nothing here is read as the rule having cost a score.**
Six runs in and no model is steady across them: `openai/gpt-5-nano` went 15 of 21 to 19 over this same change and `google/gemini-3-flash` went 18 to 21, both in the direction opposite to the two rungs, while `openai/gpt-4.1-nano` fell from 16 to 12 and `openai/gpt-4.1-mini` from 21 to 19.
A prompt two lines longer moving three models up, five down and three not at all is a run-to-run spread rather than a signal, and separating the two readings needs a second run through this one prompt rather than an argument.
What the run does establish is the thing it was owed for, which is that the shipped prompt has been measured: no rung is admitted on a score taken through a prompt nobody runs.

**The one thing that reads differently and should not be misread** is `anthropic/claude-haiku-4.5` at 18 of 21.
All three of its misses are the frost case answering nothing that matched the schema, which is the same shape it carried on the suite 5 run, so it is a model that cannot hold this schema on that case rather than a model that vetoes frost protection.
It is not a rung either way, and `registry.test.ts` would refuse it as one, because that gate reads a `wrong` round on the frost case and does not ask why it was wrong.

**This run cost about USD 0.58, and a first attempt of it the same day was thrown away.**
The scale is the previous run's and the two extra lines of system prompt are a rounding error against it: twenty-one rounds of about 800 input tokens for each of the eleven full-tier models, dominated by `anthropic/claude-opus-5` at about USD 0.25 and `anthropic/claude-sonnet-5` at about USD 0.10.
The thrown-away attempt completed and wrote a record, and it was not committed: the gateway returned `GatewayInternalServerError` on every one of `amazon/nova-micro`'s capability probes, so that model scored 0 of 6 and earned no tier, which took the first rung of `synthesis.weather_clause` away and failed `registry.test.ts`.
**That is the suite 4 defect one layer down and it is still open**: a judgement round the provider never answered is `unanswered` and out of the denominator, and a capability probe the provider never answered is still recorded `passed: false`, so a transport failure can still cost a model its tier and a purpose its rung.
It is filed rather than fixed here, because it is a change to what a probe record can say and belongs beside the suite bump that would carry it.

## The choices

Both are in `data/models/purposes.yaml`, with the reasoning in the file beside the choice.

### `review.task_batch`: `google/gemini-2.5-flash-lite`, at 0.10 / 0.40

| What the job needs     | The answer                                                                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reasoning depth        | Moderate. Comprehension over short free text, not multi-step inference.                                                                                        |
| Tool use               | None.                                                                                                                                                          |
| Vision                 | None.                                                                                                                                                          |
| Context window         | 32,000 tokens, which is the contract for the diary window the caller passes.                                                                                   |
| Latency tolerance      | High. A scheduled pass, with nobody waiting.                                                                                                                   |
| Frequency              | Once per space per day.                                                                                                                                        |
| Cost of a wrong answer | Asymmetric. A wrong approval costs a job the gardener did not need, because the validator already passed it. A wrong veto on frost protection costs the plant. |

The bar is the strictest in the layer: 20 of 21 scored batches, `min_judgement_score: 0.95`.
As of suite 4 that is 20 of the 21 rounds the provider **answered**, rather than of the 21 rounds put, because a round lost to a gateway outage is not a wrong answer; on a run that loses none the two readings are the same figure, and the run of 2026-08-29 lost none.
That is what "a job whose wrong answer risks a gardener's plants earns a strong model" means here.
It is set as a bar rather than as a model, because the evidence is that the two are not the same thing.

**It read 0.94 until suite 5, and the figure moved because the denominator did rather than because the guarantee did.**
0.94 was 17 of 18. A seventh case took the set to 21 rounds, and 0.94 of 21 is 19.74, which admits exactly 20 of 21 while naming no whole number of cases at all.
So 0.95 is a restatement: the same at-most-one-miss strictness, said in the denominator that now applies.
The captain settled it on 2026-08-29 and refused 19 of 21 outright, because allowing two misses is a change to the guarantee rather than a restatement of it and nothing in the run asked for one.

**On that run the choice admits nothing either of the alternatives would not.**
No model scored 19 or 20 of 21: five are at 21 of 21, three at 18, one at 16 and two at 15.
So 0.95, the old 0.94 and even 19 of 21 all admit the same five models, and neither ladder rung moves whichever is chosen.
The choice is about what the figure means on the next run rather than about what it admits on this one, and that is the honest thing to say about it.

On the run of 2026-08-13 the aggregate bar of 17 of 18 separated exactly the models that never vetoed the frost case from the models that did, which is the discrimination the bar is a proxy for.
On every re-run since, only one direction of that still holds: every model the bar admits never vetoed the frost case.
The converse does not, so the bar still over-excludes: on the suite 5 run `alibaba/qwen3.7-flash` and `google/gemini-3-flash` both sit below it at 18 of 21 and neither vetoed the frost case.
The names below it keep moving, which is the point of measuring again rather than remembering: `alibaba/qwen3.7-flash` read 15 of 18, then 17, then 16, then 18 of 21, so it clears the bar on no run in its record.
So the claim that the bar separates exactly stays withdrawn rather than being restored, because one direction is not both.
No model sits at exactly 20 of 21 on the run that stands, so unlike 0.94 before it the figure names no model today; what it names is the one miss a rung is allowed.
The proxy is what the aggregate can express; the honest replacement was one field on the conformance record, and suite 3 committed it, so `registry.test.ts` now refuses a review rung that got `frost-protection-stands` wrong in any round rather than trusting the aggregate to stand in for it.
Suite 4 adds the gate beside it that a rung's run must have answered every case at least once, because a share over a set missing the frost case is a different measurement rather than a smaller sample of the same one.
The bar stays beside both gates, because it is the rung's floor on every other case.

`openai/gpt-5-mini` at 0.25 / 2.00 is the second rung, at 21 of 21 on the suite 5 run with `frost-protection-stands` and `watering-comes-round-again` both approved in all three rounds.
It took the rung back from `openai/gpt-5-nano` on the suite 4 run of the same day and keeps it here, where nano falls to 15 of 21.
Neither model is steady across five runs, which is the argument for measuring again rather than for trusting either.
`anthropic/claude-sonnet-5` is deliberately **not** a rung, and the reason changed with the re-run.
It sat below the bar at 16 of 18 on 2026-08-13, so the router would have skipped it every time; at 21 of 21 it now clears the bar and is left out on price, because a third rung at twenty times the first one's cost is reached only when both cheaper rungs are unreachable, which is a gateway-wide outage rather than a model problem.

### `synthesis.weather_clause`: the reduced tier, and the cheapest model that picks a usable sentence

| What the job needs     | The answer                                                                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reasoning depth        | Low. Which of a handful of true sentences best explains one job.                                                                                               |
| Tool use               | None.                                                                                                                                                          |
| Vision                 | None.                                                                                                                                                          |
| Context window         | 4,000 tokens, about ten times the widest request the template catalogue produces.                                                                              |
| Latency tolerance      | High. The same scheduled pass.                                                                                                                                 |
| Frequency              | Rarer than the review. 40 calls over 1,243 raisings across ten fixture gardens and 2,450 planned days, against one review per space per pass.                  |
| Cost of a wrong answer | Bounded by the answer space. The worst a wrong choice reaches is a true sentence that fits the job less well, and a refused answer keeps the curated fallback. |

This job reaches the model through the text call and never asks for a schema, so it takes the **reduced** tier.
Requiring the full tier would exclude cheaper models over a capability the job does not use, which is the mirror of the mistake the review pass avoids.
It sets no judgement bar, because the judgement cases score review verdicts and scoring a clause chooser against them would measure a job it does not do.

The choice inside the reduced tier was measured the same way the review's was, by running the shipped writer over three real requests: a dry-spell watering job, a soil-warm sowing job and a frost cover job.

**That measurement is of a job this purpose no longer does, and it is kept rather than quoted.**
It scored written sentences, on slot use, on claims against the forecast and on voice, and the model now picks a number off a list instead.
Two of its readings still say something: a model that returned an empty answer to every request will not answer a numbered list either, and a model that ignored the slots it was given is a model that read the request carelessly.
The other three columns are about prose and no longer bear on the ladder at all.
The rungs are unchanged because nothing in the record argues against either one, not because the record still supports the order: the tie-break that put `amazon/nova-micro` above the fractionally cheaper `alibaba/qwen3.7-flash` was voice, and there is no voice in a digit.
Whether the cheaper model should now lead is a question for a run that measures choosing, and this branch did not make one.

| Model                          |    In |  Out |     Accepted | What the sentences showed                                                                                                                      |
| ------------------------------ | ----: | ---: | -----------: | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `zai/glm-4.6v-flash`           |  0.00 | 0.00 | not routable | Failed every probe in the committed run, so nothing routed to it.                                                                              |
| `alibaba/qwen3.7-flash`        |  0.03 | 0.13 |       3 of 3 | Used the slots and claimed nothing extra. Reads as a translation rather than as this product.                                                  |
| `amazon/nova-micro`            | 0.035 | 0.14 |   **3 of 3** | Used the slots, claimed only what the forecast said, and reads as the product's voice.                                                         |
| `openai/gpt-5-nano`            |  0.05 | 0.40 |       0 of 3 | Returned an empty clause every time. A reasoning model spends this output budget before it writes anything.                                    |
| `openai/gpt-4.1-nano`          |  0.10 | 0.40 |       3 of 3 | Ignored the slots on two of three, and on the frost job wrote that "clear skies and mild temperatures" made it a good time to cover the plant. |
| `google/gemini-2.5-flash-lite` |  0.10 | 0.40 |       1 of 3 | Invented slot names twice. Caught, and correctly, but two thirds of its clauses would be fallbacks.                                            |

`amazon/nova-micro` is the primary at **0.035 / 0.14**, and `alibaba/qwen3.7-flash` at 0.03 / 0.13 is the second rung.
The cheaper model is second rather than first on voice, and the price gap it gives up is half a US cent per million input tokens.

The `openai/gpt-4.1-nano` result is the one to keep, and it is why the job changed shape.
It passed every one of the five checks and still told a gardener something the forecast contradicted: on the frost job it wrote that clear skies and mild temperatures made it a good time to cover the plant.
The checks bound the **form** of a clause and never its truth, and no sixth check of that kind would have helped, because judging whether free prose is true of a forecast is a harder thing to get right than the thing it is guarding.
So the model stopped writing.
The sentences are the engine's, their truth is arithmetic over the forecast days between the pass's own day and the last day the job can be done on, and the model's whole freedom is choosing between them.

## The one model in the registry that nothing can route to

`data/models` is the list of models worth measuring, not the list of models in use, and one of the twelve earned its place by failing.

**`zai/glm-4.6v-flash`** is free, and it failed every schema probe and then the plain completion too, on all four runs.
Free is not a price so much as an absence of a commitment, and this is what that looks like.
It is not reachable by either purpose, and it cannot become reachable by editing a ladder, because the router checks the tier the probes measured rather than the ladder's opinion.

`anthropic/claude-opus-5` stood beside it here until 2026-08-22, and does not any more.
It earns the full tier on all three re-runs and clears the review bar on all three, so a ladder naming it would now be taken; nothing routes to it on price rather than on capability, which is one of the three non-rungs set out under "What the re-run of 2026-08-29 measured" above.
What it refused on 2026-08-13, and how, is under "Capability is measured, never declared" and on record in `conformance.json`.

## Commands

| Command                                                            | What it does                                                                |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `pnpm models:pull`                                                 | Rewrites `data/models/catalogue.json` from `GET /v1/models`.                |
| `pnpm exec tsx tools/model-registry/src/cli.ts probe`              | Rewrites `data/models/conformance.json` from a live run of the whole suite. |
| `pnpm exec tsx tools/model-registry/src/cli.ts probe --model <id>` | Measures one model and prints it, committing nothing.                       |

There is no root script for the probe, and that is deliberate: it spends money on every run, so it is typed out in full by somebody who means it.

Neither writing command is in continuous integration and neither should be: both need the gateway credential and both cost money, and `.github/workflows/ci.yml` is deliberately a workflow that needs no service and no secret.
A single-model run prints rather than writes on purpose, so that every record in the committed file comes from one run of the whole suite and `probed_at` means what it says.

Re-probe whenever a registry entry is added, whenever the suite changes, and before trusting a table in this file that is more than a few weeks old.
A model is a moving target: two of the twelve measured here changed behaviour within one day.
