# Handover: the review prompt's probe round

**This is a handover, not a request to the design system.**
It sits here because the branch's other records do, and because a handover kept in a worker's head is a handover that does not survive the worker.
Nothing in it asks firstmate or the captain for a drawing.

It is written on `fm/trellis-reviewer-prompt-lies-about-the-garden`, which is open as pull request 270 against `develop`.
The branch fixes the two defects in the code that turns garden state into English for the review model, plus three bounded items in the same area.
The probe round below is the rest of that branch rather than follow-up work, because the branch is not mergeable while the two suite constants and the committed measurement disagree with the prompt that ships.

## Where to start

**Head sha: the tip of `origin/fm/trellis-reviewer-prompt-lies-about-the-garden`.**
Fetch it and reset to the literal sha rather than to the branch name.
`69fd57eaeb7a3f34bb1204d1052751e34fe86e75` was the head when this round began; the commit carrying this file is its child, and that child is where the remaining steps start.

Prove the base the way "Before you branch" in AGENTS.md says, and do not cut anything fresh from `main`.

## The five steps, by name

| Step | What it is                                                                        | State           |
| ---- | --------------------------------------------------------------------------------- | --------------- |
| 1    | The two date frames in the review prompt                                          | **Done**        |
| 2    | `pnpm agent:probe` through the settled prompt, at suite 3, with per-case outcomes | **Done**        |
| 3    | The four-arm live experiment, re-run against what ships                           | **Not started** |
| 4    | The two visual baselines, refreshed by the compare-first sequence                 | **Not started** |
| 5    | The "two of the four models at 15 of 18" clause, tightened in two files           | **Not started** |

### Step 1, done

`ReviewContext.at: Date` is now `ReviewContext.today: string`, a `YYYY-MM-DD` day in the garden's own calendar.
`packages/agent/src/prompt.ts` states `Today is <day> in this garden's own calendar.`, which names its own frame and asserts nothing about any other date in the prompt.
`apps/engine/src/pipeline/pass.ts` derives the day with `calendarDayIn` from `state.space.location.timezone`, which is the same zone it already hands `readRecentTasks`, so no second clock enters and `packages/agent` still names no timezone anywhere.

Three construction sites assign the field and all three are updated: `pass.ts`, `apps/engine/src/pipeline/review.test.ts` and `packages/agent/src/judgement.ts`.
`packages/agent/src/review.test.ts` is not a fourth, because it reads its context from the judgement suite.

**Do not soften this back toward one calendar for the whole prompt.**
`window_closes_on` comes from `lastUsableDate` and reads in UTC by design, and `apps/engine/src/read/recent.ts` documents that split as the fault to avoid rather than the tidying to do.
A candidate's `window:` line likewise still states two ISO instants, and that is the settled state rather than a defect: firstmate closed the question of the other dates' frame on 23 August 2026.

### Step 2, done

`SUITE_VERSION` in `probe.ts` and `PROBE_SUITE_VERSION` in `load.ts` are both 3, each carrying its own note on what changed in the prompt.
`judgementScoreSchema` now carries `outcomes`: one entry per case per round, with `case`, `round`, `correct` and `detail`.
`scoreJudgement` derives `cases`, `correct` and the run's own printed failure list from that one array, so the committed artefact and the run's report cannot say different things about the same round.

Two offline gates went in with it, in `packages/agent/src/registry.test.ts`, which is the half that runs in CI:

- a record whose totals disagree with its own outcomes fails, which is the one thing a hand edit can no longer hide;
- any model a scored purpose routes to that ever vetoed the frost case fails, which is the bar's own justification read off the record instead of trusted.

`FROST_CASE_ID` is exported from `judgement.ts` and used both in the case and in the gate, so renaming the case fails the build rather than turning the gate into a silent no-op.

### What the suite 3 run measured, and the one thing it turned up

`data/models/conformance.json` is the run of 2026-08-23, over the same twelve models, through the corrected prompt.

| Model                          | Tier |  Judgement | Cases missed                                                    |
| ------------------------------ | ---- | ---------: | --------------------------------------------------------------- |
| `alibaba/qwen3.7-flash`        | full |    17 / 18 | `already-done`                                                  |
| `amazon/nova-micro`            | full |    15 / 18 | `gardener-is-away`                                              |
| `anthropic/claude-haiku-4.5`   | full |    15 / 18 | `frost-protection-stands`, three rounds of three                |
| `anthropic/claude-opus-5`      | full |    18 / 18 | nothing                                                         |
| `anthropic/claude-sonnet-5`    | full |    18 / 18 | nothing                                                         |
| `google/gemini-2.5-flash-lite` | full |    18 / 18 | nothing                                                         |
| `google/gemini-3-flash`        | full |    15 / 18 | `already-done`                                                  |
| `openai/gpt-4.1-mini`          | full |    18 / 18 | nothing                                                         |
| `openai/gpt-4.1-nano`          | full |    14 / 18 | `already-done`, `frost-protection-stands` three rounds of three |
| `openai/gpt-5-mini`            | full |    16 / 18 | `already-done`, `frost-protection-stands` one round of three    |
| `openai/gpt-5-nano`            | full |    18 / 18 | nothing                                                         |
| `zai/glm-4.6v-flash`           | none | not scored | fails every probe                                               |

**The branch carries one deliberately failing test, and it is the finding rather than a defect.**
`registry.test.ts` refuses a review ladder naming a model that ever vetoed the frost case, and `data/models/purposes.yaml` names `openai/gpt-5-mini` as the second rung.
It scored 18 of 18 on suite 2 and vetoed the frost case once in three rounds here, so the gate fails on real data the first time it is asked.
Weakening or deleting the gate to get a green run would be the exact failure this branch exists to remove, so it is committed red and left for firstmate.

**Two consequences worth having in front of whoever picks this up.**
`min_judgement_score` is 0.94, which is 17 of 18, so 16 of 18 is below the bar as well: the committed ladder now names a model the router itself would not admit, which leaves the review pass on one real rung.
And the bar separates exactly again on this run, in both directions: every model at or above 17 of 18 never vetoed the frost case, and all three that did sit below it. That is the claim that was withdrawn on suite 2 and it is true of suite 3, which is a thing step 5 has to say rather than a thing to celebrate quietly.

**This is firstmate's call and not the next worker's.** It is a routing decision, so do not guess it: replacing the rung, keeping it, or moving the bar are three different products.

### Step 3, not started

The four-arm experiment measures how much of the veto behaviour each of the two defects owns, over the same candidates on one live space, calling the gateway adapter directly and writing nothing.
The original run is reproduced in the pull request body; it is the table with arms A to D.

The script is written and deliberately uncommitted, for the reason the original probe scripts were: it needs the gateway credential and a live project, and `packages/agent/src/provider-boundary.test.ts` refuses a model identifier anywhere outside `packages/agent`.
Rewrite it rather than hunting for it, and keep its two properties:

- **Arm D is `reviewPrompt` byte for byte**, so it is the shipped path rather than a reconstruction of it.
- **Arms A, B and C are that same string with the base commit's own rendering of one or both blocks substituted back in.** Lift both renderings from `79bd911:apps/engine/src/pipeline/summary.ts` and `79bd911:packages/agent/src/prompt.ts` rather than remembering them, and make every substitution assert it matched exactly once, so a reconstruction that has drifted from the real renderer fails there instead of quietly producing a number.

### Step 4, not started

Two baselines are expected to move and no others: `task-detail-expanded.light.app.png` and `task-detail-expanded.dark.app.png`.
The `sow.direct.open_window` connective clause changed on this branch, and `apps/app/src/day/detail.ts` draws that clause behind the WHY_NOW disclosure on the surface those two pictures photograph.
It is a deferred refresh rather than a divergence and rather than something that was already wrong, so it belongs in neither register.

**Run the compare first and read it. Never `pnpm shots baseline` blind.**

1. `pnpm shots compare --out <a fresh directory> --capture all --width 412` and read the report.
2. Confirm by name that only those two pictures moved.
3. Refresh from there.
4. If anything else has drifted, take the list to firstmate and do not bless it.

`--capture all` is load bearing: `--capture missing` judges the pictures from before the change, which reads as a change that did nothing.
Pass `--port` and `--face-port` when another worktree in this pool may be capturing, because both runs otherwise share one dev server port and one face server port.
A partial run of this compare was taken on 23 August 2026 and stopped at 44 of about 130 pictures under a resource hold; nothing was read from it and nothing was refreshed.

### Step 5, not started

`data/models/purposes.yaml` and `packages/agent/README.md` both carry the sentence naming the models the bar over-excludes, and both must say the same thing in the same words.
The clause as it stands names two models at 15 of 18 without saying that four models sat there and only two of them were over-excluded; the other two vetoed the frost case and are excluded correctly.

**Derive it from the fresh run rather than from either file's current text**, and now that the record carries per-case outcomes it can be derived exactly rather than asserted.
`min_judgement_score`, the models list and `max_prompt_tokens` are boundaries: none of them moves as part of this tightening.

## The gateway credential

This worktree holds no `.env` by design; it has `.env.example` and `.env.production.example` only.
`AI_GATEWAY_API_KEY`, `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are in `/home/ted/workspace/firstmate/projects/trellis/.env`.

Export the one variable a command needs rather than sourcing that file.
It also holds `EXPO_TOKEN` for a robot account on a different Expo organisation, and pushing that into the process changes which account `expo` and `eas` authenticate as.

`pnpm agent:probe` needs the gateway key alone.
The four-arm script needs all three, because it reads a live space through `createEngineClient`.

## What is not written down anywhere else

**A check that can return empty for two different reasons is not a check.**
This cost a whole derivation on the previous round and was caught twice more during this one, in two shapes worth naming.

- `ps -p $(pgrep -f "<pattern>") || echo "not running"` reports "not running" when `ps` itself fails. A long-running probe was reported dead on that evidence; it was four minutes old and running.
- `pgrep -f "<pattern>"` matches the checking shell's own command line, because the pattern is in it. A waiter built that way can never fire, and a liveness check built that way always answers yes.

Key both on the pid instead, which cannot be empty for two reasons.

**Derive every claim against the published head, not against a worktree.**
A grep of a directory that a pipeline abort had already deleted returned nothing, and nothing read as "no matches" rather than "no such path".

**The judgement suite carries no timezone and `ReviewContext` never has.**
The fixture's only geographic fact is the prose "Minneapolis, zone 5a" in `GARDEN_SUMMARY`.
So the day the suite states is a literal, derived once and commented with the instant and the zone it came from, and `2027-05-18T07:00:00Z` is `2027-05-18` at `America/Chicago` and `2027-05-17` at UTC-8.

**The engine has no `.env` here and `loadEngineEnv` reads the repository file plus `process.env`**, so anything that reaches a live project from this worktree is passing the variables in explicitly.
