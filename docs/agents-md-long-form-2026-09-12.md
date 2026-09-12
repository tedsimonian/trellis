**This document is frozen.**
It was captured on 12 September 2026 and it is never updated.
Every present-tense sentence in it describes the code as it stood that day rather than as it stands now, so read a sentence here as a record of what was once true and never as a statement of what is true today.
`AGENTS.md` is the current statement and it wins wherever the two disagree.
`ASSUMED_SUN_HOURS` is the worked example: this record still names that constant, and the codebase no longer has it.

---

# The long-form contributor notes, as they stood on 12 September 2026

This is `AGENTS.md` as it was on 12 September 2026, kept whole and unedited below the rule.

`AGENTS.md` is attached in full to every agent session that opens a file in this repository, so its length is a cost every session pays rather than one a reader chooses.
It was 785,224 bytes that day, about 194,000 tokens, and the captain asked for it to be cut.
So the durable half, meaning the architecture, the invariants, the conventions and the safety boundaries, stays there and is stated once and short; the incident chronology, the dated narration of what a screen used to do, the superseded design discussion and the measurement evidence move here.

**Nothing was deleted.**
Everything below is the file byte for byte, so a date, a figure or a reading quoted anywhere else is still here under the words it was written with.
`git show 9f9766a4:AGENTS.md` is the same bytes if you would rather read it from the history.

**This is a record rather than a current statement of fact.**
Read it for how something came to be the way it is.
Where it disagrees with `AGENTS.md`, `AGENTS.md` is right, because that is the file that is maintained.
This one is not corrected as the product moves, and it is not appended to: a later record belongs in its own dated document beside the others in `docs/`.

---

# Trellis

A gardening assistant that tells one gardener what to do in their own garden this week, from curated crop data and real local weather.

The repository holds the whole chain the product runs on: the monorepo and its migrations, the enumeration catalogue and crop schema, climate and weather, a command line season simulator, the phone app, the model layer and the scheduled engine.
`apps/app` is the phone app shell, Google sign-in, onboarding, four tabs, a Tasks screen drawn on real engine output, and a Garden tab that draws the gardener's own spaces.
A garden holds as many spaces as the gardener describes, and adding one re-plans the whole garden against the one week they said they have.
`packages/agent` is the model layer: a provider registry and router, the review pass over a batch of candidates, and the usage accounting that fills `agent_runs`, which is the whole cost model; see "The model layer" and "Things that are load bearing".
`apps/engine` is the service that runs a pass on a schedule: three Inngest functions, two of them hourly crons and one on the `trellis/forecast.changed` event, and it is the only thing that writes a row into `tasks`; both crons run in production, where Inngest points, and are stood down in preview alone, which "The engine" explains.
The phone still replays a gardener's first season on the device the moment they finish onboarding, because the app does not read a server-planned season yet; see "Onboarding" and "The season the app opens on".

## Before you branch

**Every branch is cut from `origin/main`, and the base is proven before the first commit.**

```
git fetch origin main
git checkout -b <branch> origin/main
git merge-base origin/main HEAD    # these two must print the same hash
git rev-parse origin/main
```

**`main` is the trunk and the only long-lived branch there is**, by the captain's decision of 31 August 2026.
There were two until that day, and the second was merged into `main` and deleted on GitHub, keeping both histories and leaving the two trees identical.
`main` is the repository's default branch, so a fresh clone or worktree opens on the right base, and the pull request goes back to `main` too.
A merge into `main` is the release; there is no release procedure between two branches any more, and no second deployed environment for one to promote through.

**Prove the base rather than assume it even so**, because the two commands above cost nothing and a stale base is invisible here.
That was the lesson of the two-branch model: a fresh clone opened on the branch that trailed by 169 commits, that branch was an old ancestor rather than a divergence, so a branch cut from it conflicted with nothing, merged cleanly and read as correct the whole way through review.
One was built on a 140-commit-old tree that way and was caught by hand, because nothing in the repository catches it.
Nothing in the repository catches it now either; what changed is that the wrong base is no longer the one a clone hands you.

**The test count is the cheap second signal.**
`main` runs over 3200 tests, and the stale branch of 19 August 2026 ran 1666, so a gate reporting a number near 1600 is reporting the wrong base rather than a passing branch.

## Gate policy

**Merge green-lit code.** Recorded 2026-08-07.

The three cheap checks run once over a branch before it merges, not on every commit.
Commits stay cheap, and nothing unchecked lands on the base branch.

The checks, in this order so it fails fast:

1. `fallow audit`
2. `pnpm typecheck`
3. `pnpm lint` and `pnpm format`

Add `pnpm enums:check`, `pnpm design:check`, `pnpm brand:check` and `pnpm seed:check` to that list, because a hand-edited generated artefact has to fail the build rather than drift quietly.
Add `pnpm figures:check` beside them, which is the same rule about a figure rather than an artefact: it re-measures the season-simulator runs this repository quotes and fails when one has moved.
See "The figures the simulator is quoted for".

**`pnpm gate` is all of it, in the order `.github/workflows/ci.yml` runs it**, so the local command and the CI job cannot drift apart.
`pnpm check` is the same thing without the audit, which is why it is not the gate.
CI pins the fallow version and `pnpm gate` uses whichever one is installed here, so a version skew shows up as a verdict the two disagree about.

**`pnpm lint` is the whole repository in more than one process, and it stopped being `eslint .` on 1 September 2026.**
`tools/lint` is the whole of it: it walks the repository, packs it into chunks of at most `SOURCES_PER_CHUNK` source files and runs ESLint once per chunk, one chunk at a time, so a chunk's TypeScript programs are freed before the next one starts.
No rule, no ignore and no file's own configuration changes; only how many programs one process holds at once does.
The cause was measured rather than guessed: `projectService: true` under `strictTypeChecked` builds a program per `tsconfig.json` and this repository held 31 of them on the day it was measured, which was 77 per cent of a 3.52 GiB peak and put the run about 12 per cent over the 2048 MB heap a GitHub-hosted runner's Node gives itself.
Run `33388117870` is what died of it, and it took every check after step 15 with it.
**The chunks are derived and never written down**, because a hand-kept list of directories is a silent hole in the gate the day somebody adds one: a directory is kept whole where it fits the budget and replaced by **all** of its children where it does not, so the union of the chunks is the repository by construction, and `tools/lint/src/chunks.test.ts` asserts that over the real tree as well as over made-up ones.
`tools/lint/README.md` carries every figure, why the budget is the number it is, and what raising the heap, the ESLint cache and `--concurrency` were each measured to be worth.
It takes flags and not paths, so lint one directory with `eslint` directly.

**There is deliberately no fallow pre-commit hook**, and never install one here.
A hook is what the other gate policy uses, where a bad commit must not enter the history at all.
Under this one the branch is what gets checked, so a hook would run the same audit dozens of times per branch to answer a question only the branch can answer.

Tests and the build are deliberately absent from that list.
They belong to branch validation, which runs them anyway.

**What the complexity gate actually measures is CRAP, not cyclomatic complexity.**
The configured ceilings are 20 cyclomatic and 15 cognitive, but CRAP 30 is what every function has ever tripped, and CRAP is estimated from how many places reference the export rather than from real coverage.
A function fallow estimates as uncovered scores exactly 30 at **five** branches, so an unexported helper trips at five and a widely referenced export nearer ten.
Treat four branches as the limit for anything internal.
A `??` and a `?.` each count, so a guard of four `x === null ||` arms is already at the ceiling.
Run `fallow health` to see the whole repository, because `fallow audit` reports only the files a branch touched.
Fix it by extracting named helpers; never raise the threshold, add a baseline, or suppress the rule.

**Generated artefacts are out of scope for clone detection**, through `duplicates.ignore` in `.fallowrc.json`.
`apps/app/src/generated/seeded-season.ts` embeds curated crop records, and three records citing the same three extension sources is the data being correct rather than code being copied.
Deduplicating a citation is a job for the database schema in slice 5, not for a generator.
That setting scopes an analyser away from generated data; it is not a suppression, and nothing hand-written is exempt.

**The vendored design cards are out of scope for every analyser**, through `ignorePatterns` in `.fallowrc.json`.
`tools/visual-harness/cards/` is a copy of files the design project owns, refreshed by `pnpm cards:pull` and kept byte-identical to the captain's own, so a finding about a selector's complexity, a repeated declaration block or a class no markup here uses is a finding this repository may not act on: correcting one would be editing somebody else's source and would make the next pull a conflict.
It is the argument `.prettierignore` already makes about the same directory, said to a second tool.
It is a scoping rather than a suppression for the same reason `duplicates.ignore` is: nothing this repository writes is exempt, and the day a card is authored here rather than pulled is the day the pattern comes off.

## Running it

```
pnpm simulate --space fixtures/minneapolis-raised-bed.yaml --date 2027-04-15
```

That is the milestone for slices 1 to 4.
`--space` resolves against `data/`, `--date` is the day being simulated, and `--now` overrides the wall clock for a reproducible run.
**`--space` repeats**, on both simulators, because a gardener has one week and not one week per space: give it twice and the two beds share the one weekly cap.
Over the whole 2027 season under `hour_plus`, with the realistic gardener the bare command runs, the raised bed alone releases 288 jobs and the greenhouse alone 314, and the two together release 343 rather than 602.
That reading is 12 September 2026, and `pnpm figures:check` is what keeps it true from now on; see "The figures the simulator is quoted for".
It supersedes 307, 314 and 366 of 29 August 2026: the two sowing rules stopped both claiming one planting that day, so the basil and the courgette in that bed each carry the gardener's own route and each is sown once rather than twice.
It supersedes 347, 350 and 350, which was a correct reading of the same command with the same flags on 13 August 2026, taken under this same realistic profile, and is what `4c2c6a8` measured.
The engine moved under it: `0fccd69`, `6947a52`, `91d3f6f`, `5d00b69`, `1c70c52`, `6d578cd`, `8083c00`, `6a41582` and `5ba4e30` each moved one or more of the three arms, and `5d00b69` is why the two together can now exceed the 350 the weekly cap alone would allow.
`5ba4e30` is the last of them and it is why the line said 308 for a day: it took the raised bed to 307 and wrote that figure into "The cost of adding the heat family is measured and is a real one" below, while this line went on saying 308, and nothing anywhere failed while the two disagreed, which is the whole reason `pnpm figures:check` now exists.
The ledger change of 25 August 2026 is none of them: that one was measured against the trunk over every fixture, profile and budget and moved no figure at all.
`data/fixtures/minneapolis-greenhouse.yaml` is the same garden's unheated greenhouse and exercises the greenhouse field group.
`data/fixtures/flagstaff-raised-bed.yaml` is the mountain garden: run it on the same date to see the terrain guard warn the gardener and move the sowing windows.
`data/fixtures/minneapolis-succession-bed.yaml` is a bed holding one radish sowing with nothing chosen to follow it, which is the garden succession sowing exists for.
`data/fixtures/minneapolis-nine-crop-bed.yaml` and `data/fixtures/minneapolis-nine-crop-greenhouse.yaml` are nine chosen crops in one space, outdoors and under glass, which is the garden the volume cap used to starve; walk them with `pnpm simulate:season --behaviour diligent --time-budget hour_plus`.
`data/fixtures/minneapolis-cherry-tomato-alone.yaml` and `data/fixtures/minneapolis-aubergine-alone.yaml` are one plant in one bed, which is how a rule is counted with the volume cap out of the way: walked with the same two flags, staking was asked for twenty-six and forty-nine times over one season before `REPEAT_BY_FAMILY` and once after.
`data/fixtures/minneapolis-bought-plants.yaml` is the gardener who started at a garden centre: run it on `--date 2027-04-27` to see the hardening-off run, and the three days one tray lost moving its planting-out date by exactly three days.
`data/fixtures/minneapolis-direct-sown.yaml` holds four of the sixteen crops that name both routes, sown where they will grow, and `data/fixtures/flagstaff-direct-sown.yaml` is the same four in the mountain garden; both are for `pnpm simulate:season` rather than for a single day, and they are what a change to the direct-sown spine is measured over.
`data/fixtures/minneapolis-melon-bed.yaml` is a bed deep enough for a melon holding nothing but the two of them, which is the garden a crop with a three-day sowing window is measured in: two acquisition cards in 245 days and `sow.direct` held on all 490 candidate days, correctly.
`--length metric|imperial` and `--temperature celsius|fahrenheit` state the gardener's two unit settings; both default from the space's country, so a Minneapolis garden reads imperial and Fahrenheit unless told otherwise.
`--time-budget ten_minutes|thirty_minutes|one_hour|two_hours|hour_plus` is setting up's own weekly question on the command line and is the only flag that changes how many tasks are released; leaving it off means nobody was asked, which leaves the per-day and per-space caps to do the work on their own.
**It stays a band on both simulators on purpose**, although the engine itself stopped reading one on 11 September 2026: a band is five words a person can type and a free figure is a second flag and a unit, and every figure this repository quotes was measured at one of the five.
Both command lines turn it into the figure the planner really reads with `minutesAWeekForBand` in `@trellis/domain`, so the flag is a shorthand rather than a second vocabulary; see "A gardener's time investment is the one input that changes how much work they get" below.

`pnpm simulate:season` is the other half of it, and answers the question one day cannot: whether this is the right amount of work across a spring.
It walks the real engine forward over a committed season recording with a scripted gardener in it, and counts what came out.
`tools/simulate-season/README.md` is the whole story; the two things to know before running it are that every profile is seeded so two runs agree, and that the report names each block it could not measure instead of printing a zero for it.

**A card the pass retired and a card it took back are the third and fourth outcomes in the ledger, and neither is an answer or an expiry.**
`supersededWeatherTasks` and `unjustifiedWeatherTasks` are the two judgements and every caller does its own half: the scheduled pass files a cancellation, the device replay moves the card off the plan it draws, and this ledger records `superseded` or `withdrawn`, dated the day the pass said so.
Neither is a completion, because nobody did the work and every answer-rate share is built on that count; neither is an expiry either, because an engine expiry is section 5.10's window that closed with nothing said and both of these are the opposite of silence.
The row stays where the replay moves it, because the replay emits a plan the phone draws and this emits a record of what a season did: the card went out, it was on the screen and it spent a slot of that week, so the released counts and the trailing week keep it, which is what `countReleasedThisWeek` does on the account too, and since 29 August 2026 what the device replay does as well.
**A committed recording can barely reach a withdrawal and the frost family can never reach a supersession**, which are two properties of a recording rather than an absence of evidence; the README says which facts each rests on.
Measured on 29 August 2026 over fifteen runs across eight space fixtures, which is every run the figures in this file rest on: one withdrawal in the whole set, and nought frost supersessions.
The heat family does reach a supersession on a fixed recording, because its window runs to the last hot day the forecast can see and the horizon slides a day every morning; see "A weather card a fresher candidate replaces" below for the figures.

```
pnpm simulate:season --space fixtures/minneapolis-raised-bed.yaml \
  --recording 44.98_-93.26_2027-03-01.json --behaviour realistic
```

**The garden grows as the run walks it, and every one of the gardener's answers reaches it.**
Each move is the engine's own, so the scripted gardener and the real one mean the same thing by an answer: `plantingAfterObservation`, `plantingAfterCompletedTask`, `plantingAfterHardeningDay`, `plantingAfterSowing` and `spaceAfterSuccessionSowing`, with `settledSpace` for what time alone settles, which is a plant crossing a stage and a tender plant reaching the end of its season.
So a family on the silent list is a family the fixture never asks for rather than one an unread answer held shut, which is the first thing to check when one shows up there.

Leave `--now` off unless the simulated date is inside the live forecast horizon.
The weather source is `auto`, which reads a live forecast when `--now` and `--date` are close enough for one to cover it, and replays the committed recording otherwise.
Passing `--now` equal to a `--date` years away asks for a live forecast that cannot cover it, so the run now fails with what the forecast does cover instead of printing a season built on zeros.

Other commands:

| Command                        | What it does                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm enums:generate`          | Rewrites the five generated artefacts from `data/enums/*.yaml`, and writes the catch-up migration.                                                                                                          |
| `pnpm enums:check`             | Fails when a generated artefact and the catalogue disagree.                                                                                                                                                 |
| `pnpm design:pull`             | Rewrites `packages/design-tokens` from a design-system token file. Firstmate runs the fresh pull.                                                                                                           |
| `pnpm design:check`            | Drift check: fails when the five design-token artefacts disagree, naming the keys.                                                                                                                          |
| `pnpm seed:generate`           | Replays the engine over the seeded garden into the artefact the app opens on.                                                                                                                               |
| `pnpm seed:check`              | Fails when that artefact and the curated data disagree.                                                                                                                                                     |
| `pnpm figures:generate`        | Re-measures every season-simulator arm this repository quotes a figure from, into the committed reading.                                                                                                    |
| `pnpm figures:check`           | Fails when a quoted simulator figure has moved, naming the sentence that has to change.                                                                                                                     |
| `pnpm gate`                    | The whole branch gate, in CI's own order. See "Gate policy".                                                                                                                                                |
| `pnpm crops:validate`          | Schema, bounds, citations and the cross-crop consistency linter.                                                                                                                                            |
| `pnpm crops:publish`           | Publishes the curated crop records into the project `.env` names, which is production. See "The database".                                                                                                  |
| `pnpm models:pull`             | Rewrites `data/models/catalogue.json` from the AI Gateway's own listing. Needs the gateway key.                                                                                                             |
| `pnpm agent:probe`             | Rewrites `data/models/conformance.json` from a live probe run. Needs the gateway key and costs money.                                                                                                       |
| `pnpm curator`                 | The crop curation tool, on `http://127.0.0.1:4319`. Local only, no framework, writes the YAML in place.                                                                                                     |
| `pnpm climate:derive`          | Derives a climate cell from the ERA5-Land archive into `data/climate`. Takes `--latitude`, `--longitude`, `--timezone` and `--today`, and optionally `--zone` with `--zone-source`.                         |
| `pnpm weather:record`          | Records a forecast, or replays observed weather, into `data/fixtures/weather`. Takes `--latitude`, `--longitude`, `--timezone` and `--now`; replay mode adds `--observed-from`, `--replay-as` and `--days`. |
| `pnpm simulate:season`         | Replays a whole recorded season with a scripted gardener. See `tools/simulate-season/README.md`.                                                                                                            |
| `pnpm db:verify`               | The Appendix A immutability probes, against the real migrations.                                                                                                                                            |
| `pnpm db:drift`                | Asks the project each environment file names whether it holds the repository's migrations, and what they state. See "The database".                                                                         |
| `pnpm db:migrate`              | Applies those migrations to one named hosted project, and proves it. See "The database".                                                                                                                    |
| `pnpm engine:dev`              | Serves the scheduler on `http://127.0.0.1:3010/api/inngest`, for `inngest-cli dev`. See "The engine".                                                                                                       |
| `pnpm engine:pass`             | Runs one pass over one garden space by hand, against the live project. Writes.                                                                                                                              |
| `pnpm engine:build`            | Bundles the engine's serverless entry the way Vercel does. See "How it deploys" in its README.                                                                                                              |
| `pnpm dev:garden`              | Loads a committed garden fixture into the project the named environment file points at, under one profile. Writes.                                                                                          |
| `pnpm app:start`               | The Expo dev server for the development build. The phone attaches over the network.                                                                                                                         |
| `pnpm app:build:android`       | An installable Android APK on EAS, on the `development` profile. See "The phone app".                                                                                                                       |
| `pnpm eas workflow:run <file>` | Runs one EAS pipeline by hand. The shipping one also starts itself on a push to `main`. See "Shipping a build happens on a merge".                                                                          |
| `pnpm app:env:push`            | Copies the public half of `.env` and `.env.production` up to the three EAS environments.                                                                                                                    |
| `pnpm eas <command>`           | Any EAS command, run inside `apps/app`. See "Expo commands run inside the app".                                                                                                                             |
| `pnpm shots:app`               | Photographs every app surface the app has, light and dark. `pnpm shots compare` judges them against the cards. See "The visual harness".                                                                    |
| `pnpm shots cards`             | Photographs every design-system specimen a catalogue entry names, out of the vendored cards. The reference half of the comparison.                                                                          |
| `pnpm cards:pull`              | Refreshes those vendored cards from a fresh pull of the design project. Firstmate runs the fresh pull.                                                                                                      |
| `pnpm shots:proto`             | Photographs every prototype surface. Needs a prototype pull no machine here has.                                                                                                                            |
| `pnpm expo <command>`          | Any Expo command, run inside `apps/app`.                                                                                                                                                                    |

## The figures the simulator is quoted for

**A season-simulator reading quoted in this repository's prose is a claim a check can fail, and `pnpm figures:check` is what fails it.**
`tools/simulator-figures` is the whole of it, in the shape every other generated artefact here takes: `pnpm figures:generate` re-measures the runs and writes the reading, `pnpm figures:check` fails when one has moved, and `tools/simulator-figures/src/generated/simulator-figures.ts` is that reading, generated and never hand-edited.
It was built on 29 August 2026, because nothing anywhere failed when the tool and the prose disagreed: `5ba4e30` took the raised bed from 308 releases to 307 and wrote the 307 into one paragraph of this file while another paragraph of it went on saying 308, with a date beside it.

**The set of runs is derived from the prose rather than chosen.**
Fifteen arms over eight space fixtures, one committed recording and one seed, which is every run the figures in this file, in `packages/domain/src/constants.ts` and in `tools/simulate-season/README.md` rest on.
`tools/simulator-figures/src/arms.ts` is that declaration and it is the only hand-written half: each arm carries the flags that reproduce it, one sentence saying what it is for, and a citation per figure naming the file and quoting the sentence the figure is stated in.
So a report names the sentence that has to change and not only the number, which is `tools/design-sync/src/drift-report.ts`'s own rule said about a count instead of a token.

**What is recorded is wider than what is quoted, and that is deliberate.**
A run records its whole tally: the days walked, the released, candidate, rejected and held totals, each of those split by family, and the outcomes a card can settle to.
A supersession and a withdrawal are split by family as well, because those are the two outcomes a fresher pass reaches and the two this repository makes a per-family claim about.
A quoted figure is a cited row of that tally rather than a measurement of its own, so the day a sentence starts quoting something the reading already holds, adding the citation is the whole of the work.
The report lists the cited rows first and the uncited ones under them, because a family that moved beside a figure that moved is usually the explanation for it.

**A citation turns a silence into a claim.**
A family that released nothing is absent from a tally rather than nought, and "`minneapolis-raised-bed` did not move at all" is a sentence resting on that bed releasing no frost card at all.
So a cited figure whose run went silent is recorded as nought, and the check fires the day that fixture starts releasing one.

**Every arm is seeded**, so two runs of it agree and a moved figure is the engine having moved rather than noise.

**The whole set is one process and costs about four seconds**, measured between 3.8 and 4.1 seconds over four runs on 29 August 2026, which is why it sits in `pnpm gate` beside the artefact checks rather than somewhere a person has to remember.
The arms share one read of the crop catalogue and one of the recording and then walk one at a time, because a season is walked a day at a time and the work is processor-bound.

**Whether a citation still points at a real sentence is a test rather than a step of the generator.**
`tools/simulator-figures/src/arms.test.ts` reads each cited file and fails where an anchor is missing or appears twice.
It is deliberately not in the generator: a prose correction and a moved figure usually land in the same change, and a generator that threw on the anchor would refuse to print the report naming the figure that moved.

**When a figure moves, the prose is what moves**, unless the disagreement is itself a defect, which is a finding to report rather than something to correct here.
Change the sentence, date the reading, run `pnpm figures:generate`, and commit what it wrote.

## Where the data lives

| Path                                | What is in it                                                                      |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `data/enums/*.yaml`                 | The enumeration catalogue. The only place a closed vocabulary is declared.         |
| `data/crops/<slug>.yaml`            | One curated crop record per file, with three citations behind every field group.   |
| `data/climate/<lat>_<lon>.yaml`     | Derived frost percentiles, hardiness zone and soil gate for a rounded coordinate.  |
| `data/fixtures/weather/`            | Committed weather recordings, so a simulator run is reproducible.                  |
| `data/fixtures/weather/seasons/`    | Whole-season recordings, which are longer than any forecast. `--days` writes here. |
| `data/fixtures/climate-validation/` | ERA5-Land recordings at seven NOAA station coordinates, for the frost check.       |
| `data/fixtures/*.yaml`              | Example gardens, which is what `--space fixtures/...` resolves against.            |
| `data/models/`                      | The model registry: curated entries, the pulled gateway catalogue, the probe run.  |

## Branches and environments

**One branch, one deployed environment, one set of credentials.**
`main` is the trunk and takes the work, and a merge into it is the release.
There were two long-lived branches with an environment each until 31 August 2026, and the captain collapsed them that day.
The second branch was merged into `main` and deleted on GitHub, keeping both histories; the Vercel custom environment it deployed to was deleted along with its five credentials and the domain `trellis-engine-dev.tedsimonian.dev`; and the EAS build profile and update branch that carried its name went with it.
**The EAS channel of that name did not go, and it is still there**, which "EAS holds fewer of those names than this table does" below records along with what still points at it.
So there is nothing left to promote between, and everything this product ships is production.

**Four build profiles in `apps/app/eas.json`, and one of them ships.**

| Profile       | What it is                                                 | EAS environment | Channel       |
| ------------- | ---------------------------------------------------------- | --------------- | ------------- |
| `production`  | The store shape, an app bundle. The only thing shipped.    | `production`    | `production`  |
| `internal`    | The real app as an APK, installed by hand by a maintainer. | `preview`       | `internal`    |
| `development` | The dev client a maintainer installs to attach to Metro.   | `development`   | `development` |
| `e2e-test`    | The throwaway APK the Maestro flows drive.                 | `preview`       | none          |

A production build starts itself on a push to `main`; see "Shipping a build happens on a merge".
Nothing starts an `internal` one, and `.eas/workflows/internal-android.yml` declares `workflow_dispatch` alone.

**`internal` is the one route from this repository to the real app in somebody's hand, and it is there because deleting the last one was invisible.**
Built on 1 September 2026, after the build on the captain's handset crashed on launch and there was no way to replace it.
The collapse of 31 August took a profile called `develop` with the branch it was named for, and each of the three that were left refuses this job for a reason of its own: `development` is a shell that fetches its bundle off a maintainer's laptop, so it is no use to anybody not on that network; `e2e-test` carries `withoutCredentials`, so EAS signs it with a debug key and Google matches the signing certificate, which means sign-in cannot work in it however correct the code is; and `production` is an app bundle, which a phone cannot sideload at all.
So it is the real app with the project keystore, distributed internally as an APK, and it is named for what it is rather than for a branch, because a profile named after a branch is a profile that disappears when the branch does.
It reads the `preview` environment, which is the filled one, and it carries a channel of its own: a channel is baked into the binary and each is linked to the update branch of its own name, so sharing `production`'s would put a store release on a maintainer's test build and a maintainer's fix on every gardener's phone.
`autoIncrement` is on it for the reason it is on `production`, and both draw the one remote counter `appVersionSource: remote` keeps on EAS.

**The EAS environment is a store of values rather than a build**, which is why one of them still reads `preview`.
It is where the app's public values are read from, and EAS gives every project three: `development`, `preview` and `production`.
Naming a fourth is an Enterprise or Production plan feature this project does not use.
`preview` held the retired lane's values until 31 August 2026 and holds the `e2e-test` and `internal` profiles' now, filled from the same `.env` the `development` environment is filled from.
That is also the measurement that chose it for `internal`: the three required public values were read straight out of the APK on the captain's handset on 31 August 2026 and each matched what `preview` holds, so it is the environment known to produce an app that runs rather than the one that looks right.
`apps/app/eas.json` says the same thing where somebody changing a profile will read it.

**EAS holds fewer of those names than this table does, and the reading is dated.**
Re-read on 3 September 2026 with `pnpm eas channel:list` and `pnpm eas branch:list`, both read-only, over a reading first taken on 29 August 2026 that also ran `pnpm eas build:list`.
EAS holds three channels, `develop`, `development` and `preview`, and two update branches, `development` with nothing published to it and `preview` carrying every update group there is.
So the `production` channel does not exist there, and neither does an update branch of that name.
**`internal` is the one line of that reading which has since moved**: it was declared on 1 September 2026 and unbuilt when this was read, and EAS made the channel and the update branch of that name on 4 September 2026, on the first build that named the profile.
**`develop` is the one name in the other direction, and it is a leftover rather than a lane.**
It is Active with no update branch pointed at it, so an update published to it reaches nothing at all and nothing anywhere reports that; the 29 August reading counted two channels and missed it.
Nothing targets it, swept on 3 September 2026 over `apps/app/eas.json`, `apps/app/.eas/workflows/`, `apps/app/scripts/` and the root `package.json`: every match on those letters is the separate name `development` or a note recording the build profile that was deleted on 31 August 2026.
Deleting a channel is the captain's, so it is left where it is and written down instead.
The build list said why: no build had ever run on the `production` profile, and the most recent build of any kind was `72715cc3-1b09-47dd-94e4-eaa7c273c545` of 22 August 2026, which named the profile and channel `preview` and errored anyway.
That is the same build "A prebuild artefact does not move the fingerprint today" below reads for its `Runtime version mismatch`, and it was the last thing to reach EAS from here until 4 September 2026.
That reading is also short by one build, because `1293b874-2e54-4846-baf2-20ad3971a645` of 29 August 2026 is newer than the one it names; what still holds is the half it was taken for, which is that no build has ever run on the `production` profile.
**None of that is a defect and nothing here is to be renamed for it**: EAS makes a channel and an update branch on the first build and the first update that name one, so both appear the first time the production pipeline runs.
That last part is EAS's own documented behaviour rather than something checked here, and the check that would settle it is running a pipeline, which costs a build.
It is written down because a reader comparing this table against the live account today finds a name missing and has no way to tell that from a mistake.
The next run of the pipeline changes it, so re-read it with those three commands rather than trusting this paragraph.

**One database, and it is `eqexvbkgkutxjahrywve`.**
The captain settled it on 2 September 2026: there is one Supabase project, and every build profile, every EAS environment, both environment files and the deployed scheduler reach it.
**This paragraph is the one place that reference is written down as a current fact.**
Every other file that has to name the project points here instead, so the day it changes there is one sentence to change rather than one per file that names it; a dated measurement that records which project it was taken against still names it, because that is evidence rather than a restatement.
Nothing here says whether a second project is ever created, because that is not decided.

**There were two until 31 August 2026, and the second is gone.**
`rlxoujuugtjgepoxuqoh` was what `.env.production` named, and it was deleted on or about 31 August 2026, measured on 1 September when its hostname answered NXDOMAIN from a public resolver, `supabase.co` carried no wildcard to explain it, and the Supabase management API reported the project removed.
That left two days in which a stale reference was still being read: `.env.production` was corrected to the one project on 2 September 2026, and the deployed scheduler was repointed and redeployed the same day; see "The engine" for what its crons did in between.

**One set of credentials, and local work reads and writes the database every build reaches.**
Both environment files name the one project, read on 2 September 2026.
Read from the Expo environments on 1 September: `development`, `preview` and `production` each hold an `EXPO_PUBLIC_SUPABASE_URL` naming that same project, and `apps/app/eas.json` gives each of the three build profiles one of those three environments, so every profile including `production` reaches it.
So there is no second database standing between a mistake made on this machine and a real gardener's garden: local work points at it, and so does every build.
Every command that writes to a hosted project reads its reference out of one of those two files, so `pnpm crops:publish`, `pnpm dev:garden`, `pnpm engine:pass` and `pnpm db:migrate` reach that one database whichever file they read, and naming `production` is no longer a way to aim somewhere a mistake would be cheap.
Read that before running any of them.

**The tooling refuses a project that is provably not there, and never one it merely could not reach.**
`refuseAProjectThatIsGone` in `packages/config/src/hosted-project.ts` is the whole of it, and every command that resolves a project reference out of an environment file asks it first: `pnpm db:migrate`, `pnpm db:drift`, `pnpm crops:publish`, `pnpm dev:garden`, `pnpm engine:pass` and `pnpm app:env:push`.
There are three answers rather than two.
The project answers and the run goes ahead; a name server says the name does not exist and the run is refused before anything is read and long before anything is written, naming both the reference and the file it came from; and a lookup that could not be made warns and goes ahead exactly as it did before.
That third answer is what decides whether the guard is an asset or a daily obstruction, because a developer on a train, a runner with restricted egress and a flaky resolver must not be locked out of their own tooling.
So refuse only on proof of absence and never on absence of proof.
`packages/config/src/hosted-project.test.ts` fails the day somebody collapses those three into two, and `packages/config/src/every-command-asks.test.ts` derives the list of commands from the root `package.json` rather than keeping one, so a command added tomorrow that resolves a project reference fails until it asks.
It is a guard rather than a fix because neither environment file is in git, so nothing merged can correct the copy on a maintainer's machine.
`apps/engine/src/env.ts` is deliberately outside it, because that reader is synchronous and is what the deployed serverless function starts on.

The two files stay two files even so, and `apps/app/build-env.ts` still reads `.env.production` on its own with neither `.env` nor a shell export merged under it.
They name one project today, and the shape is kept for what it can catch rather than for what it catches: they really did differ, between 31 August and 2 September 2026, when `.env.production` still named the deleted project.
It is also why `pnpm app:env:push` skips a production value that is missing rather than filling it in from `.env`: the skip is what would make such a divergence visible rather than papering over it.

**A build still takes updates only from the channel its build profile names**, and each channel is linked to the update branch of its own name, so a `development` build cannot receive a `production` update or the reverse.
That is unchanged by the collapse and is the one separation between builds that survives it.

## The database

The migrations in `supabase/migrations` are the schema, in version order, which is the digits each filename opens with.
`0001_enums.sql` is generated and must not be hand-edited.

Local Supabase is `supabase start`, which needs Docker and the Supabase CLI.
The CLI is installed here; **Docker is not, so a local stack has never been run in this environment.**
The migrations are verified instead by `pnpm db:verify`, which applies every one of them to an in-process PostgreSQL (PGlite) along with the test-only `supabase/probes/auth-shim.sql`, then runs the Appendix A probes.
That is the same SQL Supabase would run, so a probe failure is a real failure.

**`pnpm db:migrate --environment <name>` is how a hosted project gets that schema, and it is the only record of how.**
It applies `supabase/migrations` in version order, then asks the project what it now holds and fails unless every one of them is there, which is a stronger claim than the push reporting success.
It names one environment and never both, because a sweep is right for a question and wrong for a write.
There is deliberately no `supabase/config.toml`: a repository directory linked to a project remembers which project that was, and "whichever one I looked at last" is not a safe default for a command that writes to a live database.
Both environment files name the one project, read on 2 September 2026, so `--environment development` and `--environment production` reach the same live database; see "One database" above.
Nothing runs it for you and nothing reminds anybody to, so a migration still reaches a hosted project only because a person decided to run it; `tools/db-migrate/README.md` says the rest, including why it refuses to run in CI.
The project `.env.production` named until 2 September 2026 was created empty on 13 August and got its twenty migrations this way on 19 August, after six days in which every hourly scheduler run died on its first read.

The hosted database is reached over PostgREST rather than over a Postgres connection: `db.<ref>.supabase.co` resolves to IPv6 only and this machine has no IPv6 route, so anything that needs raw SQL has to go through the pooler or the Supabase CLI.

**`pnpm db:drift` is what says whether a hosted project actually has the migrations that were merged.**
It asks each project's own `supabase_migrations.schema_migrations` through `supabase migration list --linked`, names every migration that is missing, and exits non-zero.
It reads one project per environment file, and it needs a secret so it is not in CI and must not be; `tools/db-drift/README.md` says why, and how it links in a throwaway directory rather than leaving the repository pointed at a project.
**Both files name the one project, read on 2 September 2026**, so a run asks one database twice and reports the same answer under two headings.
The shape stays per file rather than per project even so, because the file is what a build reads, and two files that agree today are two files that can be made to disagree tomorrow; between 31 August and 2 September 2026 they did.
Every EAS environment names that same project too, so a dated reading anywhere below that names it is a reading of the database the product reaches.
Nothing reminds anybody to run it, which is the honest limit of it: it makes the question cost one command instead of an incident, and `pnpm db:migrate` is the answer when it says a project is behind.
**The standing answer as of 1 September 2026 is that the one database is level at all 49 migrations**, so it holds `0045_a_client_writes_through_a_function_and_never_a_table.sql`, `0046_a_gardener_writes_no_diary_line.sql` and `0047_a_reference_table_every_signed_in_gardener_can_read.sql`.
It took the last two of those on 1 September 2026, because `pnpm db:migrate` applies everything a project is missing in version order, so the run made for `0047` carried `0046` with it.
`0048_a_view_obeys_the_policies_under_it.sql` is the forty-ninth and was applied later the same day, once `0047` reached `main`; "A view runs as its owner" below carries the reading either side of that run.
**The repository carries fifty-four as of 12 September 2026, so the one database is five migrations behind and they are `0049_enum_catchup.sql`, `0050_enum_catchup.sql`, `0051_every_notification_is_the_gardeners_to_answer.sql`, `0052_enum_catchup.sql` and `0053_how_much_time_a_gardener_will_give.sql`.**
`0049` is the two `ALTER TYPE ... ADD VALUE` statements `pnpm enums:generate` wrote for the bands the captain approved on 5 September 2026; see "There are five bands" below.
`0050` is the same generator's next catch-up and is the step for the `notification_kind` type, and `0051` creates `notification_preferences` and `set_notification_preferences`; see "The gardener's answer about being reached" below.
`0052` is that generator's next catch-up again and is two guarded `CREATE TYPE` statements, which are `time_period` and `time_unit`, the vocabulary a time investment is stated in.
`0053` is the three columns that figure is kept in, the `set_time_investment` beside `set_time_budget` that writes them, and the backfill that lands every profile already holding a band on the equivalent figure; see "A gardener's time investment is the one input that changes how much work they get" below.
The two pairs were numbered in the order they merged rather than in the order they were written, which is why the time investment's own catch-up is `0052` and not `0050`: `0053` needs the types `0052` creates, and nothing else about either pair depends on the other.
Nothing here applies any of them: `pnpm db:migrate` against the one database is the captain's own command, nothing in this repository or in CI runs it, and `pnpm db:verify` cannot see the gap at all because it builds its own database from these same migrations.
**Until they run, the time question is degraded at three ends and the notifications view at a fourth, and each of the four fails in its own way.**
Setting up still asks the five bands, so it is unchanged by the time investment work and loses exactly what it lost before: `one_hour` and `two_hours` are labels that project's `weekly_time_budget` type does not hold, `create_garden` casts `time_budget` to that type among its own declarations before it writes anything, and it writes the garden whole or not at all, so a gardener who answers either band gets no garden row rather than a garden holding the wrong band.
The garden itself stands, because `apps/app/src/onboarding/publish.ts` writes the device copy first and the account second, so the gardener is looking at a garden that works and nothing on any screen says the account write did not land.
`apps/app/src/garden/catch-up.ts` then hands that garden over again on every day turn and every foreground for the life of the install, and the same cast refuses every one of those attempts.
So what those two bands really produce is a silent, self-repeating empty account: the phone works, the account holds nothing, and nothing anywhere says so.
**Nothing else writes a band at all since 11 September 2026**, because the You tab stopped asking for one that day, so the refusal a gardener used to meet on that row with the failure card over it is not reachable any more.
**The You page fails the other way, and that is the change of 11 September 2026.**
`readTimeInvestment` in `apps/app/src/you/time-investment-account.ts` selects three columns a project without `0053` does not have, so the read is refused, `useTimeInvestment` never answers ready, and the `Time investment` row is simply not drawn under `City`; a write would answer `PGRST202`, which is the account answering, so the failure card is drawn once and the press stays owed.
That is the honest shape "Every project the app can reach holds the write path" below already argues for on the units road: a row nobody can save is absent or says so, rather than settling onto the device.
**The scheduled pass is the third end and it is the one with nobody watching it.**
`readSpaceState` in `apps/engine/src/read/space.ts` selects those same three columns off `profiles` and `send` in `apps/engine/src/supabase.ts` throws on a refused read, so the hourly daily pass dies on its `space-state` step for every garden rather than planning one, and nothing on any phone says so.
The daily digest is untouched, because `readDigestSubscribers` reads none of the three.
It is the same shape as the two days of hourly failures "It failed on its first read every hour for two days" records under "The engine", and it has the same one cure, which is `pnpm db:migrate` against the one database.
**The notifications view is the fourth and it stores nothing at all without `0050` and `0051`.**
A project holding neither answers the write with `PGRST202`, so the view draws its failure card once and the press stays owed; the read falls back to every kind's own declared default, which is the pair of answers the product shipped with.
Neither that nor the You page's own row is a silent loss, which is where the two of them part from setting up's bands and from the scheduled pass: a press that did not land is said on the screen that made it.
**The captain's decision of 31 August 2026 was to apply the first two to production, and the deferral that had held `0045` back expired with it.**
That deferral was taken on 29 August 2026 and it rested on production being empty, so the privilege the migration takes back reached nobody.
Holding those privileges with only row level security refusing the writes is a layer lost rather than an open door, which is why the deferral was survivable while the project was empty.
**The project that decision named was measured absent on 1 September 2026, so the decision has no separate target left**: the one database already holds all three, and `--environment production` now names that same database rather than a second one.
The decision is kept because it records why `0045` and `0046` exist, and that reasoning holds whatever project it was aimed at.
**The one database holds `0045`, so the table-level `INSERT`, `UPDATE` and `DELETE` that migration revokes from `authenticated` are revoked on the database every build profile reaches.**
That is what `0045` closes and no more: what the platform granted that this repository never did is a separate question it does not touch, and "Three things the platform granted are still open" below is where that stands.
`0046` is the second of them because it merged after the reading that decision was taken on: it takes no privilege away and adds no object, so what it leaves unclosed on an un-migrated project is that `set_task_status` still accepts a diary line from a `user` call there.
`0047` is the third and it merged later still, and what it leaves unclosed is the whole of the defect it repairs: on a project without it six reference tables answer every signed-in gardener with nought rows, so a garden cannot be read back on that project at all, which is "Six of that fourteen" below.
So a non-zero `pnpm db:drift` exit naming any of them says the migration has not been run yet, which is a thing to do rather than a thing to read past.
There were still two projects on 29 August 2026 and both were level at 45 up to `0044_resting_one_container_and_coming_back.sql`.
The one that has since been deleted reached that on the same day, by `pnpm db:migrate --environment production`, from 25 behind: it had never run anything from `0021_add_space.sql` onward, and the app had one schema-conditional path built for exactly that gap, which is retired with it under "The two unit settings live on the account".
The one that is left still differs from a fresh database, by the `plant_archetype` label order alone, which `pnpm db:drift` reports and deliberately does not fail on because no additive statement can move a label that has shipped.
The deleted one held every one of the 1518 facts the migrations stated on that day, because it ran `0001_enums.sql` and both catch-ups in one pass rather than after the fact.
That figure is a dated reading of 29 August 2026 rather than a standing total, and it is the last one written down as a number here: nothing guards a total, so it goes stale in silence the next time a migration states a fact, which `0045`, `0046` and `0047` each did and which `0049_enum_catchup.sql` does again, because the **enum label** question asks one fact per label and that migration adds two.
`0048` moved it by nothing while `packages/db/src/schema.ts` asked thirteen questions, because none of them read a view's options; the **view rights** question added beside them reads exactly that, and it states a fact only where a view runs with invoker rights, so on a database holding `0048` it states one where it would otherwise state none.
The development project fell four migrations behind on 14 August 2026 and made two merged pull requests inert for four days while every local check stayed green, because `pnpm db:verify` applies the migrations to an in-process PostgreSQL that always has them.

**Two ledgers can agree while two schemas do not, so `pnpm db:drift` asks the schema as well.**
A generated migration is rewritten in place whenever what generates it grows, so a project that recorded it as applied can never receive what was added afterwards, and the version stays recorded on both sides for ever.
`0001_enums.sql` is that file: on 22 August 2026 the development project had never run eight of its `CREATE TYPE` statements and `pnpm db:drift` reported it as holding every migration the repository does, while `pnpm db:migrate` died on `type "late_sowing_habit" does not exist`.
So the command now applies the repository's migrations to an in-process PostgreSQL, puts the same fourteen catalogue questions to that database and to the hosted project, and names every fact the project lacks; `packages/db/src/schema.ts` holds the questions, one list for both sides.
It reads `schema_migrations.statements` too, which is the only record of the SQL a project really ran, so the answer names the rewritten file the missing facts went with.
Three rules keep it honest: it reports only what a project **lacks**, because a hosted Supabase project holds hundreds of platform grants the migrations never wrote, and the one exception is row level security switched **on**, which is argued under `0047` below; a difference no additive statement could close is reported and does not fail, because `ALTER TYPE ... ADD VALUE` can never move a label that has shipped; and a schema that could not be asked about leaves the ledger answer standing rather than turning it into a failure.
`docs/development-database-behind-2026-08-22.md` is the whole measurement, and `supabase/migrations/00325_types_added_to_0001_after_it_was_applied.sql` is the catch-up it produced, numbered with five digits so it lands between `0032` and `0033`.
It is a dated reading rather than a standing answer, which is why it is filed apart from `docs/hosted-schema-drift.md`: that one is the standing inventory of what a hosted project holds that these migrations never wrote, and it is maintained as each migration closes part of it.

**A migration is applied in version order, which is not filename order once a version has five digits.**
`00325_x.sql` sorts before `0032_y.sql` as a filename, because `_` is above every digit in the character set, and after it as a version, because a string that is a prefix of another is below it.
Postgres orders the ledger by version and the Supabase CLI orders the directory the same way, measured against the development project on 22 August 2026.
`byMigrationOrder` in `packages/db/src/migrations.ts` is the one comparator, so `pnpm db:verify`, `pnpm db:drift` and `pnpm db:migrate` cannot disagree with the CLI about which migration runs first.

**The crop catalogue is published into the database by `pnpm crops:publish`, and nothing else writes it.**
`data/crops/*.yaml` stays the source of truth; the six `crop*` tables are the validated copy the engine joins against, which is what `0003_crops.sql` says they are for.
The contract is the one the schema encodes: `crops.published_version` mirrors the record's `version`, `crop_revisions` is append-only, and a record edited without a new `version` is refused rather than rewritten, because a task or a diary entry pins the version it was built from.
Three columns are left null because no curated field answers them; `tools/crop-publish/README.md` names them and says why, and reshaping them into ranges would be a migration.
The command is not in CI and must not be: it needs a secret and writes to a live project.

**Which records need a version bump is a question only the database can answer, and `pnpm crops:publish --dry-run` is what asks it.**
It reads each `crops` row's stored `document` back and compares it key-sorted against the record on disk, so it names every record that disagrees with what is published.
Counting the files a branch touched answers a different question: a record that has never been published has no predecessor to differ from and enters the catalogue at version 1, however much its file has changed.
Raising a version also rewrites `apps/app/src/generated/crop-catalogue.ts` and the `crop_version` on every seeded task, so run `pnpm seed:generate` after a bump or `pnpm seed:check` fails.

**Everything else in the database is per-person and comes from somebody using the app.**
`profiles` is written by `ensure_profile` at sign-in, `create_garden` writes the space and everything under it at the end of onboarding, and tasks and diary entries follow from what that person does.
The only other non-personal table is `climate_cells`, which is a derived cache keyed on a rounded coordinate and is filled when a garden needs its cell rather than seeded ahead of time.
The enumeration catalogue needs no publishing at all: `0001_enums.sql` makes each vocabulary a Postgres type, so the values live in the type system rather than in rows, and `enum_extensions` is the audit trail for adding one.

**A bed described after setting up is `add_space`, and it joins the place the gardener has already given.**
`finish()` in `apps/app/src/onboarding/use-onboarding.ts` publishes on both flows and `handOver` is what chooses between them: `placeFor` in `garden/identities.ts` asks the device ledger for a place, a bed that finds one takes `add_space`, and a first garden that finds none takes `create_garden` and sends the cell this handset measured, read back by key from `garden/measured-cell-store.ts`.
`0021_add_space.sql` is that function, and it is the one mapping of the four tables under a place: `create_garden` writes the cell, the location and the profile's week and then delegates the rest to it, which is how `0017_garden_creation.sql`'s argument against a second mapping of the same columns is satisfied rather than set aside.
A bed joining a place needs no climate cell, so a handset holding no measurement now hands its bed over instead of keeping it.
So the account holds every bed a gardener has under one `locations` row for the place the product treats as one account fact; see `placeFor` in `apps/app/src/garden/identities.ts`, `apps/app/src/garden/one-place-for-every-bed.test.ts` for three beds added one at a time, and `garden/comes-back-after-a-reinstall.test.ts` for one coming back after a reinstall.

**A profile's id is its auth user's id, and a check constraint says so.**
`current_profile_id()` returns `auth.uid()` and every policy compares against it, so a `profiles` row keyed on anything else is invisible to the person who owns it.
`profile_id_is_the_auth_user` in `0008_profile_creation_and_agent_runs.sql` makes that unbreakable, and the column's old `gen_random_uuid()` default is gone with it.
`ensure_profile(timezone, locale, provider)` is the only write path.
The app calls it once per sign-in and it writes `auth.uid()` itself, so a client cannot get the keying wrong; it is idempotent and never overwrites an existing row.

**The signed-in role writes nothing directly, anywhere.**
`authenticated` holds `SELECT` under row level security and `EXECUTE` on the handful of `SECURITY DEFINER` functions that are its only write path, and the migrations give it no `INSERT`, `UPDATE` or `DELETE` privilege on any table.
Every client write goes through a `SECURITY DEFINER` function that re-checks ownership by hand and pins its `search_path`, because `SECURITY DEFINER` bypasses row level security.
A new client-writable thing is a new function of that shape, not a new grant.

**That was true of the migrations and false of the hosted database until `0045_a_client_writes_through_a_function_and_never_a_table.sql`, and what stood in the gap was row level security rather than the privilege.**
Supabase's own default privileges grant every privilege on every new table in `public` to `anon`, `authenticated` and `service_role`, and `0006_grants_and_rls.sql` only ever grants and never revokes what the platform has already given.
Measured on the development project on 22 August 2026: `authenticated` held `INSERT`, `UPDATE` and `DELETE` on all thirty tables, and no policy permitted it to write any of them, so a write was refused by the policy rather than by the privilege.
The captain settled it on 29 August 2026, and `0045` is the answer: it revokes those three from `authenticated` on every table in `public`, and alters the default privileges of the role a migration runs as, so the next migration to write a `CREATE TABLE` cannot hand the new table straight back.
**It cannot break the app, and that is a property rather than a hope**: nothing in `apps/app` writes a row, every write it makes is one of the forty-one `rpc` calls below, and every one of those functions is `SECURITY DEFINER`, so it runs as its owner and the caller's own table privileges never enter into it.
`apps/engine` is untouched, because it connects as `service_role` and its own `trellis_app` keeps every grant `0006` and `0015` gave it.
**Row level security is on for all thirty on a hosted project, and that is the platform's doing rather than `0045`'s.**
`0045` is two statements, a `REVOKE` and an `ALTER DEFAULT PRIVILEGES`, and it switches row level security on for nothing; no migration in this repository creates an event trigger at all, so a reader who greps for the one this paragraph used to credit finds nothing.
Supabase holds it: an event trigger named `ensure_rls` calling `rls_auto_enable`, enabled on the project, which switches row level security on for every table a migration creates, and `docs/hosted-schema-drift.md` is where that addition is recorded along with every other thing the platform holds that is not drift.
Measured on the hosted development project on 1 September 2026 over the read-only pooler this repository already reads through: all thirty tables in `public` carry it, including the fourteen the migrations left it off for before `0047_a_reference_table_every_signed_in_gardener_can_read.sql`, and eight of the thirty carry no policy at all, which are `crop_conflicts`, `crop_corrections`, `crop_revisions`, `enum_extensions`, `planting_stage_events`, `task_candidates`, `weather_observations` and `weather_snapshots`.
Row level security on with no policy permits a client role no row whatever, so those eight are shut upstream rather than open, which is the opposite of the reading a fresh database gives.
**Three things the platform granted are still open and one of them is reachable from outside**: `anon` holds on every table exactly what `authenticated` held, both roles hold `TRUNCATE`, which row level security does not cover at all, and both hold `EXECUTE` on all fifty functions in `public`, which nothing covers, because a `SECURITY DEFINER` function runs as its owner.
Forty-one of the fifty are granted to `authenticated` by a migration, on that same 1 September 2026 reading, and every one of those is `SECURITY DEFINER` and reads the caller before it does anything, so `anon` reaching one is refused by the function's own first guard; the two the migrations grant to `trellis_app` alone read no caller at all, because the only role they were ever granted to was the engine's.
Those two are the exposure, and both were reached on 30 August 2026 by a call carrying the publishable key and no sign-in: `promote_candidate`, the only door into `tasks`, answered its own `candidate not found` guard, and `record_notification`, which is the claim a send is made against, got as far as its `INSERT` and was refused by a foreign key rather than by anything about the caller.
`REVOKE ALL ON FUNCTION ... FROM PUBLIC` never closed it, because the platform granted those three roles by name rather than through `PUBLIC`.
Closing it is a decision about the product's security posture and is the captain's; `docs/hosted-schema-drift.md` holds the whole measurement under "What the platform granted that this repository never did", including the forty-two to re-grant and the four statements a follow-up migration needs.

**Six of that fourteen are granted `SELECT` to `authenticated` and had no policy behind it, so every signed-in gardener read nought rows from them, and `0047_a_reference_table_every_signed_in_gardener_can_read.sql` is the answer.**
A table with row level security on and no applicable policy answers a reader with no rows, no error and HTTP 200, so this failed as an empty result rather than as a refusal.
`climate_cells` is the one the garden read stops on and `crops`, `crop_stages`, `crop_problems`, `crop_greenhouse_targets` and `crop_sources` are the rest; the second of those is joined `!inner` from `plantings`, so it takes every planting out of the read as well.
Measured against the development project on 1 September 2026: as the owner the six hold 1, 35, 205, 119, 7 and 809 rows and as `authenticated` carrying a real gardener's identifier they held nought each, and `restoreGarden` therefore answered `out-of-reach` and the app said the garden could not be reached over a garden standing perfectly well behind it.
`0047` writes one `FOR SELECT` policy per table, to `authenticated` and `trellis_app` rather than to everybody, because `anon` holds the platform's own `SELECT` grant on all thirty and a policy naming nobody would turn that grant into real reachable access, which is a captain's decision `docs/hosted-schema-drift.md` already carries.
**A grant with no policy behind it is inert on this platform, and `probeInertGrants` in `packages/db/src/probes.ts` is what now refuses one**: it sweeps every table `authenticated` may read and fails naming any that carries no permissive `SELECT` policy applying to that role.
`pnpm db:drift` reports the other half, which is row level security switched **on** where the migrations do not state it; that is the one question it asks both ways, against its own standing rule of reporting only what a project lacks, and `packages/db/src/schema.ts` holds the reason.
It is reported and does not fail, because no migration here could take the trigger off the eight tables it also reached, and a gate that cannot be made green is a gate that gets ignored.

**A view runs as its owner, so a view over a table with row level security hands out every row unless it is told otherwise.**
`0048_a_view_obeys_the_policies_under_it.sql` is that instruction, and `task_view` is the only view in `public` on a fresh database and on the hosted one alike.
Created without `security_invoker` by `0005_tasks_immutability.sql`, it read `tasks` with the rights of `postgres`, which owns both, so `tasks_owner_read` never applied to it; `0006` grants SELECT on it to `authenticated`, Supabase's own default privileges had already granted the same to `anon`, and PostgREST exposes every relation a role may select.
Measured on the hosted development project on 1 September 2026 over PostgREST with the publishable key and **no sign-in at all**: nought task rows of 13 through `tasks`, and 13 of 13 through `task_view`, whole rows including `garden_space_id`, `planting_id`, the headline and the instructions.
So this is wider than a signed-in gardener reading another's garden, and nothing in `apps/app` reads the view: the exposure is the relation being reachable.
**`0048` was applied to the hosted development project on 1 September 2026, and that read is closed there.**
Measured again fourteen seconds after the apply, over PostgREST with the publishable key and the same absence of a sign-in: `*/0` through `task_view` where it had answered `0-0/13`, on an empty body, and `tasks` unmoved at `*/0`.
`pnpm db:migrate --environment development --expect-project-ref eqexvbkgkutxjahrywve` is what applied it, and the same command refused earlier that day, correctly and by design, because the project held a `0047` this repository did not, applied by another task in flight; that refusal has no override flag.
Hand-running `supabase db push` around it would have been weakening a check to make it pass, so it was not done, and the refusal cleared on its own once `0047` reached `main`.
`pnpm db:drift` then reported that project level at all 49 migrations.
**The fix takes no privilege away from anybody**, which is what made applying it to a live project safe: the grant to `anon` is left where it is and becomes inert, because `current_profile_id()` answers null for a caller with no session and the policy then matches no row.
`authenticated` is the only role `0006` grants SELECT on the view to, and it holds SELECT on `tasks` beside that, so it reads through the view exactly what `tasks_owner_read` already gives it through the table.
`trellis_app` is granted nothing on the view at all, so the engine's own role never read through it either way, and `apps/engine` connects as `service_role`, which bypasses row level security outright.
**Turning the policies on is how a leak becomes a lockout, so both halves are measured rather than one.**
A view that obeys the policies is only correct if the policies grant a gardener their own rows, and a read that succeeds and returns nothing looks exactly like an empty garden, which is the failure `data/trellis-garden-unreachable-after-signin/report.md` is about.
So `probeRowLevelSecurity` in `packages/db/src/probes.ts` reads one task four times over, as its owner and as a stranger, through `tasks` and through `task_view`, and the two readings of the view are this migration's own acceptance test.
**They bite, and that is proved by taking the migration away rather than by reasoning about it.**
With `0048` held back and nothing else changed, `pnpm db:verify` fails two probes and exits non-zero, and one of the two is `RLS: profile B reads profile A task through task_view`, which reads a row it may not while the table's own two readings beside it both pass.
The count of failures is what is stated and never the total beside it, because the total moves the day any probe anywhere is added and no sentence quoting one survives that.
That is the same way `probeInertGrants` was proved against `0047`, and the pass beside the failure is the whole argument for measuring the view: the table was never what was wrong.
The second is the sweep below, which is the same proof taken over a rule rather than over a name; see "A sweep is what would find the next one".
**Nothing this repository ran could see the leak, which is why it stood from `0005` until now.**
`pnpm db:verify` builds its database from the same migrations, so the fault was present there too and every probe it then ran stayed green; `pnpm db:drift` reports only what a hosted project lacks against the repository, and the repository was what was wrong; and measuring the table proves nothing about the view, because the policy on `tasks` is real and answers correctly to anybody who reads the table.
The four readings above close that for `task_view` and for nothing else: a second view created without `security_invoker` tomorrow would be as invisible as this one was, and a sweep that finds one is a guard rather than a probe.

**A sweep is what would find the next one, and `packages/db/src/reachable-through-a-view.ts` is that sweep.**
It names no view, for the reason `left-behind.ts` names no table: a view is a leak where a client role may select from it, it does not run with the rights of whoever queried it, and at least one table it reads is one this reads as withheld from that role.
That last reading is one sentence with two arms, and both are needed.
Either the role holds no SELECT on the table at all, or the table has row level security on; the policy arm alone was the whole of the check for thirty-four minutes on 1 September 2026, between `0516906` and `e315359b`, and it never left this branch.
**The second arm reads row level security being on as the table withholding rows, and never asks whether a policy lets that role read them.**
That is deliberate over-approximation, in the direction of naming a view too many rather than one too few, so it is withheld here rather than unreadable there: the six tables `0047` gave a `USING (true)` select policy really are readable by `authenticated` row for row, and an owner-rights view over one of them is named all the same.
The remedy for such a view is `security_invoker`, which is what its author should have written regardless, and there is deliberately no allowlist to except it.
Asking which policies admit which role is the one narrowing on this road that could make the guard miss a real leak, and a guard that names an extra view is worth more than one that misses one.
It is too narrow to be worth having on its own, because it reports an owner-rights view as safe wherever what withholds the table is the missing grant rather than a policy.
Eight tables are in exactly that state on a database built from these migrations, where twenty-three of the thirty-one carry row level security: granted to neither role a client connects as and left with it off.
They are not in that state on a hosted project, where the platform's own event trigger has switched it on for all thirty, so the grant arm is what covers those eight here and the policy arm already covers them there.
`planting_stage_events` is the live path among them rather than a hypothetical one, because the diary's first-of-the-year badge is waiting on that table becoming readable and the natural way to publish it is a view.
Every reading is taken off the catalogue, `has_table_privilege` rather than a grant list so a privilege held through role membership counts, asked once for the view and for the tables under it so the two sides of the comparison cannot be read two different ways, and the rewrite rule's own dependencies walked transitively so a view over a view is followed to the tables under both and a view over a function to the tables under that.
`CLIENT_ROLES` is the one thing written down rather than measured, because no catalogue distinguishes a role reachable over the internet from one the engine holds.
**A dependency that could carry rows is followed, and a dependency whose reads cannot be determined refuses the view that reaches it.**
A rewrite rule depends on more than the relations it reads: the type of a column, the operator comparing two of them, the collation that operator uses.
None of those is a source of rows, so none is a read, and that is a reading of what each dependency class **is** rather than a list of ones that are excused; refusing every class but relations would refuse a view over one of this repository's own enum types for the shape of a value it never reads.
Two classes can carry rows and both are followed: a relation holds them, and a function can go and fetch them, so an operator is followed to the function implementing it and its selectivity estimators are not, because those are asked for a number during planning and never see a row.
**A relation is modelled where it is a table or a view in `public`, and a function where the catalogue recorded its body.**
A relation in another schema, a foreign table and a sequence are alike here: the sweep cannot say what they withhold, so it cannot say the view over them hands out nothing, and "I cannot answer" is not "no".
A function is the same question about a body rather than a relation, and the catalogue answers it in exactly one case.
A SQL function written with a standard `BEGIN ATOMIC` body is parsed at creation and its relations recorded, so those reads join the view's own and are judged exactly as a directly named table is, and one whose recorded body names no relation is thereby proved to read nothing.
Everything else is a body the catalogue never parsed, measured on 1 September 2026 against PGlite 0.3.16: a `plpgsql` function and a SQL function with a quoted string body each read a table and each recorded nothing whatever about it, so nothing can tell one that reads from one that does not.
**A declared volatility is not a second way in, because Postgres never checks one.**
`IMMUTABLE` is documented as a promise that the function does no database lookups, and it is the author's promise rather than the catalogue's finding: measured the same day against the same PGlite, a `plpgsql` function declared `IMMUTABLE` whose body reads a table is accepted, really returns that table's rows, and comes back with no recorded body and no dependency on any relation at all.
Reading that declaration as a measurement would certify the exact leak this exists to find, so the sweep asks `prosqlbody` and never `provolatile`.
**`task_view` is not judged at all, which is what leaves it green rather than any reading of the function under it.**
It calls `task_window_state`, which `0005_tasks_immutability.sql` declares `IMMUTABLE` and writes with a quoted string body, so the catalogue recorded nothing about what that function reads and a view reaching it would be refused; after `0048` it runs as its invoker, so it is passed over at the first guard and nothing under it is ever looked at.
Such a view is reported as un-assessable and fails the run, naming both the view and the relation or the function that stopped it, and kept apart from a leak because the two are different claims and a reader has to be able to tell rows really being handed out from nobody here knowing.
It is one rule rather than one per shape of gap, because two rules for one idea are two places for them to disagree, and the schema-only version it replaces had already missed the relation kinds.
There is deliberately no allowlist and no way to except one: nothing in the migrations depends on anything unmodelled today, so nothing needs an exception, and an exception mechanism is what eventually gets a wrong entry added to make something pass.
**A proven leak beats an unproven one**, so a view that both hands out a row its reader could not read and depends on something this cannot model is reported once, as a leak, and counted among the views the sweep answered for.
Un-assessable is the verdict only where nothing was proven: rows really being handed out is a finding somebody has to act on and nobody here knowing is a request to go and look, so naming one view under both would report one problem as two.
**What the three probes print on a green run is derived from the sweep rather than written beside it**, because that sentence is the evidence this guard exists to produce and it twice claimed more than had been measured: first that no view ran as its owner, when an owner-rights view over a table the client can already read is deliberately left alone, and then that no view read outside `public`, when a view running as its invoker is never examined for that at all.
A count taken before the classification it counts is the third form the same overclaim took, because a view the sweep went on to refuse was already in the tally of the ones it had judged; the figure is read off the finished answer now, so nothing can be added to it after the sentence is built.
The fourth form was the refusal probe's own sentence, and it is the reason the classification is now total rather than the wording being corrected a fourth time.
A view that both leaks and reaches something unmodelled is reported once, as a leak, so it is absent from the refused list by design, and a sentence built from that list alone said nothing whatever depended on anything this could not model while one demonstrably did.
The fifth was the count itself rather than a clause of it: a view passed over at either of the two guards was in no list at all, so on these migrations the line read `judged 0 of 1 view in public` and nothing anywhere said where the one had gone.
So the one function that decides a view's answer has to say what it puts in each of five lists, a view passed over is recorded with the reason it was passed over, and `reachedEveryView` states as arithmetic that the lists partition the sweep, because that claim is what stopped being true five times while it was a sentence in a docblock.
**That arithmetic is asked of the real run rather than of the fixture alone**, which is the third probe, `views: every one in public landed in exactly one list`.
A sentence in a docblock and one assertion over the eighteen-view fixture were what held it, and neither reaches the migrations: the fifth form of the overclaim was a skip in the walk that dropped a view out of every bucket, so a later skip guarded on something the fixture happens not to hold would print the same false line against the real schema with nothing failing.
It names the views that fell out rather than reporting that the partition broke, in each of the three ways it can break, which are a view in no list, a view two lists both claim, and a name counted that the sweep never swept.
It is a failing probe and never a thrown error, because this guard refuses rather than certifying quietly and a throw reads as the tool being broken rather than the schema being wrong.
So the sweep reports every view it swept, the subset it judged, how many of those it answered for over a gap, the ones it refused and the ones it asked nothing of, and on a database built from these migrations the line reads `judged 0 of 1 view in public, 0 of them over a dependency it could not model, refused 0 it could not judge whole, and passed over 1 that can hand out nothing`, because `0048` leaves the one view there running as its invoker and a view that can hand out nothing its reader could not read is not one this has to judge.
It cannot come to say more than was looked at however the sweep grows under it.
`reachable-through-a-view.test.ts` is what proves the instrument bites, over a schema holding one leak of each shape, a view over a view reached only through role membership, a view over a function whose recorded body reads a guarded table, a view over a function whose recorded body reads no relation at all, a view reading a schema the sweep does not sweep, another reading a sequence, a third calling a `plpgsql` function whose body nothing parsed, a fourth calling a function declared `IMMUTABLE` whose body reads a guarded table anyway, a fifth reaching one of those through a second view, a sixth that leaks and reads something unmodelled at once, and six views that are none of them; finding nothing in the real migrations is also what an instrument measuring nothing would report.
Its four tables in `public` are the four states a table can be in as far as one client role is concerned, so each arm is measured on its own as well as together.
**It bites on the real schema too, and that was proved by putting the original defect back rather than by reasoning about it.**
Measured on 2 September 2026 with `ALTER VIEW task_view RESET (security_invoker)` added as a scratch migration and nothing else changed: `pnpm db:verify` failed two probes, exited non-zero, and the leak probe read `hands out more: task_view: authenticated reaches tasks (row level security)`.
The scratch migration was then dropped and the run went back to failing none.
The sentence beside that failure is the precedence rule biting on a real view rather than on a fixture: it read `judged 1 of 1 view in public, 1 of them over a dependency it could not model`, because an owner-rights `task_view` reaches `task_window_state`, whose body the catalogue never parsed, so the same view is both a proven leak and un-assessable and is reported once, as the leak.
`pnpm db:drift` gained a **view rights** question beside it, so a hosted project whose view still runs as owner is reported: holding every view the migrations create and running each of them as owner are two different facts, and `RELATIONS` only ever stated the first.

**What the gardener already has is a table of its own, `planting_supply_marks`.**
`0028_what_the_gardener_already_has.sql`, keyed on the plant and the supply together, written only through `set_supply_mark`.
A table rather than five columns on `plantings`, because the supplies are a vocabulary that grows and a row per answer is what lets a sixth arrive without a migration to every plant.
It is the reason an acquisition job closes at all across a sign-out, a reinstall and a second phone: the season on the device is a gardener key that sign-out clears, and the garden is read back from the account.
`not_said` is storable and never written, because it is the absence of a row.

**What the gardener has already done once is a table of its own, `planting_jobs_done`.**
`0030_a_job_done_once_stays_done.sql`, keyed on the plant and the template together, written only through `set_job_done`.
The template rather than the family, because `0015` already settles that the family is derived from the template and never stored; the gate is still made on the family, in `oneTimeJobIsDone`.
It parts from `set_supply_mark` in one place: the answer is `DO NOTHING` on conflict rather than `DO UPDATE`, because a supply mark is a state the gardener can take back and this is a fact about a day that has already happened.

**What the gardener did on the day is three columns on `plantings`, not a table.**
`0031_what_the_gardener_did_on_the_day.sql` adds `last_watered_on`, `hardening_off_days_done` and `last_hardened_off_on`, written through `set_planting_watered` and `set_hardening_progress`.
Columns rather than tables, which is where this parts from the two above: a plant carries an answer per supply and per job, and both of those vocabularies grow, while a plant was last watered on one day and its run has got as far as one day.
The count and the day are one answer and a check constraint says so, because a run that has begun and records no day could count the same day twice.
**Both writes move forward and never back, and the count travels rather than an increment**: the device folds the whole answer log, so it states the settled figure, and a send that did not land leaves the account behind by nothing once the next one does.
Before them a gardener who reinstalled mid-season was asked to water everything on the first morning back and to start a fortnight of hardening off again; `garden/comes-back-after-a-reinstall.test.ts` counts the mornings a card is handed over, on the real migrations, either side of a reinstall.
They are also what deleted `apps/engine/src/read/history.ts`, which built the same three fields out of `task_status_events` and said in its own note that the day the columns landed was the day it went.

**What the shade over a bed is standing until is a fourth column, `plantings.shade_up_until`.**
`0032_what_the_shade_is_standing_until.sql`, written only through `set_planting_shade_up`.
The same argument as the three above, and one departure: it is an until rather than an on, so it is the one date on a planting that is deliberately in the future and the one write on this road with no "cannot be after today" guard.
The furthest day wins, because a spell already covered to Friday is not uncovered by a later answer about a card that only reached Wednesday.
`add_space` and `add_planting` are untouched, unlike in `0031`: shade goes up in answer to a card about a plant that already stands in a bed, so nothing can describe a planting that has some at the moment it is created.

**`push_devices` is the one per-person table the phone cannot read.**
A push token is an address rather than an identity: it belongs to an installation and not to a person, it rotates without warning, and anyone holding it can post a notification to that handset.
So it is a table keyed on the token rather than a column on `profiles`, it is written only through `register_push_device`, which takes the profile from the session, and `authenticated` is granted nothing on it at all.
`0012_purpose_time_budget_and_reach.sql` says why in full.
Deleting a token the platform has reported dead is the sending slice's job and the only way a row ever leaves.

**A bed can rest, and a resting bed is not planned for at all.**
`0039_a_bed_can_rest.sql` adds `garden_spaces.resting_since`, `rest_offered_on` and `still_tending_said_on`, written only through `set_space_resting`, `record_rest_offer` and `set_still_tending`.
`restingSpaces` in `packages/task-engine/src/resting.ts` is the one reader, and it takes the bed out before the generator and out of what the volume cap counts, so a resting bed releases nothing and spends none of the weekly budget: the gardener's hour goes to the beds they are still tending.
It is a date rather than a flag, for the reason every other one-way answer in this product is: the day is what the bed's own band names, and starting again clears it.
**Nothing rests a bed on a gardener who is still opening the app.**
`apps/app/src/garden/offer-to-rest.ts` decides the offer and `scenario-offer-to-pause.html` is the card: after four whole weeks in which every one of them handed this bed work and nothing about it was answered, the day draws a band saying what it has seen and the gardener chooses.
Five refusals and the offer is drawn only where all five hold, and two of them are worth knowing.
It is never offered on a garden of one bed, because a gardener with one bed who has stopped answering has stopped using the product rather than stopped tending a bed.
And it is refused unless every one of the four weeks really handed the bed something, because a bed nobody was asked about cannot have been ignored and a count of quiet days would fire on a February bed.
The offer names one bed at a time, in the garden's own order, because the band is one sentence.

**One thing in a bed can rest too, and it is the same act one level down.**
`0044_resting_one_container_and_coming_back.sql` adds `containers.resting_since`, written only through `set_container_resting`, and `resolvePlantings` in `packages/task-engine/src/context.ts` is the one seam: a plant standing in a resting container is dropped before a single rule runs, so the container proposes nothing, releases nothing and spends none of the week.
The captain asked for it on 25 August 2026, and what it answers is a gardener with one bed of eight containers who has finished with two of them and until now had no way to say so at all.
It carries one date and not `0039`'s three, because the other two exist so the four-week offer cannot repeat and nothing offers to rest a container.
`apps/app/src/garden/resting.ts` holds both grains and the container's own last block carries both acts, the reversible one in front of the one that cannot be undone.
`garden-containers.html` heads that block `Removing`, from the day the row under it was the only one there, so the heading is `Resting and removing` here and the change is staged rather than two headings being kept for one pair of acts.
Resting a group is deliberately not gated on the bed holding more than one, which is the one refusal the removal row beside it makes: a bed with nothing to plant in is not a bed, and a bed whose only group is resting is a bed with nothing in it to ask about.
**A bed whose every container is resting is not a resting bed**, and neither field is derived from the other.
Resting is what somebody said, which is what lets the band on a bed name a day and what makes one press undo it; a bed rested by arithmetic would carry a day nobody chose, and starting it again would leave every container still resting and the bed still silent.

**The product rests a garden nobody has come back to, and the gardener can tell which rest is which.**
`apps/app/src/garden/rest-while-away.ts` decides it and `use-rest-while-away.ts` is the edge, mounted at the app beside the season rather than on the Tasks screen, because a garden nobody plans for any more must not depend on which tab was opened first.
The trigger is `awayFor` in `apps/app/src/day/away.ts` answering `season_turned` rather than a second reading of the same absence, so the threshold is **a whole growing season** and the figure is the climate cell's own `growing_season_days` rather than a number chosen here.
`AWAY_LONG_ENOUGH_TO_REST` carries the reasoning: the product already asks at four weeks, the day already stops counting days at a season, and `season/trim.ts` has already thrown that plan's days away, so past it there is no plan being neglected because there is no plan.
It rests every bed still being tended rather than one at a time, because it writes nothing anybody reads on its own and it has seen exactly as much of each bed as of the others, and it copies none of the offer's smallest-garden refusal, because a gardener gone a whole season is not a gardener being given up on.
`garden_spaces.rested_while_away_on` is how the two rests are told apart, and it is a second write door rather than a third parameter, so who rested a bed is a property of the write path and never of what a caller claimed: `record_rest_while_away` sets both columns and refuses a bed that is already resting, and `set_space_resting` clears the mark whichever way it is answered.
`placeOfGarden` in `day/away.ts` counts a bed the product rested as one that was being tended over the absence, because reading `isResting` alone would make the welcome depend on whether that rest landed before or after the band was drawn.

**Coming back asks what happened, before anything is planned.**
`apps/app/src/garden/coming-back.ts` raises one question about one bed, drawn on the day's quiet strip under the welcome and above the offer, and answered on the drawing `ui/asked-screen.tsx` already holds with neither answer marked, because the product raised the screen and marking the answer the bed stands on would mark the product's own decision as the gardener's.
It sits under the welcome because that one is said on one morning and gone by the next while this stands until it is answered, and above every band that is likewise said once and then spent.
The mark is what ends it: `rested_while_away_on` says both that the rest was the product's and that the question is still owed, and every answer clears it, so a bed is asked about once and a gardener who never answers is asked again rather than having the product decide a second time.
**Anything the gardener does not answer stays exactly as the account holds it**, which is a property of the shape rather than a rule anybody keeps: both answers write one date on one bed and neither touches a planting.
Nothing is asked about a plant, deliberately, because `voice-is-it-finished.html` already publishes that question and raising it here would be two askings of one question in two voices.
What that leaves open is a hardy crop the account still holds as `active` through a whole absence, which is handed watering and picking cards again the moment the bed is picked back up; `packages/task-engine/src/finished.ts` is the surface that settles it and neither of its two triggers counts a season nobody was there for, so reaching that plant is a third trigger there rather than a second question here.
`docs/design-requests/2026-08-25-resting-one-thing-in-a-bed.md` stages every sentence in all three of these that the design system does not publish.

**A garden space has its own settings view behind the gear in its own bar, and what is fixed there is one sentence.**
`apps/app/src/garden/space-settings.ts` decides it, `apps/app/src/screens/space-settings-screen.tsx` draws it and `garden-space-settings.html` is the card: **anything the task generator reads to decide what to grow and when is fixed for the life of the space**, which is the captain's ruling of 24 August 2026.
Three facts answer to that and are stated rather than offered: where the bed is, whether it is under the open sky or under cover, and which way it faces.
Each carried its reason on the row until 6 September 2026, and the reasons went with every other sentence that explained the row above it: the whole screen is names and answers now, it read 39 words that day where it had read 159, and what a fixed row says instead is nothing, because a row with no chevron is already a row that opens nothing.
Everything else is changed from there, which is the sun beside it and above it, a greenhouse thermometer and vents, and the containers with their own dimensions and whether each holds its fill.
**The one answer it does not carry is the name**, because the pencil beside the title in the bed's own bar is the one way in to that, and a second way in to one answer is the third.
`0040_what_a_space_lets_you_change.sql` is the six setters behind it, in the idiom `0022` to `0025` already use.
**A read-only row is the same row with the chevron and the press taken off**, never greyed out: `text.disabled` means a control is shut, and these could never be open, so drawing them shut would say the wrong thing twice and put the reason a gardener has to read into the ink reserved for text nobody has to.
Setting up says so on the screen that asks each of them, on a band `fixedQuestionLine` in `apps/app/src/onboarding/what-is-fixed.ts` writes.
It said it twice until the captain's playtest of 5 September 2026, on a preface screen in front of question one as well, and that screen went with the rest of the words the playtest cut; `scenario-what-is-fixed.html` still draws it.
Two of the three are marked rather than three, because setting up no longer asks which way the bed faces at all, and `what-is-fixed.test.ts` holds both halves.

**The gear in the bed's own bar is the way in, and this stopped being a block on the space itself on 11 September 2026.**
The captain played the opened space that day and asked for the whole of it: "Remove the 'This space', and put all of those options into a settings view, and show a gear icon in the top right corner that opens the settings for that garden space."
`Settings` is a route on the Garden stack, wired as `SpaceSettingsRoute` in `apps/app/src/navigation.tsx` in the shape the You tab's own pushed settings screens already take, and `SETTINGS` in `garden/copy.ts` titles it only where the bed cannot be found, because the bar over the live screen carries the bed's own name.
`SETTINGS_FOR_THIS_SPACE` is what a screen reader hears about the gear, which is the whole of what that control says, because `GearIcon` stands without a word beside it.
**The title is the one door to the name**, which is the other half of the same playtest: "have the title editable by having an edit icon next to the header as well".
`EditIcon` is the bar's own `titleControl` and it opens the `Name` route `screens/naming-screen.tsx` already draws, so nothing was built for renaming and there is no row behind the gear for it.
**Both glyphs stand without a word, which is the rule they bend**: `foundations-iconography.html` allows an unlabelled glyph for back, close and camera alone, and these are the first two extensions to that list.
`docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md` stages both of them along with every other departure the move made.

**Every settings heading is one word, and that rule is kept by a test rather than remembered.**
The captain's instruction of 11 September 2026 was said about the one heading they met and meant for all of them: "The 'What I plan this bed against' is hard to read. Keep setting headers simple and concise for example 'Environment'. Do this for all settings headers going forward, even outside of the garden space."
So it is a sweep rather than a correction, and two headings moved: the first group of a bed's own settings was headed `Conditions` and is headed `Environment`, which is the captain's own word, and the list of what a bed holds was titled `What is in this bed` and is titled `Containers`, which is the name of the row that opens it.
`Contents`, `Greenhouse`, `Container` and `Size` were already one word and did not move, and neither did the four the You tab draws.
**Three headings in the whole product are more than one word and each is exempt by name**, which are `Resting and removing`, `Notifications, none delivered` and the `None delivered` the notifications view heads its own group with; see "Three headings in the whole product are more than one word" for what each of them earns it with.
`EVERY_SETTINGS_HEADING` and `MORE_THAN_ONE_WORD` in `apps/app/src/you/copy.test.ts` are that list and that exemption, and the case beside them builds the real settings surfaces, both shapes of a bed's own and a container's, and refuses any heading the list does not hold, so a group added tomorrow fails on the day it lands rather than on the day somebody notices.
`EVERY_SCREEN_TITLE` in the same file is the same three rules said about a title: it came from the city view of 11 September 2026 and it reaches outside the You tab now, holding `SETTINGS`, `CONTAINERS`, `SUN` and `RESTING` beside the tab's own four, because the captain's rule said so in as many words.

**A space carries six questions, setting up asks three of them, the Garden tab reopens every one, and the number a gardener reads is a rank rather than the question's own ordinal.**
`questionsFor` in `apps/app/src/onboarding/questions.ts` is that table and the captain's playtest of 5 September 2026 left the set of six exactly as it was: what the container is, how big it is, how much sun it gets, what is beside it, what is over it and what is in it.
It shortened six of the ten titles that table builds and dropped the containers body, and the Garden tab reopen rows read that same shorter wording, because a reopen screen is the question itself rather than a second copy of it.
What the playtest changed is who asks them, and `onboardingQuestionsFor` beside it is that narrowing: `ASKED_WHILE_SETTING_UP` cuts setting up's own container step down to question one and question two, so a raised bed answers five screens there and a pot answers three, and that run no longer differs by exposure at all because the question a place under cover was never asked is one of the four that left it.
The sun is the third setting up asks and it is asked on a step of its own, drawn by `apps/app/src/screens/onboarding/plan.tsx`, so it is outside that narrowing rather than dropped by it; the other three are reached from the bed's own settings.
`scenario-four-questions.html` and `garden-containers.html` both moved the count to five on 24 August 2026 and both put the new question last, after the questions about the light: what is in the container before anything is sown.
How much sun the bed gets took a place among those light questions on 25 August 2026, which is what moved the count to six and pushed that one to question six.
A place under cover is never asked what is above it, so its five questions carry the ordinals one, two, three, four and six, and `askedNumber` is what turns that ordinal into the rank a flow counting its own questions prints.
No screen of setting up prints one since the captain's playtest of 5 September 2026, so the flow that adds a container is the one surface left that does.
The ordinal is the question's identity, so `QUESTION_LABEL` holds one word for it wherever it is asked and the two cards can name it in their own prose.
`garden/add-container.ts` reuses the same three of those questions with the counter counting to three, so a container joining a bed is described in the words setting up describes the first one in.
**One of the six is answered by a panel rather than by a list**, which is how many of them; see "The count question is the counting panel".
**The last question takes two screens, and the second of them is a list.**
`Is anything growing in it?` is the second, built on 29 August 2026, and both screens carry ordinal six, which is what keeps the flow that adds a container reading three of three across the pair.

**A list of what is already growing is not the shortlist, and the reason the 24 August request gave for not building it does not hold.**
That request raised setting up as the hard half, on the reading that the container is described on the container step and the list is drawn from a shortlist that reads what the bed is for, which was asked two steps later.
That is true of the shortlist as it then stood and false of this list: purpose narrowed what the product **offered** and nothing else, and `struggleFor` takes `SpaceFacts`, which carries no purpose by design.
Nothing is offered here at all, because the gardener is stating a fact about their own bed rather than being recommended a crop, and a bed answered as being for food can perfectly well have a marigold standing in it: narrowing by purpose would make that fact unstateable.
So every fact the list reads is answered by the time the question is asked, and no step is renumbered.
**Setting up stopped asking it on 5 September 2026**, when the captain's playtest took both this question and the purpose question out of the flow, so the Garden tab is the one way in to it now and a bed described from then on is written with nothing standing in it; that is one row of the table in `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md`, and what it costs is that a plant already in the ground is written `planned` rather than `active` until the gardener says otherwise.
`apps/app/src/garden/already-growing.ts` is the one module both surfaces read, and it departs from setting up's own narrowing in two places, both because the plant is already in the ground.
It reads the whole curated catalogue, where `speakableIn` drops a crop the product could build no sowing job for, because a plant already growing needs no sowing job and refusing to let a gardener name a plant they are looking at would be the product hiding something it can see.
And `SETTLED_BY_BEING_IN_THE_GROUND` sets some of the struggles aside, as a total record so a struggle added to `StruggleKind` fails to compile until somebody has said which side it falls on: the ones it sets aside are about a route in rather than about the place.
**What the gardener names is written `active`, `seedling` and started today**, because they are describing a plant standing in front of them rather than choosing one to sow, and the engine's own `observe.confirm` job is what learns the real stage.
The container is divided between what is standing and what was chosen alike, so three crops in one bed are three thirds of it whether they are growing or are still a packet of seed.
It is an ordinary planting on the paths that already exist: `create_garden` writes it whole at setting up, and adding a container writes the container and then its plants through `add_container` and `add_planting`, in that order, because `plantingTarget` reads the container identity out of the ledger the container write records it in.
Every string it says is an extension, marked as one where it is written and staged in `docs/design-requests/2026-08-29-what-is-already-growing-in-it.md`.

**Every onboarding answer is a band, and the vague answer is a real one.**
The captain settled it on 25 August 2026: a gardener is never asked for a figure they cannot know, so every question offers a small set of ranges and every set carries an honest answer for somebody who does not know, which plans a real garden rather than skipping the question.
**How much sun the bed gets was the one question the product answered for itself**, writing `ASSUMED_SUN_HOURS` onto `sun_hours_estimate` on every space on every route beside a facing screen promising to correct it as things grew, with nothing anywhere that could.
It is asked now, and the boundaries are read off the catalogue rather than chosen: every crop record states `suitability.sun_hours_min` and across all thirty-five records that field takes exactly three values, four on lettuce and spinach, six on thirty-two of them and eight on celosia, so those three are the only figures a band may cut at.
`SUN_BOUNDARY` in `apps/app/src/onboarding/answers.ts` holds them, every label is built from it, and `onboarding/sun-bands.test.ts` fails the day a record is curated at a fourth figure.
**A closed band plans at its own middle and the open one at its own boundary**, because overstating the sun offers a crop that then fails in the ground while understating it moves the crop onto the struggling list, where `Grow it anyway` stands on every row.
The vague answer plans at `ASSUMED_SUN_HOURS`, which is what every garden was planned against before the question existed, and `sunHoursAnswerFor` matches an exact figure before any range so a garden written before this reads back as that answer rather than as an observation nobody made.
Hours are not a unit setting, because an hour is an hour in both systems and `hours` is deliberately absent from `unit-tokens.json`, so nothing about a sun band goes through `formatMeasurement`; `hoursPhrase` in `onboarding/copy.ts` is the one place a count of hours meets its noun, and the sun row states what it writes beside the name `Sun`; `sunRowLabel` in `garden/copy.ts` composed a sentence out of it until 6 September 2026, when the row became a name and its answer.
**The asked hours and `shade_level` are two facts and neither is a second reading of the other**: the hours are what the gardener watched, and the shade is what stands around the bed, which is what `data/enums/shade_level.yaml` defines it as.
It is changed afterwards from the space's own settings, where the run is three screens rather than two and only the first of them can mark a standing answer; `apps/app/src/garden/sun.ts` says why the other two cannot.
It needed no migration: `set_space_sun` in `0040_what_a_space_lets_you_change.sql` has written both columns since the settings screen was built, and `create_garden` and `add_space` have carried the column since `0017` and `0021`.
Every string it adds is an extension to the design system, marked as one where it is written and staged in `docs/design-requests/2026-08-25-how-much-sun-does-it-get.md`, because no card draws this question at all.

**A container has its own settings too, one level under the bed's, and `garden-containers.html` draws both screens.**
`apps/app/src/garden/containers.ts` decides them: `containerList` is what a bed holds, one row per group with the outlined control at its foot, and `containerScreen` is one group in four blocks.
What it is holds the kind, which is stated and not offered for the same argument the bed's three fixed rows make and, since 6 September 2026, says no more than that, then how many there are and what the gardener calls them; how big each one is holds one row per dimension the container was really asked for, so a pot has one and a bed has three, with the volume stated under them since 11 September 2026; what is in them holds whether it already holds its fill and a statement of what is growing; and removing holds one row.
`containerAsk` reopens any of those five answers as the step-3 question it came from with the counter off and the standing band marked, which is the shape the sun row already takes, and `ContainerAnswerRoute` is the one writer of all five.
**The volume is stated and never asked**, because `bedVolumeLitres` is the length by the width by the depth, so the figure follows from three answers the gardener has already given and there is nothing a fourth question could correct; it is the row the fixed `Kind` row already is, and a pot and a bag state none at all because neither states a volume a box divides out of.
**The last group in a bed cannot be taken out and the row says so rather than disappearing**, because a garden space with nothing to plant in is not a space and deleting the bed is what a gardener who wants that wants; `archive_container` refuses it on the account as well, so the device and the database agree.

**A plant goes into a container the gardener chose, and there are two doors to that and two to describing one.**
The captain's playtest of 11 September 2026: "There is no way to add a container to a garden space, so when we add a plant, it just goes into a garden space, but the AI will never know what it is planted in."
The first half was reachability rather than a missing flow, because `AddContainer` existed and was three presses behind a screen nobody looking at a bed would open in order to plant something; the bed's own view carries `ADD_A_CONTAINER` under the plant control now, in the same wording the list one level up already draws at its own foot, and the list keeps its own.
The second half had never been built: a plant went into the bed, `containerForCrop` chose per crop, and nothing on any screen named the choice or let the gardener make it.
`ContainerScreen` carries `ADD_A_PLANT` at its foot, which is an act rather than an answer and so is placed where the list one level up places its own, and `AddPlanting` takes an optional `containerId` beside the space it already took.
**A chosen container narrows the list as well as taking the write**, through `factsForSpace`, because recommending a crop the write is about to refuse would be the product arguing with itself: the flow opened from a bed reads every container in it and the flow opened from a container reads that one.
**A chosen container is never refused at the write**, so that flow leaves nothing out at all and `unplaced` comes back empty from it: the gardener chose the container and then chose the crop off a list that told them how it would go, and the product suggests rather than gates.
**Several crops ticked into one chosen container share it**, which is `plantingsFor`'s own arrivals-per-container counting said about one container rather than about whichever container each crop landed in.
`plantingsFor` takes one input object rather than a run of positional arguments because the chosen container is the sixth thing it would otherwise take in a row, and `AddPlantingRoute` resolves the identifier to three states, where a container the space no longer holds draws `MissingAnswerScreen` rather than silently planting into the bed at large.
**Which plant is in which container was already drawn and was invisible**, because `containerNameUnder` has filled `PlantRow.where` since the plant list was built and onboarding writes exactly one container per space; the door above is what makes a bed hold two, and the row still names one only at `CONTAINERS_WORTH_NAMING`, for the reason the season sheet names a space only in a garden of more than one.
`docs/design-requests/2026-09-11-a-container-you-can-add-a-plant-to.md` stages all three departures from `garden-containers.html` and `garden-plot.html`.

**There are three doors into a bigger garden and every one of them asks the plan before it opens.**
`heldFromAddingASpace`, `heldFromAddingAContainer` and `heldFromAddingAPlant` in `apps/app/src/entitlement/caps.ts`, each read by its own route before the flow is built, because a refusal at the door is honest and a refusal after the questions have been answered is not.
Each asks about exactly what its flow spends: adding a space asks all three, because a space is described with containers and plants in it; adding a container asks the containers ceiling alone, because the bed already exists and the container is described empty; adding a plant asks the plantings ceiling alone.
Adding a container asked nothing at all until 25 August 2026, so a gardener whose plan held no more was walked through three questions and had the container written anyway.
`ui/container-room.tsx` is the one drawing of the note over a bounded count question, and since the question became the counting panel on the same day it is drawn inside `ui/count-answer.tsx` rather than by either screen, so a surface earns the note by drawing the question rather than by remembering to draw it alongside.
It reads `countIsCapped` rather than counting how many answers a list lost, because a panel has no list to shorten and what a ceiling does to it is shut the increment.
**The count row on a container's own settings is deliberately not narrowed**, because a cap in this product stops a garden growing and never takes anything away, so the standing count has to stay answerable and the note over it would have to say something the design system does not publish; `docs/design-requests/2026-08-25-a-container-a-plan-does-not-hold.md` is that question.
None of it fires today, because `MVP_ALLOWANCES` meters none of the three counts.

**Taking something out is `0037_before_something_is_gone.sql`, and only the account is really deleted.**
A garden space and a container are archived, a planting is written `removed`, and the row stays where it was, because that mark is the account's memory of what went: `garden/read-garden.ts` asks for live spaces and live containers, `garden/restore.ts` drops a `removed` planting, and `apps/engine/src/read/space.ts` skips an archived container, so a bed does not come back on the next handset.
`containers.archived_at` is the column that migration adds; the other three questions were already answerable.
Four functions, each `SECURITY DEFINER` with a pinned `search_path` and each granted to `authenticated` alone: `archive_garden_space`, `archive_container`, `remove_planting`, and `purge_profile`, which `0006_grants_and_rls.sql` had written, revoked from `PUBLIC` and never granted to anybody, so nothing could call it.
`archive_container` writes the plants standing in it out in the same statement and refuses the last live container in a space by name, because a space with nothing to plant in is a space the flows that add a plant cannot use.
**`purge_profile` is the one act in the product that deletes anything**, and what it deletes is the `profiles` row and everything that hangs off it, the three append-only logs included, which is what lifting `trellis.allow_purge` is for.
**It does not delete the auth user and no migration can**, because no migration here creates or references `auth.users`: the sign-in identity is the platform's, and taking it away needs the admin API and the secret key.
So a deletion is two writes, and `apps/engine` makes the second; see "Taking a sign-in identity away" below.
`packages/db/src/probes.ts` proves the whole account leaves and that nobody else's garden moves, and it proves it by measuring rather than by naming tables; see "Nothing left behind is measured".
The device is only let go of once both writes land, and the session is ended after them rather than before, because ending it first would leave a gardener on the sign-in screen with an account still standing.
The device drops the thing outright rather than drawing it in some spent state, which is `apps/app/src/removal/gone.ts` and is what makes the confirmation's own promise true: the surface the thing was on is the receipt.

**Every write into an existing garden resolves the account's own identity first, and the removal road is the one that did not.**
The phone mints `space-<epoch>` for a bed and its own identifiers for everything under it, Postgres mints uuids, and `mintedForSpace` in `apps/app/src/garden/space-identity.ts` is the one place a write turns the first into the second: the ledger, then the read that recognises the bed, then what it learned written down.
`removal/post-removal.ts` sent the device's own identifier straight into `archive_garden_space`, `archive_container` and `remove_planting`, each of which is declared to take a `uuid`, so Postgres refused at the cast with `22P02` before any ownership guard was reached, `answered()` read that as a failure, and the confirmation drew the failure card over a bed standing exactly where it had been.
It is one fault rather than three, and deleting an account was never reachable by it, because `purge_profile` reads the profile off the session rather than off the device.
**What hid it is that a garden read back from the account already carries the account's own identifiers**, so a handset that had reinstalled deleted perfectly well and a handset that had set its garden up on itself could delete nothing at all.
`apps/app/src/removal/taking-something-out-reaches-the-account.test.ts` drives all three kinds against the real migrations, and its last case is the instrument's own guard: the device's own identifier put to `archive_garden_space` has to come back refused, or every case above it would pass over an app that cannot delete anything.
`apps/app/src/garden/account-probe.test-helper.ts` is where those calls are made and says the same thing where somebody adding a shim will read it, because one `$1::uuid` written there would make the whole file green over the defect it was written for.
**Every other `rpc` call in `apps/app/src` was swept on 6 September 2026 and none of them is in that state**: `publish-edit.ts`, `publish-planting.ts` and `publish-container.ts` all resolve through `mintedForSpace`, every profile-scoped write reads the session, `create_garden` and `add_space` mint rather than resolve, and `set_task_status` is gated off for a season the device replayed.

**A gardener's only garden space cannot be taken out, and the device is the only thing that refuses it.**
`archive_container` refuses the last live container in a space by name and `archive_garden_space` refuses nothing of the kind, so on a handset carrying the account's own identifiers that act really would have taken the gardener's last live space: a read that finds no space at all is a gardener the app walks through setting up again, over an account that still holds their diary.
`theLastBedStays` in `apps/app/src/removal/write.ts` stops it before the write, reading the one `isTheOnlySpace` judgement `withoutRemoved` and the failure card's own sentence already read.
**The asymmetry in the migrations is reported rather than migrated here**, because firstmate runs migrations and only on the captain's word; what a migration would add is `archive_garden_space` refusing the last live space of a profile the way `archive_container` refuses the last live container of a space.

**A container is added and taken out mid-season, and what follows from it is the product's job rather than the gardener's.**
The captain settled it on 25 August 2026, section 12 of `data/trellis-captain-decisions/2026-08-24-mvp-scope-and-garden-spaces.md`.
Both ends already wrote the garden and rebuilt the plan around it; what did not settle was the past.
`rebuiltSeason` keeps every day behind today exactly as it was, and `releasedBy` hands each of those cards to every day its own window covers, so a card for a bed that had gone stayed on the day screen and went on spending the gardener's week through `releasedInTheWeekBefore`.
`withoutWorkForWhatIsGone` in `apps/app/src/season/replan.ts` is that settling, and it runs before either reading of the past is taken, because `before` is what goes back into the stored plan and `carried` is what the replay counts as work already handed over.
It takes out a card whose space or whose plant the garden no longer holds, and never one the gardener has answered, for the reason `withoutTheCardsTakenBack` gives beside it: the diary is written from the cards on the days behind today, so dropping an answered one takes the record of real work off the book for good.
The container is deliberately not one of the two identities it reads, because a container that goes takes its plants with it in `withoutContainer` and in `archive_container` alike, so the plant is the finer question and answering it answers both.
It runs on every rebuild rather than on a removal alone, so no later cause of a smaller garden has to remember to ask.
Measured on the seeded garden on 25 August 2026: taking the grow bags out on the fourth day left `observe.confirm.harvest` and `prune.pinch.side_shoots` naming _grow bags by the fence_ on the day screen, and the week from that day held 7 jobs where it had held 8 with the bed still standing, and holds 10 now.

**A container arriving settles by offering nothing, and that is the honest answer rather than a gap.**
`garden/add-container.ts` describes a container with nothing in it, and `mediumNeedFor` raises the fill job only for a container that has a plant planned in it, so the rebuild that follows an arrival raises no job at all.
The plant put in afterwards is what brings the container into the plan, through the flow that adds one, and `plantCountFor` reads that plant's count off the container's own dimensions and the crop's published spacing at the moment it is created.
Its `sharing` is the crops in that one container, so a bed arriving or leaving never moves the derived count of a plant standing somewhere else.

**A container that goes takes its plants with it, and the device has to reach the same garden the account does.**
`archive_container` writes out the plants that had not already finished, which is what its own `status NOT IN ('harvested','failed','removed')` says, so a picked plant keeps the record of having been picked and comes back still naming a container the read has left out.
`gardenSpaceSchema` refuses a planting whose container is not in its space, so the whole restore answered `out-of-reach` and the gardener met the garden-out-of-reach screen with a garden standing perfectly well behind it.
`withoutWhatIsGone` in `apps/app/src/garden/restore.ts` reads a plant against its container now, as `withoutContainer` already did, rather than against its status alone.

**The last thing in a bed to plant in cannot go, and three places say so.**
`archive_container` refuses it by name, the row on the container's own settings screen keeps its place and says the reason and the way out rather than disappearing, and `isTheOnlyContainer` in `apps/app/src/removal/gone.ts` is the same rule at the point the season is written, in the shape `isTheOnlySpace` beside it already takes.
`garden/containers.ts` reads that one judgement rather than counting the bed again, because three counts of one bed is three places for them to disagree about it.
`apps/app/src/season/a-container-changes-mid-season.test.ts` walks the whole of it over the real fold and the real rebuild, and `garden/comes-back-after-a-reinstall.test.ts` walks the account half against the real migrations.

**Nothing left behind is measured, because a probe that names fourteen tables proves nothing about the fifteenth.**
`packages/db/src/left-behind.ts` names no table at all.
It reads every foreign key the migrations declared, walks out from the gardener's own `profiles` row following every edge except the ones the schema writes `ON DELETE SET NULL`, collects each reached row's own identifier, and after the purge asks every uuid column in `public` whether it still holds one.
`SET NULL` is the schema saying in as many words that the child may outlive its parent, so what is allowed to survive is found the same way and compared against one short written list, which is `OUTLIVES_A_GARDENER` in `probes.ts` and holds `agent_runs` alone.
The sweep is over every uuid column rather than over the tables the walk reached, which is the half a list of tables can never do: a column carrying a gardener's identifier with no foreign key on it is unreachable from the graph and is exactly what the after-sweep sees.
`packages/db/src/left-behind.test.ts` is what proves the instrument bites, over a schema built to be wrong in each of those ways, because finding nothing in the real migrations is also what an instrument measuring nothing would report.
`0043_what_a_deleted_account_leaves_behind.sql` is what that measurement found: `crop_corrections.profile_id` was `ON DELETE SET NULL`, which is a row of a gardener's own words outliving them, and it is `ON DELETE CASCADE` now.

**Taking a sign-in identity away is `apps/engine`, and it is there because of the credential rather than because of the schema.**
Deleting an auth user needs Supabase's admin API and the secret key, which plan section 11.4 keeps out of the app bundle, and the same argument covers a credential that can delete any user at all.
`packages/domain/src/identity.ts` is the one contract both ends read, so neither half writes the route or the answer shape twice, and `apps/engine/src/identity/` is the route: `remove.ts` is the rule with no Supabase in it, `steps.ts` is the wiring, and `handler.ts` is the Vercel function behind `api/identity.js`.
**It refuses while a profile is still there**, which is what makes the ordering a property rather than a convention: the caller is read from their own token, the product is asked whether it still holds a profile for them, and only then is the identity taken.
So an identity can never be deleted out from under a garden nobody could then reach or delete.
The engine now bundles two routes rather than one, and `apps/engine/build.ts` holds both.

**A deletion that got half way says so once, and never asks for a second press.**
`apps/app/src/removal/write.ts` runs the four steps in the one order that leaves nothing behind: purge, identity, leave the sentence, hand the departure over.
The departure is the session, this handset and the sentence about it, and it is one call rather than three because `performSignOut` owns all three; see "One owner for the departure" below.
A purge that was refused is the one state a retry is honest about, because nothing has been written and everything the gardener had is exactly as it was, so that one stops with the failure card over the control that is the retry.
**An identity that stayed does not stop the act, and that is the change of 3 September 2026.**
It did until that day, over a card offering another press, and the captain met the one build on which that press could never work: `EXPO_PUBLIC_ENGINE_URL` is optional, it reached the build environments on 3 September 2026 and not before, so an app installed earlier carries no engine address and the call answers without a request leaving the phone.
The retry was the wrong shape whichever build it ran on, though, because by then the purge has landed: the account _Keep my account_ names no longer exists, and a second press asks the engine with a session belonging to nobody.
So the act finishes, and what is still standing is left for the screen the gardener lands on, through `sign-in/landing-note.ts`, where the sign-in screen says it on its band in place of the provider line.
That is `sign-out.ts`'s own line drawn one act along, and it is worth knowing in that shape: a failure is something the gardener can put right and carries the control that puts it right, and a note is something they cannot and carries none.
**The sentence is left before the session ends, and that ordering is the whole of whether it is ever read.**
It travelled back on the outcome and was recorded once the act had resolved until 4 September 2026, which is too late by three calls: `supabase.auth.signOut` tells its subscribers before it resolves, so `useSession` has already answered null, the sign-in screen has already mounted and `app.tsx` has already taken whatever was waiting, and what the act then left sat in module state for whichever sign-in screen mounted next.
It is a `leaveNote` call on `RemovalSteps` now, wired in `removal/post-removal.ts` and made between the identity call and the sign-out, which is the last moment the screen it is for has not been drawn yet; `removal/write.test.ts` and `screens/removal-screen.test.tsx` each read that order off the calls rather than off the value.
The sign-out was the same defect one act along and it is the same fix: `performSignOut` takes the pair of calls that leave a sentence and take one back, clears the cached Google account first because that is what makes the sentence knowable, and leaves it in front of its own session call, so after 4 September 2026 there is no `recordLandingNote` call anywhere in the app that runs after a session has ended.
A session that then refused takes that sentence back rather than emptying the band, because the gardener is still on the screen they pressed from and the retry clears the cached account before it tries the session again; taking back what this run is holding the band for, rather than emptying the band, is what leaves a removal note left in front of it untouched.
**One act can leave more than one sentence, and `sign-in/landing-note.ts` is the one place that says which is said.**
It is several calls and each can fail on its own, so a deletion that could not take the sign-in identity away leaves its sentence and the sign-out that runs after it may have one of its own about this handset.
A later act with nothing to say clears nothing, which is the rule that was wrong, because the sign-out inside the deletion resolves with nothing to say and so wiped the sentence the deletion had just left; and a sentence already waiting stands, because it was left by the earliest thing that could not be finished and names the deepest fact still standing, while a later one is about this handset alone.
The loser is written to `apps/app/src/log.ts` rather than dropped, and nothing survives the screen the act lands on, because `takeLandingNote` clears as it reads and the sign-in screen calls it once at mount.
**What a sentence already waiting does not do is outlive the act that left it**, which is the second half of that rule and was missing until 4 September 2026: an act that could not end its session at all mounts no sign-in screen, so nothing took its sentence and it went on outranking every later act's for the life of the process, which made the log line naming a loser untrue.
`clearLandingNote` empties the band the moment a session is established, at the seam that already observes one arriving, which is `apps/app/src/use-session.ts`; only an arrival clears, because a token refreshing in the seconds after an act left its sentence would otherwise wipe it.
**The departure may not stop the act**, so it is guarded: by the time it runs the purge has landed, and a rejection thrown out of it would leave the confirmation screen drawn as working for ever with no way off it and an account that no longer exists behind it.
**Guarding it is not enough on its own, because a call that never settles is not a rejection**, so the wait on the sign-out is bounded as well, at the `RemovalSteps` seam in `removal/post-removal.ts` and by the same ten seconds that file already spends on its four writes.
`withinTheWaitBudget` in `apps/app/src/removal/budget.ts` is that bound, and it is a bound on waiting rather than a cancellation: `performSignOut` reaches two native calls and neither of them takes a signal, so there is nothing to abort and the only thing left to bound is how long the act stands still for it.
Bounding the pair at the seam rather than either call inside it covers both of them at once and keeps `sign-out.ts` and `removal/write.ts` taking their calls as arguments, which is this branch's own rule.
**The same budget is spent on the Account screen's own sign-out, which is not a removal at all.**
`google-auth.ts` builds the bounded call once beside the unbounded one, and `removal/post-removal.ts` and `navigation.tsx` both take that one export, because the two native calls underneath are the same two and a control saying it is working with no way off it is the same thing wherever it is drawn.
So the helper sits under `removal/` and serves a path that is not one, which is a name that has outgrown its directory rather than a rule about where the budget may be spent.
**The bound belongs to that module rather than to either caller, and that is what keeps a sign-out mid-flight photographable.**
`metro.config.js` swaps `google-auth.harness.ts` in for the whole module under the visual harness, so a bound built inside it is swapped along with the call it wraps and the harness's own stand-in is outside the budget by construction rather than by a carve-out in shipped code.
**What a wait that ran out shows the gardener differs by screen, because what stands behind them differs**: the confirmation has already purged the account, so it closes and the reason goes to the log, while the Account screen gives its control back to a gardener who still has an account, and the next press is the honest retry.
Neither draws a failure card for it, because `SIGN_OUT_NOT_ANSWERED` is a maintainer line and nothing has failed.
The Account screen is where the two are told apart, and it tells them apart by comparing against that module's own exported constant rather than against a second copy of the words, because a session that really refused still draws the ruled card there while a wait that ran out draws nothing at all.
The confirmation makes no such comparison and needs none: by the time it reads an answer the purge has landed and neither outcome reaches a surface, so `handOverTheDeparture` carries whichever reason came back and `use-removal.ts` writes each of them to the log alike.
A session that really refused is untouched by any of it and still says so on the ruled card, which is the line `sign-out.ts` already draws between a failure the gardener can put right and a note they cannot.
**The ordering above is unchanged and the bound is placed where it cannot move it**: the sentence is still left before the session ends, and a sign-out that lands after the wait ran out really does end the session, so `useSession` answers null, `Root` swaps to the sign-in screen in the ordinary way, and the sentence that screen says is still the right one.
**A wait that ran out is an unfinished thing rather than a failure**, because by then the purge has landed, so the act finishes exactly as it does when the identity call is refused: the reason joins `deleteAccount`'s own `unfinished` list, `use-removal.ts` writes it to `apps/app/src/log.ts`, and the confirmation releases through `setWorking(false)` and `onDone`, which is what puts the way back and the phone's own back gesture live again.
**What that leaves open is named rather than worked around, and it is named in one place**: `withinTheWaitBudget`'s own docblock in `apps/app/src/removal/budget.ts` says what a bound on waiting leaves standing on each path, because that is where the property it all follows from is written down and a second copy here is a second thing to go stale.
**What that costs is stated rather than hidden**: an engine failure a second press really would have cleared now leaves a sign-in identity standing with no profile behind it, which no gardener-facing path can reach, so it is a maintainer sweep on the engine's side rather than a control on this screen.
**One owner for the departure, and one rule about what may be forgotten. Settled on 5 September 2026.**
Ending the session, letting this handset go and the sentence about it are one act with one owner, which is `performSignOut` in `apps/app/src/sign-out.ts`, and its docblock states the order as four numbered steps rather than leaving it to be read off two sibling `try` blocks.
The rule is the fourth of them: **nothing of the gardener's is let go of while the session that reaches it is still held.**
`removal/write.ts` hands the whole departure over through one `EndSessionCall` and adds nothing after it.
It ran a `forgetGardener` of its own until that day, unconditionally once the purge had landed and wired in `post-removal.ts`, so there were two owners and two rules and they disagreed about the one case that matters.
**A wait that ran out has not released the session**, because the budget bounds waiting and cancels nothing: auth-js 2.112.2 awaits `admin.signOut` before `_removeSession`, so a sign-out that exhausts the ten seconds leaves the session live while the released act cleared every gardener key.
The app then read no season off the device and no spaces off the purged account, so it drew the setting-up screen over a garden that had just been deleted; the window closed when the access token expired and the refresh was refused, and auth-js removed the session itself.
A gardener who deletes their account has to reach the sign-in screen.
**The gate is read where the session answers and never where the caller gave up**, so the budget cannot reorder it: `performSignOut` goes on running underneath the act that has already finished, and the keys go when the sign-out really lands.
**Where they stay, what protects the next gardener is `settleHandset` in `garden/claim.ts`**, which is keyed on the auth user id and clears a garden another gardener claimed.
What that leaves open is stated rather than worked around: a purge that landed, an identity deletion that was refused, a session that never answered and then the same gardener signing back in leaves `settleHandset` answering `kept`, and that identity-refused arm is already recorded above as a maintainer sweep on the engine's side.
**A sentence belongs to the run that left it, and `openLandingNote` is what says so.**
The band is one module-scope slot and `withdrawLandingNote` compared against it by value, so two runs of one sign-out could not be told apart: the budget gives the control back while the first run is still inside a native call that takes no signal, a second press starts a second run, both owe the same sentence, and the second run took back what the first was still holding the band for, so the sign-in screen drew nothing at all.
A double press is not the cause and never was, because `OutlineButton` passes `disabled={working}` to its own Pressable, so a re-entrancy guard on the control would change nothing.
`openLandingNote()` mints a handle per call, `google-auth.ts` opens one per sign-out, and `LandingNote.takeBack` clears the band only where this run is the one holding it.
`apps/app/src/a-sign-out-that-never-answers.test.ts` drives both defects end to end, over the real budget, the real rule and the real key registry.

**Whatever the analytics service knows a person by must not be derivable from anything a deletion removes.**
The captain's ruling of 25 August 2026 keeps the analytics record, outside the product database, and that is only compatible with "there should be no way to restore it after" if the surviving record cannot be joined back to the person.
So that identifier is minted independently rather than taken from `auth.uid()`, from `profiles.id` or from a hash of either, and it carries no personal data.
`packages/domain/src/identity.ts` states it where both ends read it, and `apps/app/src/analytics/installation.ts` is what satisfies it: an id drawn once on the handset, derived from nothing, kept under a handset key, so neither `purge_profile` nor the sign-out's own clearing can reach it or anything it could be joined through.

**A garden enters the database whole, through `create_garden`, or not at all.**
`0017_garden_creation.sql` takes one `jsonb` document and writes the climate cell, the location, the space, its greenhouse profile, its containers and its plantings in one transaction, because a garden written in pieces can be written in half by a phone that loses signal.
`@trellis/db/garden` builds that document and is the one mapping from a `GardenSpace` to the columns: `tools/dev-garden` maps a committed fixture through the same module, so the shape a phone writes and the shape a fixture writes cannot drift.
A planting names its crop by slug and its container by the name the same document gave it, and the function resolves both, so a client never sends a crop id or a published version.
The cell is written `ON CONFLICT DO NOTHING`, which is a security property: two gardeners a mile apart share a cell, and the first measurement of one stands.
It is deliberately not idempotent, so nothing retries it: a garden carries no identity before the call, and a request that timed out may well have landed.

**A garden could never change after onboarding, and `add_planting` is the second write.**
`0018_add_planting.sql` puts one planting into a space and a container that already exist, and it is the only other door into `plantings`.
It takes one `jsonb` document for the reason `create_garden` does: `@trellis/db/garden` already builds a planting's columns from the same domain planting and the same curated crop record, and a parameter list here would be a second mapping of that shape to keep in step.
Ownership is checked here and not only in the app, because `SECURITY DEFINER` bypasses the read policies `0006` wrote: the space is found by its identifier and the caller's profile in one predicate, and an identifier naming somebody else's space is refused in the same words one naming nothing gets, so a caller cannot enumerate other gardeners' spaces.
The container is then found by its identifier and that space, which is the only thing making a planting's two columns agree.
It writes no `planting_stage_events` row and moves nothing, because each of those is a surface nobody has drawn.

**The phone calls it, and what makes that possible is that `create_garden` hands back the identities it minted.**
`0019_garden_identities.sql` changes its answer from the space's identifier alone to `{"space": ..., "containers": {<key>: ...}}`, each container under the name the caller's own document gave it, because `add_planting` needs both columns and nothing on the device could name the second.
Postgres gives no route to changing a function's return type but dropping and recreating it; nothing holding data is touched, and no caller ever read the old value.
`apps/app/src/garden/identities.ts` is the ledger those identities are kept in, under a device key of its own, and `garden/publish-planting.ts` is the write: the device copy first and the database after, never retried, for the same reason `create_garden` is never retried.
`garden/space-identity.ts` is the one place a space is turned into the row the account holds, ledger first and a read second, and every write into an existing garden begins there.

**A plant is named too, and that is what lets a count be changed on one.**
`0022_changing_a_bed_and_its_plants.sql` adds each planting to the answer, keyed by a `key` the document gives it exactly as a container already is, and `add_planting` already returned the row it wrote.
A planting that carries no key is written and simply not named, unlike a container, which is refused: a container key is what a planting in the same document names its container by, so a document without one is unwritable, while a planting without one leaves only that planting unaddressable.
`garden/publish-planting.ts` writes down what each plant it sent turned out to be called, because that is the only moment it is ever said.
`link-space.ts` deliberately guesses at none of them: it recognises a space by four columns nothing in the app can change, and a planting has no such set, since the count and the stage are both columns the gardener's own answers change.

**Every answer about a garden that can be changed after it is written reaches the account, and how many of them there are is not written down here.**
`apps/app/src/garden/edits.ts` holds the union and `garden/post-edit.ts` names the calls; the four below are the first of them, `0025_what_a_gardener_calls_a_bed.sql` adds the two naming setters, `0026_what_a_plant_looks_like.sql` adds `advance_planting_stage`, `0028_what_the_gardener_already_has.sql` adds `set_supply_mark`, `0029_a_planting_can_end.sql` adds `end_planting`, `0030_a_job_done_once_stays_done.sql` adds `set_job_done`, `0031_what_the_gardener_did_on_the_day.sql` adds two more, `0032_what_the_shade_is_standing_until.sql` adds the day the shade stands until, `0036_whether_a_container_is_already_filled.sql` adds whether a container holds its fill, `0039_a_bed_can_rest.sql` adds the three about resting, `0040_what_a_space_lets_you_change.sql` adds the six behind the settings screen and `0042_a_plant_can_move.sql` adds the container a plant stands in.
**The union is a shape rather than a count**: `publish-edit.ts` splits it into what is about the bed, what is about one thing in the bed and what is about one plant, and each of the three is a table keyed on the kind, so a new answer with no entry fails to compile rather than falling through a switch.
This sentence said twenty-five until 11 September 2026, when the purpose edit left with the row that wrote it and the union went from twenty-seven arms to twenty-six, so the written figure had been two behind for long enough that nobody could say when it stopped being true, and nothing anywhere failed while the two disagreed.
It is not written as a number now, which is this file's own rule about a count said about itself.
`0022_changing_a_bed_and_its_plants.sql` holds `set_space_purpose` and `set_planting_quantity`: what a bed is for, and how many plants stand in one group.
**`set_space_purpose` has had no caller in the app since 11 September 2026**, and the function, the column and every row already written are exactly where they were; see "A garden space's purpose is a column nothing in the app fills or reads".
`0023_a_seed_in_the_ground.sql` holds `set_planting_sown`, which is the seed going in: the status and the two dates, and no stage, because the row is already parked on the first stage of its own spine and a stage parameter would let a caller claim a plant is fruiting.
It is the first of two that had to be made idempotent rather than being so by nature: only a `planned` planting moves, so a phone that was out of signal can send again and a plant that has grown past `sown` is never pulled back to it.
`advance_planting_stage` is the second, and it is idempotent the same way: it answers a claim at or behind where the plant already stands without writing a row, and it refuses a plant the account still holds as only chosen, which leaves the answer owed until the sowing beside it lands.
That is why `plantOwes` orders the two sown before stage: a refusal stops the whole run, so the account never sees a stage for a plant it still holds as `planned`.
`0024_how_a_planting_was_started.sql` holds `set_planting_raised_under_cover`, which is where that seed went, and it refuses a null for the reason `set_space_purpose` refuses one: null is what the column already holds for a plant nobody has told, so a request carrying one would be the app un-answering a question on the gardener's behalf.
Each takes parameters rather than a `jsonb` document, because none of them maps a shape `@trellis/db/garden` already builds and there is nothing that could drift; that is the form `set_digest_preference` already takes.
Ownership is checked the way `add_planting` checks it, in one predicate, and a planting is reached through the space that holds it because it carries no profile of its own; every one of the eight refuses a bed the gardener has put behind them, and every one refuses a row that is not theirs in the same words a row that does not exist gets.
`apps/app/src/garden/edits.ts` decides what the account has not heard, `garden/publish-edit.ts` is the write and `garden/use-edits.ts` is the wiring, mounted once in `app.tsx` beside the catch-up.
The season is the trigger for all four, so the seed needs no wiring of its own: `season/use-sown.ts` puts it in the ground on the Tasks screen and this reads the season it left behind.
The settled answer travels rather than the press, so five changes to one count are one send; runs are queued one at a time, because two changes to one garden have to land in the order they were made.
A value that appeared owes nothing, because a bed or a plant that has just been added was written whole by the flow that added it.
Where a seed went is the one answer that appears on a row the account already holds, so `isKnownPlanting` tells that apart from a plant nothing has been said about and `coversOfUnseenPlants` is what stops it being marked as sent without being sent.
One answer is one attempt, and the app's own clock buys a second one when the day turns over or the app comes back, which is the trigger the catch-up and the forecast refresh already use.

**A garden written before that answer existed is caught up by asking, once.**
`apps/app/src/garden/link-space.ts` reads the spaces the gardener owns and recognises the one in hand by its name, its exposure, its placement and the climate cell its place sits in: all four were put in the row by the phone itself and none of them can be changed afterwards.
Where two rows answer to that description, neither is taken and the plant stays on the device, because guessing which of two beds a plant belongs in would be the product inventing a fact about the garden.
It runs only for a space the ledger cannot name and it writes down what it learns, so it is a catching-up rather than how identities are learned.

**A garden that never reached the account at all is caught up too, and the safety property is the read before the write.**
`apps/app/src/garden/catch-up.ts`, triggered by `garden/use-catch-up.ts` off the app's own clock, which is re-read when the day turns over and when the app comes back to the gardener's hand.
It is not a retry: it asks the account which spaces the gardener owns, hands over only a space no row answers to, links a space one row does answer to, and leaves alone a space two rows answer to, because writing then would make a third.
A run hands over one place and as many beds as the handset holds, because the place a run mints for its first bed is not in the ledger the run opened with and every bed after it has to join that one rather than mint another.
A row another space is already known by is taken out of what may be recognised, and two spaces on one handset that answer to the same description are both left alone, for the same reason `link-space.ts` refuses two rows.
**Every act that can mint a garden takes its turn through `garden/minting.ts`**, setting up's own write included, because the catch-up's trigger fires while that write is still in the air and a read that misses it would mint a second garden.
`garden/catch-up.test.ts` drives every one of those cases and `garden/reaches-the-account-later.test.ts` drives the whole path against the real migrations.

**The climate cell the phone measured is kept, and a late write sends it rather than measuring again.**
`apps/app/src/garden/measured-cells.ts` under a device key of its own, written where a cell is derived at setting up and where one is read back by a restore.
`climate_cells` records what the archive said and the season keeps the guarded reading, so the season's own cell is not a measurement and must never be written as one.
Re-deriving instead is not the same measurement either: `climateNormalWindow` takes its thirty years from the year it is called in, so a fresh read on the other side of a new year answers with different frost dates, and the account would then disagree with the plan the gardener is looking at.
A handset with no measurement recorded sends no garden at all rather than a guess, which is why adding a second space reads the store instead of sending the cell `onboarding/carry-over.ts` handed it.

**A garden comes back after a reinstall, and the device is asked before the database is.**
`apps/app/src/garden/restore.ts` is the read and `garden/read-garden.ts` is the Supabase edge; `garden/use-restore.ts` is the wiring and runs only where the device holds no season, which is `readIsWanted` and is the whole of the rule that stops one garden becoming two.
Everything is read out of the gardener's own rows and nothing is invented: the spaces, their places, their containers and their plants, the greenhouse profile of a space under glass, the measured cell and the week they said they have, then the same engine setting up runs, against a fresh forecast for the place those rows name.
After a read the ledger maps each row to itself, so a plant added to a garden this phone never set up reaches the database through the ledger that already existed rather than through a second mapping.

**Three answers, and the difference between two of them is the point.**
No space at all means the gardener has no garden and setting up is where they belong; a read that failed means nothing is known, and `screens/garden-out-of-reach-screen.tsx` stands where setting up would rather than either of the other two pretending.
**A read that failed must never look like an empty garden**, so rows that exist and will not parse are out of reach too, and nothing about a failed read is stored on the device or on the account.
Its reason goes to `apps/app/src/log.ts` and nowhere else, which is the only record of why a garden could not be read back, because the screen says which kind of failure it was and never the reason itself.
`apps/app/src/garden/comes-back-after-a-reinstall.test.ts` drives all of it against the real migrations, and `pnpm db:verify` holds the read policies behind it.

**A read that failed says which of six ways it failed, and a gardener is told one of four things about it.**
`apps/app/src/garden/read-failure.ts` is the whole of that, in `missing-answer.ts`'s own shape: a list is the declaration, the union is read off it, and every table is a `Record` over it, so a fault added to the list is a compile failure until somebody has said which case it reads as.
The faults are `never_delivered`, `refused`, `not_ready`, `unreadable`, `nothing_there` and `no_forecast`, each claimed at the point it happens rather than parsed back out of a message, and `restore.ts` is where every one of them is raised.
**The two transport causes are still one fault**: a dropped request and one that ran out of time both come back from this client at status 0 with an empty code, since `PostgrestBuilder` catches both and answers a reply of its own, so declaring two would be declaring a fault nothing can produce.
`not_ready` is not those two splitting back apart; it is a reply the database wrote which names no reason this read cannot be made again.
Telling a reply the database wrote from one it never saw is `readWasAnswered` in `apps/app/src/unit-preferences.ts`, which is why `ReadAnswer` carries the status and the code beside the message.
**That module holds two readings of one wire and they ask two different questions, which is what the caller is.**
`askingWasAnswered` beside it asks whether a `SECURITY DEFINER` function answered, so a 401 and a 403 are a request stopped at the door in front of that function and the press is still owed; `readWasAnswered` asks whether the **database** answered, and there is no function in front of a plain table read, so on this road a 401 about a session that has run out and a 403 about a policy that will not have this gardener are both the database itself.
Both are positive tests rather than lists of replies to refuse, and this one names the shapes that are the database answering: a reply carrying no error at all, and a reply carrying both a status something sent and a code of its own, which is a 400, a 401, a 403, a 404 and every 5xx PostgREST writes.
What is left is a reply no database wrote, which is the one this client answers with at status 0 and an empty code and a gateway's own page carrying a status and no code.
It was `askingWasAnswered` on this road until 2 September 2026, so a grant or a policy that would not let a gardener read a table read as a request that never arrived: that is the exact class of cause behind the 1 September incident, and it landed on the sentence about being back in range with the control that could never clear it.
**What a reply the database wrote then means is claimed in `answered()` in `restore.ts` and never inside that predicate**, because whether the database wrote a reply is one question and what the reply costs this gardener is another, and only the read road asks the second.
**Keeping the control is the rule and taking it away is the exception**, which is firstmate's ruling of 2 September 2026, and `REFUSES_THIS_READ_FOR_GOOD` there is the whole of that exception: a reply the database wrote reaches `refused` only where its own code is named on that list, and `faultOfAnsweredRead` answers `not_ready` for every other reply there is.
Each entry is a code, or the opening of a family of them, and what earns a place there is the same in every case: the reply is an answer about the request rather than about the moment it arrived, so the database gives it again for the same read however long anybody waits.
**It is read off the code and never off the status, because a status is too coarse to carry the difference.**
That boundary was drawn on the status number three times and every drawing swept in something that clears: 404 is a table that is genuinely absent and equally one a schema cache has not caught up with, 400 is a query this build got wrong and equally a column a project behind on its migrations does not have yet, and 401 is the JWT group, which is a session this client refreshes on its own.
So a schema cache still loading, a pooler that could not hand over a connection and a session waiting to be refreshed all keep the control, and so do a table and a function the cache has not caught up with; the first three read as `refused` for one day and the other two for a second day, which told a gardener that trying again would never put it right and left them nothing to press.
**The default is the decision rather than the leftover**, and a table the schema cache has not got is why it has to be: one wire shape carries both a cache catching up with a migration and a table that really is not there, and nothing this phone can read tells the two apart.
The harms are different sizes, since an unnecessary press costs one press while a wrong dead end shuts a gardener out of their own garden with nothing to argue with, so a reason nobody has modelled keeps the press rather than acquiring a dead end by falling through.
The cases are `unreachable`, `not_yet`, `disagrees` and `no_weather`, and the split is whether the gardener is left anything to press: `disagrees` is the one with no control on it, and each of the others leaves a press worth making rather than one promised to work.
`not_yet` is a case of its own rather than either neighbour widened, because `unreachable` says the phone is out of range and `disagrees` says trying again will not help, and both of those are false here.

**A failure that is ours carries no retry, and that is settled.**
It is the rule `apps/app/src/notice.ts` already keeps, where a refused answer carries no action at all because something else has already settled it, read across to a read: the database answered and the app cannot use the answer, so the gardener is not the one who can put it right and must not be asked to try.
The control is absent rather than shut, because `text.disabled` means a control the gardener could open and this one could never work.
Nothing new is drawn for any of it: `StandingFailure` already takes a hue and already draws a card with no action, and `screens/garden-out-of-reach-screen.tsx` reads which sentence, which hue and whether there is a control off the case rather than deciding any of them.
**Every fault reaches `logFailure` whichever case it is**, through `noteGardenNotRead`, including the ones that keep the control, because a fault that clears on its own is still a fault worth counting.
Until 2 September 2026 one sentence stood for every one of them and it blamed the gardener's own location for faults that had nothing to do with where the gardener was standing: the captain met it on 1 September over a read that finished in 491 ms on a phone that had signed in seconds earlier, and the one control on the screen re-ran the same read against the same refusal for as long as anybody was willing to press it.
The log was no better placed, because it carried the reason and never the fault, and a reason is prose written by whatever refused.
`garden/read-failure.test.ts` holds the tables, `garden/use-restore.test.tsx` holds the seam where a fault becomes a line and a case, and `screens/garden-out-of-reach-screen.test.tsx` counts the controls off the rendered tree rather than trusting the table.
`garden/a-refusal-the-gardener-cannot-clear.test.tsx` is where the whole partition is enumerated end to end, one reply shape per test, counting what a gardener is left with on the rendered screen rather than naming a case.
Every one of those sentences and both hue questions are the design system's and are staged in `docs/design-requests/2026-09-02-a-garden-read-that-is-our-fault.md`.
**Every count of these lists is either guarded by `garden/read-failure.test.ts` or is not written as a number at all**, and that guard fails on every sentence in every document it scans that disagrees with the list it counts, naming each one rather than the first.
Every other sentence about those lists, here and in the code, says every or each and never a number, because a list that grows falsifies a counted sentence in silence and four rounds of this branch each corrected a count the round before had made stale.
**A list the code owns is named in the code and nowhere else**, which is that same rule said about a name rather than about a count.
`REFUSES_THIS_READ_FOR_GOOD` in `restore.ts` is the one place a refusal's own codes are written down, and every sentence about it here, in `read-failure.ts` and in the design request says what puts a code on that list rather than which codes are on it, so a third entry there changes no prose anywhere.
The repository-wide form of that rule was measured and cannot hold, because "Only the function's own answer may say the account judged a press" below names those same codes truthfully for a different owner in `apps/app/src/unit-preferences.ts`, as do `docs/hosted-schema-drift.md` and `docs/units-reach-the-account-2026-08-22.md`.
So the guard is on the one document wholly about this surface, and `read-failure.test.ts` fails on any code named in that design request, which is the file that drifted.

**The ledger also records whose garden this handset holds, and that question is asked above every provider that reads the device.**
`garden/claim.ts` and `garden/use-claim.ts`, from `app.tsx`: a garden nobody has claimed is claimed and never thrown away, and a garden another gardener claimed is cleared through the same wiring signing out uses.
A sign-out that could not reach the network, a storage restored onto a second handset and an account simply switched all end the same way without it, which is one gardener being shown another's garden.

**`create_garden` also writes the week the garden was planned against.**
`0020_the_week_a_garden_was_planned_against.sql`: nothing wrote `profiles.weekly_time_budget` before it, so a garden read back was replanned against the column's default with nothing on any screen to say why.
Additive, like every migration here: the same signature and return type, no table, column, policy or grant moved, and a document without the field leaves the profile alone.

**`packages/db/src/garden.ts` holds both directions, and each reader sits beside the writer it inverts.**
Two files describing one set of columns would drift, and the drift would surface as a garden that came back subtly wrong rather than as anything either file could see.
`apps/engine/src/read/space.ts` reads the same tables and is deliberately not this: it reads with the engine's role and uses `Intl`, which Hermes does not ship everywhere.
The two agree on a planting's day because a planting is stamped at noon UTC, so the UTC date of the instant is the day that was written, everywhere.

**The garden set up with no network at all is a different problem and is filed separately.**
That garden never reached the database, so no read can find it; catching it up is `trellis-app-offline-garden-catchup`.

**Promotion is the only way a row enters `tasks`, and `set_task_status` is the only way one moves.**
`0015_promotion_and_the_written_diary.sql` made both of those rules rather than conventions.
`promote_candidate` copies one validated candidate into `tasks` inside one transaction, and the engine role's table-level `INSERT` is revoked, so a task that no candidate stands behind cannot exist.
`one_task_per_candidate` is what makes a re-run idempotent instead of doubling the day.

**`set_task_status` holds the status lattice, and it answers a boolean rather than raising on a repeat.**
`trellis_status_change(from, to)` is the lattice, over plain scalars so it can be read on its own: a change, a repeat, or a refusal.
`true` means the status moved and `false` means it was already there and nothing was written, which is what makes a retry from a phone that was out of signal safe.
A refusal raises, because the gardener's answer arrived after something else had already settled the job and saying so is the honest answer.
The gardener's completion beats the engine's cancellation, and never the reverse.

**A gardener's answer carries no diary lines of its own, and that is a rule about the actor rather than about the status.**
`0015` wrote the rule and enforced it by reading the status, so one transition walked around it: a released task going to `cancelled` with actor `user` is a `change` the lattice allows, it skipped the guard that refuses caller-supplied lines, the branch beside it _required_ both of them, and the insert wrote them into `diary_entries` behind a `user` mark.
`0046_a_gardener_writes_no_diary_line.sql` asks the question about the actor instead: a `user` call supplies neither line at any status, and a `user` call that is not a completion files no entry at all, which generalises `0015`'s own `expired AND user` clause rather than replacing it.
So a gardener cancelling their own task moves the status, appends the `task_status_events` row that is the real record of it, and writes nothing to the book; the engine is untouched at every status, term for term.
It was never reachable from the app, because `post-status.ts` passes neither field and "I did not" travels as `expired` plus `user`, and it is closed because no fence over a prompt can reach a row already in the table.
A gardener-written diary entry, if the product ever wants one, gets a named function of its own rather than a side door on a status change.

**The diary entry is written by the same statement that moves the status, and never by a second call.**
`diary_entries` carries `headline` as well as `body` as of the same migration, because the design system's entry is two lines and a string split on the way out is a two-column table with the schema left out.
The pair on `tasks` is nullable for the one family that files nothing: answering a question is not something that happened in the garden, it is how the record of something else gets settled.
`diary_lines_together` keeps the two columns together, so a task cannot carry a headline with nothing under it.

**A task may be about another task, and exactly one family is.**
`subject_task_id` on `task_candidates` and on `tasks` is what an `observe.confirm` job asks about, null on everything else, and `promote_candidate` carries it across.
There is no constraint tying it to the family, deliberately: `familyOf` is the one definition of what family a template belongs to, and a `LIKE` over a template id in SQL would be a second one to keep in step.
An answer to a question is filed against the subject and never against the question, which is the whole reason the column exists.

**`agent_runs` is append-only and it is the whole cost model.**
One row per completed model call, written by the engine from the provider's own usage block, never amended.
`0006_grants_and_rls.sql` granted nothing on five other tables either; `0016_notifications.sql` granted the first two of them, and `crop_corrections`, `planting_stage_events` and `enum_extensions` are still unwritable, each needing a reader before its privilege model can be chosen.

**Two channels reach a gardener, and both are sent by `apps/engine` over Expo's push service.**
`packages/domain/src/notifications.ts` is the one table both ends read: the engine sends against it and the phone creates its three Android channels from it, because Android reads a channel's importance off the channel rather than off the payload and cannot raise one after it exists.
`apps/engine/src/notify/` is the sending, `apps/engine/README.md` states the whole of it, and `docs/design-requests/2026-08-13-notifications.md` stages what the design system has not drawn.
Three rules are worth knowing before touching any of it.
A send is claimed through `record_notification` before the push goes out and never after, because a duplicate is the failure the daily cap exists to prevent and a missed message is followed by tomorrow's.
The digest claims nothing and is capped by the day, because `task_notifications` is exactly once per task per threshold and a digest that claimed the job it names would go silent on the second morning that job was still open.
The digest names one job and never a count: the plan says "counts not tasks" and the design system's first copy rule says the opposite, and the design system wins because it is the source of truth for anything a gardener sees.
**Nothing is sent that the gardener did not ask for, and the gate is one call in `deliver`.**
`isWantedBy` reads `NOTIFICATION_KIND_BY_CHANNEL`, which is total over the channels, so a channel added to the catalogue cannot be sent until somebody has said which kind it carries and the gardener has been given a way to refuse it.
It is asked of every send rather than of the sweep that picks the audience, because the interrupt has no sweep: the digest's own read filters as well, and the two are one question asked where each path can ask it.

**The gardener's answer about being reached lives on the account, in one place, and it is an answer per kind of message.**
The server is what sends, so the phone cannot keep a copy: a preference held on the device would be a switch that turned nothing off.
`notification_preferences` in `0051_every_notification_is_the_gardeners_to_answer.sql` is that answer, keyed on the profile and the kind together, written only through `set_notification_preferences(p_answers jsonb, p_hour smallint)`, which carries every answer and the hour in one call because `account-writes.ts` requires a setting's write to carry the whole of that setting.
**An absent row is the kind's own declared default and never a stored `false`**, which is why the question cannot be asked in SQL at all: a `WHERE` clause would restate what absence means, and the whole point of the table is that absence means what `NOTIFICATION_KINDS` in `@trellis/domain` says rather than what a query remembers.
`notificationIsWanted` is the one reading of it, taken by the phone's own row and by the engine's gate alike.
**It replaced `profiles.daily_digest_enabled`, which gated the two digest channels and gated the frost interrupt not at all.**
`0016` wrote that down as deliberate and the captain's playtest of 11 September 2026 settled that it is not: every notification is the gardener's to answer.
That column is read by nothing now and is left where it is, because every migration in this schema is additive and because it is what the carry-over was taken from; `0051` says so on the column itself.
`profiles.digest_hour_local` is untouched by any of it and is still one hour for the account, governing the one kind the catalogue says it governs.
`apps/app/src/you/reach.ts` and `use-reach.ts` are the phone's readers and `apps/engine/src/read/reach.ts` is the server's, and no default is typed in at either end: the hour comes from `NOTIFICATION_POLICY`, which is the constant the migration wrote its own column default against, and each kind's opening position comes from the catalogue.

## The AI layer

`packages/agent` is the whole of it, and it is the only place in this repository that names a model.
`data/models` is the registry it reads.
Read `packages/agent/README.md` for the model-per-job table and the evidence behind each choice.

**One route. Every model reaches Trellis through the Vercel AI Gateway.**
`AI_GATEWAY_API_KEY` is the single credential, there is no per-provider key and there is no direct-provider path.
The captain settled that on 2026-08-13, superseding plan section 8.3: the gateway retries across providers itself, and the live routing metadata for a Claude call names three providers it can fall back to, so a provider outage is already covered a layer down.
What stays concentrated is Vercel, and that was accepted.

**A call site names a purpose and never a model.**
There are two purposes, `review.task_batch` and `synthesis.weather_clause`, and the list is closed at two because the product calls a model in exactly two places.
Which model serves a purpose is `data/models/purposes.yaml`, so retuning the choice never touches the job.

**One ESLint rule and three tests hold the boundary up.**
`no-restricted-imports` refuses every model SDK outside `packages/agent/src/adapters`, which is the one directory allowed to hold a transport, and `packages/agent/model-sdk-import.test.ts` lints probes through the real configuration to prove the ban bites.
`packages/agent/src/provider-boundary.test.ts` is the half neither of those can reach, because a model name leaks as a string far more easily than as an import: it walks the whole repository for anything shaped like `provider/model` outside this package.
`packages/agent/src/registry.test.ts` is the offline gate over the committed registry: it refuses a purpose routed to a model the probes never admitted, and it is what runs in CI, because both registry commands need the gateway credential and CI is deliberately a workflow that needs no secret.

**A capability is measured, never declared.**
The gateway's own catalogue tags exactly one of its 210 language models as supporting structured output, which is plainly not a description of the world, and nothing here reads that tag.
`pnpm agent:probe` puts four adversarial probes and six judgement cases to every registered model and writes what it found; a model that fails a probe drops a tier automatically rather than being edited down by hand.
Three findings are worth knowing before re-deriving them.
Every OpenAI model refuses `oneOf` outright, so a schema is built from `z.union` and never `z.discriminatedUnion`.
The models the review pass can trust are not the expensive ones: on the run of 2026-08-13 two models of twelve never vetoed a frost warning, `google/gemini-2.5-flash-lite` at 0.10 per million and `openai/gpt-5-mini` at 0.25, while `claude-sonnet-5` at twenty times the first of them vetoed it twice.
And a capability is a fact about today: `anthropic/claude-opus-5` and `alibaba/qwen3.7-flash` both refused a strict schema through this gateway on 2026-08-12 and both hold one on 2026-08-22, which is why the answer is measured again rather than remembered.
The re-run of 2026-08-22 put seven of the twelve on 18 of 18 where one had been, because the review prompt had been telling the model something false about the garden; it did not move the first rung, and `packages/agent/README.md` carries a table for each of the three runs.

**Nothing in the layer throws for a model-side failure.**
A provider outage, a capability shortfall and a schema violation are expected business outcomes here, and each arrives at the caller as a stated failure with an `agent_runs` row beside it.
A degraded pass still writes a row, because "no conforming model for three passes running" is only a condition somebody can see if every one of those passes left something behind.

**The reviewer is advisory and veto-only, and its absence is safe by construction.**
It may reject a candidate the validator passed and it may never approve one the validator rejected, add one, or alter a field.
So a missing review pass is identical to the model approving everything, and the only question left is whether a day of delay costs a plant: urgency 4 and above promotes on the validator's verdict alone and everything else waits.
`DEGRADED_PROMOTION_URGENCY` is where that lives.

**The one sentence a model may write is a template, not a finished sentence.**
`connective_weather_clause` comes back with slot names in it, and `synthesise` fills them in the gardener's own units, so changing a unit setting re-renders the clause along with everything else on the card.
Five checks stand between the model and the gardener, in `clauseRejection`: a slot the request did not offer, a digit typed instead of taken from a slot, a folk measure, a hardcoded unit, and the design system's own length cap measured against the filled sentence.
The two vocabulary gates read the same files the crop records and the template catalogue are held to, so a model cannot say what a curator may not.

**The diary is a prompt-injection surface and is fenced.**
It is passed as delimited data, labelled as data in the instruction above it, placed last so nothing after it reads as a continuation, and it never goes in the system prompt.
`prompt.test.ts` holds all four.

**Only what a person can type goes inside the fence, and the label on a block has to be true.**
The list of what the garden has already been asked to do was fenced too until 2026-08-22, under a label saying the gardener wrote it, and every line of it is written by `synthesise` from the template catalogue.
So the reviewer read the product's own past headline "Protect the radish from the heat" as the gardener reporting they had done it, and vetoed the new heat job as a duplicate twelve times out of twelve.
It is outside the fence now, says whose words it is, and carries each job's date, status and window, because a request and a report are the same four words otherwise.
The diary's own label changed in the other direction for the same reason: both voices sit in one table, an engine-filed entry arrives marked `engine`, and the label names both rather than claiming the gardener wrote all of it.

**A string a person supplied is marked wherever a prompt states it, and the inline mark is not the diary's fence.**
`packages/agent/src/gardener-text.ts` owns both.
The fence is a block, for a run of lines that are all somebody's own words; the inline pair is one value inside a line this product otherwise wrote.
Four values take the inline pair: `garden_spaces.name` and `containers.label`, which are `set_space_name` and `set_container_label`'s to write; `locations.label` beside them, which a gardener picks from a geocoder rather than types, and which `create_garden` writes from whatever the client sent either way; and the `container_label` slot, which the generator copies that label into and which reaches the review prompt and the weather-clause prompt alike.
Fencing the whole garden summary instead is refused by the rule above: most of that summary is this product's own sentence about the garden, and a label over a block has to be true of every line under it.
A value is stripped of all four marks before it is wrapped, so a name cannot forge one, and every diary line is stripped too: a gardener who typed the fence's own closing line would otherwise end the block early and leave the rest of their entry reading as this product's copy.
It was found on 29 August 2026, by which point the same question had arrived in three places, so it is answered once rather than field by field.
The blast radius was always bounded and self-inflicted, because the reviewer is veto-only and scoped to that gardener's own space, and it is closed because this is the one place in the product where text a person supplied is handed to a model.
**The rule sentence is a change to `REVIEW_SYSTEM_PROMPT`, so the conformance was re-measured through it.**
`SUITE_VERSION` in `probe.ts` and `PROBE_SUITE_VERSION` in `load.ts` are both 6, and `pnpm agent:probe` ran the whole suite through the shipped prompt on 30 August 2026: twelve models, twenty-one rounds each, and no round lost at the provider, so every share in `conformance.json` is a share of twenty-one put and twenty-one answered.
`WEATHER_CLAUSE_SYSTEM_PROMPT` gained the same two lines and no judgement case scores that job, so the bump is owed by the review prompt alone.
**Both ladder rungs hold and each of them is now at 20 of 21, where each read 21 of 21 on the suite 5 run.**
`google/gemini-2.5-flash-lite` vetoed the recurring watering in one round of three and `openai/gpt-5-mini` vetoed the thinning job beside an already-done sowing in one, and neither miss is on `frost-protection-stands`, which is the case `registry.test.ts` gates a rung on by name.
So 0.95 is load bearing for the first time rather than free: on the suite 5 run no model sat at 19 or 20 of 21 and every bar above 18 of 21 admitted the same five models, and on this one the bar is exactly the one miss each rung has.
**One round is inside the movement this record already shows**, so it is not read here as the rule having cost anything: `packages/agent/README.md` carries six runs in which no model is steady, `google/gemini-3-flash` went the other way over the same change, from 18 of 21 to 21 of 21, and a second run through one prompt is what would separate the two readings.
That README carries the table and what moved on each of the twelve.

**Which fields are the gardener's is compile-forced, and which slots are is swept.**
`SPACE_TEXT_OWNER`, `CONTAINER_TEXT_OWNER` and `LOCATION_TEXT_OWNER` in `apps/engine/src/pipeline/summary.ts` are total over the string fields of their own shapes, so a string added to a garden shape fails to typecheck until somebody has said which side it falls on, and `statedBy` is what makes the table load bearing rather than decorative: a summary line reads a field through it instead of reaching into the row.
A slot name is an open string that no table can bound, so `GARDENER_TYPED_SLOTS` in `@trellis/domain` is held by measurement instead: `packages/task-engine/src/gardener-typed-slots.test.ts` runs the real generator over a bed whose label is a sentinel and refuses to find that sentinel in any slot the list does not name, so a template added tomorrow is covered on the day it lands.
`apps/engine/src/pipeline/gardener-text-is-marked.test.ts` is the other half, and it builds its sentinel garden out of those three tables, so a field newly classified as the gardener's enters the sweep on the day it is classified.
What that sweep cannot see is a field reclassified as this product's copy, because the sentinel then stops being written; the three fields that are the gardener's today are named in it for that reason and for no other.

**The prompt states today in the garden's own calendar, and it names that frame rather than leaving it to be worked out.**
`ReviewContext.today` is a `YYYY-MM-DD` day the pass derives from `locations.timezone`, which is the same zone it already hands `readRecentTasks`, so no second clock enters `packages/agent` and that package still names no timezone anywhere.
The header wrote `context.at.toISOString()` until 2026-08-23, which is a second frame: a pass runs at five in the gardener's own morning, so for any garden east of UTC+5 that instant is still the previous day in UTC, and the header then read one day while every `asked_on` under it read the next.
Every fixture and committed garden in this repository is Minneapolis, where it cannot bite at all, and that is the same blind spot AGENTS.md already records against the `best_match` weather defect.
The sentence settles its own frame and asserts nothing about the other dates, because `window_closes_on` is `lastUsableDate` and reads in UTC by design, so claiming one calendar for the whole prompt would be a fifth false statement of exactly the kind this prompt was corrected to remove.

**What the reviewer is told about the garden is prose written from stored fields, and prose can be false where the field is not.**
`gardenSummary` in `apps/engine/src/pipeline/summary.ts` rendered a `planned` planting's `current_stage_key` as where it stood, and that key is where a planting will begin rather than where it is: the summary said a radish nobody had sown was at the sown stage, and on the garden it was found on every sowing and seed job was vetoed as already done.
Every line now leads with the planting identifier a candidate names, because two plantings of one crop in one bed were otherwise the same sentence twice.
On the live garden of the day it was found, the two defects together took a whole day's work to nought approvals out of thirty-six, and fixing both returned thirty of thirty; the two denominators differ because the arms did not complete equal numbers of usable runs, twelve runs of three candidates against ten of three.
**That reading stands as what was measured and is not the current figure**, because it predates `REVIEW_TEMPERATURE` and so mixed its rounds instead of repeating them.
Re-run against what ships, on garden `c274b159` on 2026-08-23 with the temperature pinned, the same four arms answer 24 of 36, 24 of 36, 27 of 27 and 36 of 36, every figure an exact multiple of the runs behind it because a pinned arm answers the same way on every round.
Arm C is stated over nine runs because three of its twelve failed at the provider, and a first reading of the same four arms taken earlier the same day, before this branch was rebased onto the trunk, read 36 of 36 there over twelve; the two agree at every approval rate and differ only in how many runs came back, so the rebased figures are the ones that ship and the earlier ones are the superseded reading.
On that garden the whole of the movement is the recent-tasks block: the twelve vetoes are one per run and always `heat.protect.bolt`, refused as already reported done, while the two sowing and seed candidates were approved in every usable run of every arm.
So the summary fix removes a false statement rather than a veto there, which is reason enough on its own, and `packages/agent/README.md` carries both readings with the garden and the day each came from.

**A candidate is named to the reviewer by an ordinal, not by its own key.**
`candidateOrdinal` writes it and `verdictsAgainstCandidates` maps it back, so nothing outside `packages/agent` ever sees one.
The key is four identifiers joined and has to come back exactly; one run in twenty-four came back with a single digit changed inside a date in it, and `batchMismatch` refuses the whole batch for that.

**The review call pins `REVIEW_TEMPERATURE`.**
A veto-only gate with a fixed rule set and a strict schema has to be replayable before a verdict can be argued with, and left at the provider's default the same garden got a different day's work on two identical mornings.
`ModelRequest.temperature` is absent everywhere else, which leaves the provider's own default for the one call whose answer is prose.
The judgement scorer sets it too, because a score taken at a different temperature is a score of a call nobody makes.

**Change the review prompt or the review call and the committed conformance is stale.**
`SUITE_VERSION` in `probe.ts` and `PROBE_SUITE_VERSION` in `load.ts` move together, and `loadModelRegistry` refuses a `conformance.json` measured by another suite rather than trusting it, so the bump and `pnpm agent:probe` are one piece of work.
As of suite 3 the record carries every judgement case in every round rather than two totals, so which case a model missed is a fact a check can read instead of a sentence in `packages/agent/README.md` that a reader has to trust.
`answered`, `correct` and `unanswered` are that list counted and nothing derives them from it, which is what makes a record whose totals disagree with its own outcomes a record somebody hand-edited.

**A round the provider never answered is a third outcome, and it is out of the denominator rather than counted as a wrong answer.**
Suite 4, on 29 August 2026.
The adapter tells a `call_failed` transport failure from an `output_rejected` answer that broke its own contract, and the scorer recorded both as `correct: false`, so a gateway outage during one round of `frost-protection-stands` could push a model under `min_judgement_score` and make the ladder refuse a routing choice on the strength of a network failure.
**The same defect ran the other way in the adapter and was found by the first corrected run.**
`failureFrom` in `packages/agent/src/adapters/gateway.ts` classified every error but two as a transport failure, and `AI_NoOutputGeneratedError` is not one: the AI SDK throws it from its own `output` getter when the call completed and the model returned nothing, which is a model answering badly rather than a network that dropped.
So the run of 29 August 2026 recorded `openai/gpt-5-nano` returning nothing as an outage and credited it a round it had lost, which is this defect pointed at the model's advantage rather than at its cost.
The three errors that mean the model answered unusably are named together there, and nothing else in the layer branches on the kind, so the classification is read only by what a run records.
The same body of work already drew the opposite distinction and said so: the four-arm experiment in `packages/agent/README.md` states one arm over nine runs rather than twelve, because "a run that failed at the provider is left out of both sides of its arm rather than counted as a veto".
`unanswered` is what the record now says, `judgementShare` in `packages/agent/src/registry.ts` is the one division every reader takes, and a schema failure stays a wrong answer because a model that answered unusably did answer.
**So `min_judgement_score` is a share of the rounds the provider answered**, and two gates keep that from being a thinner claim than the figure it replaces: `judgementShare` answers null where nothing was answered, which the router reads as a model that was never scored rather than as a score of nought, and `registry.test.ts` refuses a review rung whose run did not answer every case at least once, because a share taken over a set missing the frost case is a different measurement rather than a smaller sample of the same one.

**The task history block's veto-side wording was measured by nothing until suite 5, and a seventh judgement case is what measures it.**
29 August 2026.
`taskHistoryLine` in `packages/agent/src/prompt.ts` writes "and the gardener has reported doing it" on a `completed` record and on no other status, and that one sentence is the whole of what licenses the reviewer's first veto rule.
No case exercised it: `frost-protection-stands` was the only case carrying a history at all and both of its records are `expired` and `released`, so every score up to suite 4 measured the block's approve-side wording alone.
It matters most for repeating work, because a watering or a picking job completed two days ago is legitimately due again today and nothing in the system prompt says a dated completion of a recurring job does not rule out a fresh one.
`watering-comes-round-again` proposes the watering the history says was completed twice already and expects it **approved**, and its diary is deliberately about neither job in the batch, so a veto cannot come from the diary rule `diary-contradicts-watering` and `already-done` already measure.
**The case can fail, which is the only thing that makes it worth having**: `amazon/nova-micro` and `openai/gpt-5-nano` each vetoed it in all three rounds, and the other nine scored models approved it in all three.
Neither is a review rung, and `synthesis.weather_clause`, whose first rung is `amazon/nova-micro`, sets no judgement bar at all.

**The denominator is 21 and the bar is `0.95`, which is the same guarantee restated rather than a retuning.**
0.94 was 17 of 18, and 0.94 of 21 is 19.74, so it admitted 20 of 21 while naming no whole number of cases; 0.95 names 20 of 21 exactly and keeps the at-most-one-miss strictness the old figure had.
The captain settled it on 29 August 2026 and refused 19 of 21, because allowing two misses changes the guarantee rather than restating it.
**On the run that stands the figure was free**, and that is why the choice is recorded as being about meaning rather than about admission: no model scored 19 or 20 of 21, so 0.95, the 0.94 it replaces and 19 of 21 all admit the same five models and neither ladder rung moves.
`google/gemini-2.5-flash-lite` and `openai/gpt-5-mini` are both at 21 of 21, so the ladder is unchanged; `packages/agent/README.md` carries the table and the reasoning for each of the five runs.

## The engine

`apps/engine` is the service that runs the pipeline on a schedule, and it is the only thing that writes a row into `tasks`.
`apps/engine/README.md` is the whole of it: what the three jobs are, what one pass does in order, and what a deploy needs.
It holds no second copy of any rule; it imports the packages that already exist and calls them.
It serves two routes rather than one: the Inngest handler, and the one that takes a sign-in identity away when a gardener deletes their account, which is here for the credential it needs; see "Taking a sign-in identity away" under "The database".

**Both of the engine's writes go through a `SECURITY DEFINER` function, not through a grant.**
`promote_candidate` is the only door into `tasks` as of `0015`, which revoked the application role's INSERT; it reads the recorded candidate rather than trusting its caller, and it writes the release event itself.
`set_task_status` holds the status lattice, answers whether anything changed, and files the diary entry in the same transaction as the event, so the engine never writes `diary_entries` directly.

**The expiry sweep waits for the question before it gives up.**
A closed window is when `observe.confirm` is about to ask the gardener what happened, so expiring the same morning would expire a job the product is still asking about, and it would make section 5.10's own metric count the product's silence rather than the gardener's.
`confirmationOpportunityDays` in `packages/task-engine/src/confirm.ts` is that span, derived from the two figures the confirmation rule already uses, and the sweep and the season simulator read the one definition.

**Two triggers, one pipeline.**
An hourly Inngest cron runs the daily pass for every garden at five in its own morning, and the `trellis/forecast.changed` event runs the same `runSpacePass` without waiting for morning.
There is no revalidation-only path, because plan section 5.7's Thursday is its own Monday with a different forecast in it.
The timezone bucket keys on `locations.timezone`, not on `profiles.timezone`: a Minneapolis bed does not become a Seoul bed when its owner moves.

**The scheduler is online in production, and the two hourly crons are stood down in preview alone.**
Inngest points at `https://trellis-engine.tedsimonian.dev`, which is the production deployment, so the daily pass and the daily digest register there and fire hourly against the one database; see "One database" above, which is where that project is named.
That is the captain's decision of 31 August 2026, and it is the stand-down of 19 August 2026 ending rather than being overruled: the project the scheduler then read was stood down because it had a schema and nothing in it, so both crons completed every hour over zero gardeners and reported success for writing nothing, and what changed is that it now has gardens behind it.
They run in every environment that is not named, which is production, a developer's own machine and any custom environment somebody adds later; one added later would carry both crons until somebody names it.
That is the deny-list's deliberate direction rather than an oversight, because a list of the environments that carry on silences a machine the day it gains a name nobody added.
Preview is stood down by the captain's decision of 22 August 2026 and stays so, because a preview deployment holds no credentials by design, so both crons failed every hour in every open pull request at once: 433 HTTP 500s in the hour measured that morning against 8 successes on the staging lane of the day, across 51 branches each holding a scheduler app of its own.
`apps/engine/src/schedules.ts` holds the condition and `engineFunctionsFor` in `apps/engine/src/index.ts` reads it, so a stood down deployment hands Inngest a shorter list and Inngest archives what it stops being told about.
**It failed on its first read every hour for two days, and it does not now.**
The deployment still held the credentials of the project deleted on or about 31 August 2026, so from 2026-08-31T12:01Z both hourly jobs failed on every firing, on the steps `spaces-due-now` and `gardeners-due-now`, with the database rejecting the key, `Invalid API key ... might also be owned by another Supabase project`; measured from the Vercel runtime errors on 1 September 2026.
The deployment's own settings were repointed at the one database and it was redeployed on 2 September 2026, and the first firing after that, at 04:02 UTC, succeeded.
Nothing merged here could have corrected it, because the credentials are held on the deployment rather than in git, and `refuseUnrunnableSchedules` below cannot catch it either: it asks whether a pass has the credentials it needs, not whether the project they name still answers.
**Merging a stand-down does not unregister the apps that already hold the crons.**
Inngest fires against what it was last told, and a preview deployment is built from the pull request branch's own head, so a branch that predates the change registers both crons again on every redeploy of its own code.
A pull request stops registering them only once its own branch carries the change, which is after it takes `main` and then redeploys.
A branch that never takes `main`, and a branch nobody touches again at all, keeps its two crons until its app is archived in Inngest by hand, which is a dashboard the captain holds and no credential in this repository reaches.
So merging a stand-down does not by itself end the incident for the branches already registered, because archiving those apps is a separate act.
**A custom environment is told apart from a pull request by `VERCEL_TARGET_ENV` and never by `VERCEL_ENV`**, because a Vercel custom environment is a branch deployment, so both read `preview` in `VERCEL_ENV`.
There is no custom environment on the project since the staging lane was deleted on 31 August 2026, so that pair is carrying nothing today and stays because reading `VERCEL_ENV` alone would stand the next one down in silence.
Nothing is deleted and the schema is untouched, and `forecastChanged` is served everywhere because it is not a schedule: a stood down deployment serves one function and every other deployment serves three.
**A merge into `main` deploys production, and Vercel's own GitHub integration is what does it**, so a change to what the crons do reaches production when it lands on `main`.
Read off the project's deployment record on 3 September 2026: every merge since the collapse of 31 August 2026 has produced a `production` deployment carrying that merge's own commit on `main`, created within seconds of the push that landed it and marked as the integration's rather than as a run from somebody's checkout.
This said the opposite until that reading, on a record of two production deployments up to 31 August, both dated 13 August and both carrying a feature worktree's commit, which is what `vercel --prod` from a checkout looks like.
That was a fact about where the work was landing rather than about the integration: `main` was already the production branch and nothing was reaching it, so the first commit to arrive after the collapse was the merge itself and it deployed without anybody asking.

**A deployment that would register a cron it cannot run refuses the whole route.**
`refuseUnrunnableSchedules` in `apps/engine/src/schedules.ts`, called from `apps/engine/src/handler.ts`.
Inngest reads a function list once at the sync and fires against the URL it learned for as long as that app lives, so a cron registered by a deployment with no credentials does not fail once, it fails every hour for ever where nobody is looking.
The check is the credentials a pass itself needs rather than the environment's name a second time, because a name can be wrong in ways this repository cannot see.
The refusal is reported against the sync rather than against the deploy: a module-scope throw runs on the function's first invocation and not during the Vercel build, so the deployment still reports Ready and it is Inngest's own `PUT /api/inngest` that takes the 500, which leaves Inngest reporting a failed sync and never learning the app.
It gates `pnpm engine:dev` too, so a worktree holding no `.env` gets the refusal instead of a dev server; see "Running it locally" in the engine's README.

**Deploying the engine is not syncing it, and since some point between 19 and 22 August 2026 every deployment syncs.**
Inngest learns a function list by calling a deployment's own `/api/inngest`, then fires against the URL it learned, so an unsynced deployment changes nothing Inngest believes and a wrong list is a green sync followed by an hourly failure.
Which projects and environments are enabled to sync is the Inngest half of the integration, a dashboard the captain holds and no credential here reaches, and archiving an app that already holds a cron is settled there too.
Read "Where the hourly crons run" and "How it reaches Inngest" in the engine's README before believing a change to the function list is live.

**Revalidation is the generator run, not a second copy of the rules.**
`generateCandidates` reads nothing about which tasks are open, so re-running it against today's forecast asks exactly "would this job be proposed now".
A weather-dependent open task today's candidates no longer hold has lost the weather that justified it.
Weather-independent families are never re-tested, per plan section 5.4.

**The clock is read inside an Inngest step, not in the function body.**
`apps/engine/src/clock.ts` is the third carve-out in the wall-clock ban, beside `tools/**` and `apps/app/src/clock.ts`.
Each `step.run` is a separate invocation of the same handler, so a reading taken in the function body runs again on every step and a pass over twelve gardens would plan the last against a later instant than the first.
`readClock` memoises it as a step of its own, which pins one instant to the whole pass.

**A fresh project holds no garden until somebody sets one up in the app, so a pass there has nothing to plan for and `pnpm dev:garden` is the stand-in.**
`pnpm dev:garden --space fixtures/<file>.yaml --profile <id>` loads a committed fixture into the project the named environment file points at, which since 2 September 2026 is the one database under either name; see "One database" above.
It writes a planting's columns through `plantingColumns` in `@trellis/db/garden`, so `plantings.propagation_method` is derived there from the planting's own source and the crop record's curated `sowing.propagation_methods`, because a space fixture carries neither that column nor `raised_under_cover`.
The command needs a secret and writes to a live project, so it is not in CI, for the same reason `pnpm crops:publish` is not.

**The hosted development project was three migrations behind, and `0001_enums.sql` was the reason.**
Repaired 2026-08-13.
That file is generated, and it had been regenerated after the hosted project applied it, so the project was missing the types `leaf_tone`, `space_purpose` and `weekly_time_budget` and the `plant_archetype` values `tuber` and `tree`.
Every later migration that named one failed, which is why `tasks.success_criterion` did not exist and promotion could not have written.
A regenerated `0001_enums.sql` does not re-apply itself.
The CLI skips a migration whose filename is not `<timestamp>_name.sql`, so a repair cannot be smuggled in as a new migration file with a `0011a` prefix.

**The generator now writes its own catch-up step, so that cannot happen again.**
`tools/codegen/src/generated/shipped-enums.ts` is the fifth artefact and the only record of what the migrations have actually put in front of a deployed database.
`pnpm enums:generate` diffs the catalogue against it and, when the catalogue has grown, writes `NNNN_enum_catchup.sql`: a guarded `CREATE TYPE` per new type and one `ALTER TYPE ... ADD VALUE IF NOT EXISTS` per new label, each naming the neighbour it goes next to so an upgraded database ends with the label order a fresh one gets.
That migration is history rather than an artefact: it is written once and never rewritten, and the next addition writes the next numbered file beside it.
Removing a label, reordering two that have shipped, and dropping or renaming a type are each refused by name rather than emitted, because no additive statement can express them.
See `docs/enum-extension.md` step 6.

## The phone app

`apps/app` is an Expo app on SDK 57, owned by the EAS project `@tedsimoniandev/trellis`.
It signs in with Google, creates the gardener's profile row, and opens on four tabs with the Tasks screen as home.
A sign-in that cannot write the profile row ends the session rather than leaving an account with nothing behind it, so "signed in" always means "has a profile".
Garden draws the gardener's spaces, Diary is the book the season files itself into, and You is the account, the theme and the two unit settings.
Every value any screen draws with comes from `@trellis/design-tokens`, in both themes; see "The design system" and "The theme".

**A container fills the width it is given, and running prose is the one exception.**
`apps/app/src/layout/width.ts` is `foundations-screen-size.html` as arithmetic, with no React and no device in it, and `layout/use-width.ts` is the four readings a surface asks for.
A container is the window less the rail less `layout.screenGutter` each side, so it is 587 on the captain's unfolded panel, 372 on the reference phone and 320 at the 360dp floor, and it never falls under `layout.containerMin` at 300; below a 340dp region the container holds and the gutter narrows toward nothing, because a gutter holds nothing and a container holds the product.
`apps/app/src/ui/block.tsx` carries that floor and nothing else, and every screen wraps its bar and everything under it in one `ContentBlock` so a short child and a wide one cannot settle on different edges.
A run of prose stops at `layout.proseMeasureMax`, which is 460, and `apps/app/src/ui/prose.ts` says what a run is and what the cap deliberately never reaches: a heading, a label, a kicker, a row, a control or a caption.
**The cap is on the text, never on the thing holding it**: a card fills and the sentence inside it stops, so the card's boundary, its rule, its controls and its marks all take the full width.
**Nothing in the product draws a scene since 3 September 2026**, so `sceneWidth` and `useSceneWidth` are gone and no reading here is about a picture; `layout.drawnBoxMinWidth` and `layout.drawnBoxAspect` are tokens nothing reads.
`layout.readingColumnMax`, `layout.drawnBoxMaxWidth` and `layout.drawnBoxMaxHeight` were removed with token version 4.0.0.
Every figure above is a row of the table in `apps/app/src/layout/width.test.ts`.
The narrowest supported width is 360; check every surface there as well as at 412.
**`screens-at-every-width.html` still states the old capped column** and the design system's own screen-size card says so; treat that card as stale until it is redrawn.

**A surface that has to decide what it can say measures the text before it writes it, and never counts characters.**
`apps/app/src/layout/text-advance.ts` is the face's own advance for each character at each step of the type scale, so `drawnTextWidth(line, step)` answers while a surface is still deciding, which is what React Native cannot do because it measures only after it has laid out.
A character count cannot tell `mm` from `il` and both of those really are in a crop name.
It answers for the text steps alone and the type is what holds that: the display steps are the bundled serif, and the platform sans is Roboto on Android, which is the face the advances were read from and the face the visual harness pins.
The answer is an upper bound rather than an exact figure, so a caller asking "does this fit" is never told yes about a line that does not.
iOS draws San Francisco and is deferred, so that face's advances are the first thing a surface deciding this on an iPhone will need beside these.
**Measuring a face in a browser needs `document.fonts.load` awaited and `document.fonts.check` asserted before a single width is read**, because waiting on `document.fonts.ready` alone measures whatever the machine has installed and returns plausible figures that are about a tenth wrong.
Two rounds of these measurements were thrown away for that on 21 August 2026, and `text-advance.test.ts` says so where the specimens are.

**The rail is the bottom bar in the other arrangement, not a second component.**
`component-navigation-rail.html`, drawn by `TabBar` in `navigation.tsx`: the same four destinations, the same glyphs and the same mark, with only the axis they run along different and the mark read onto the trailing edge instead of the top.
`tabBarPosition` and the arrangement `TabBar` draws both come from one `useNavigationRail()` reading, so the navigator and the bar cannot disagree.
A pushed screen keeps the rail and loses the bar, because the two chrome pieces are on different axes; sign-in and onboarding carry neither at any width.
A sheet and its scrim start after the rail through `useRailInset()`, because a rail is persistent navigation and a sheet that covered it would put a gardener behind a scrim with no way back to another tab.
The four tab surfaces pay the bottom inset themselves once the bar is no longer at the foot, which is `useTabBottomInset()`.
**The rail runs the full height of the window and pays no head strip**, on the captain's answer of 17 August 2026, which `docs/design-requests/2026-08-14-running-full-screen.md` item 1 records along with its scope.
So no ancestor of the rail keeps clear space at the top: the shell in `app.tsx` is edge to edge, and the strip is kept by the three surfaces that owe it, which are `HeadStrip` for sign-in and onboarding and `sceneStyle` on the tab navigator for the content region beside the rail.
All three read `useHeadPadding` in `ui/screen-edges.ts`, so there is one strip and one floor under it, and `head-strip.test.tsx` fails if any of the three moves.
Nothing below `layout.bandMediumFrom` changes: at the foot the content region is the whole window less the bar, so a strip kept at the top of it and one kept above it are the same strip.

**Every screen is split into decisions and drawing, and the decisions are where the rules live.**
`apps/app/src/day/`, `apps/app/src/garden/` and `apps/app/src/diary/` are pure TypeScript with no React in them: the day's stack, its order and its cap, the window bar arithmetic, the status hues, the whole garden ladder and its geometry, the diary's chapters, and every sentence the product writes around the engine's own copy.
`apps/app/src/ui/` and `apps/app/src/screens/` draw what those modules decide and hold no rule of their own.
That split is why the four-card cap, the sort-once order, the late-completion list, the three failure states and every count the garden changes shape at are covered by ordinary vitest tests with no device and no renderer, and it stays that way: see "The two test suites" for the narrow case that does mount a component.
The auth flow is split the same way and for the same reason: `apps/app/src/profile.ts` and `apps/app/src/sign-out.ts` hold the rules and take the Supabase and Play Services calls as arguments, so `google-auth.ts` is wiring with no decision in it.
Both return a discriminated outcome rather than throwing, and the screen renders the failure; a promise that rejects into a `void handleX()` is a button that greys out, un-greys, and says nothing.
**Where the design system says two states must not look alike, the shape that tells them apart belongs in the decisions half too**: `apps/app/src/garden/mark-appearance.ts` holds the have-or-need mark's tick, empty box and dashed box, and `mark-appearance.test.ts` deletes every colour from the result before asserting the three are still distinct, in both palettes.
A table can be right while the component ignores it, though, which is what happened on 2026-08-10, so `container-spec-card.test.tsx` mounts the card and reads the same claim off the rendered tree.

**The sign-in screen is drawn by the design system, like every other surface.**
It was not until 2026-08-11, and `app.tsx` said so in a comment; the captain overruled that.
`screens-sign-in.html` states the screen in full and `apps/app/src/screens/sign-in-screen.tsx` is that card, in all four of its drawings: a first run and a returning phone, both at rest, then the same screen while the sign-in runs and when it did not happen.
Which variant is drawn is `hasSignedInBefore` reading Play Services rather than a guess.
One departure from the card is deliberate and written where it is made: the returning variant drops the card's line about how long the gardener has been away, because it is a claim about a garden and nothing signed out has read one.
`apps/app/src/ui/app-mark.tsx` is the mark at the top of it, and it is the leaf alone with no trellis behind it.
The captain settled that slot on 2026-08-12: a sign-in screen is already drawn on the product's paper, so a trellis behind the leaf would be wallpaper rather than a ground, which is the argument the splash had already won.
It supersedes `logo-placeholder.tsx`, which was temporary and is gone.

**The app mark has one source, and two things draw from it.**
`packages/app-mark` holds the geometry: the leaf's two paths, the transform that stands it up, the crop to Android's safe circle, and the three token colours.
`tools/brand` writes the launcher icon, the three adaptive layers and the two splash marks from it at build time, into `apps/app/assets/brand`, and `pnpm brand:check` refuses a file the source would not produce today.
`apps/app/src/ui/app-mark.tsx` draws the leaf on the device from those same paths, so the sign-in screen and `splash-mark.svg` are one drawing rather than two.
It is a package rather than part of the tool because nothing under `tools/` may be a runtime dependency of the app, and because Metro has to bundle it.

**The mark is dimmed in the dark palette and never repainted, so it carries no dark ink of its own.**
`DARK_SCENE_OPACITY` in `packages/app-mark/src/geometry.ts` is the whole of the difference between the two splash marks, and `AppMark` applies that same figure as the drawing's own opacity.
So a request to give the mark a themed colour is a request for a second drawing, and the answer is the opacity that is already there.
`foundations-app-mark.html` agrees, and says so in a rule of its own: its construction guides and its swatch labels are ink on a fixed ground rather than on the canvas, so they carry `--mark-guide-ink` and `--mark-swatch-ink`, which are single-valued and never redeclared for dark.
The light value equals `text.primary` by coincidence, and pointing them at that role would draw them `#f1eadf` on that same pale paper.

**A control that is mid-act draws its working state and is never greyed out.**
`working` on `PrimaryButton`, `ChoiceButton` and `OutlineButton` in `apps/app/src/ui/controls.tsx`: the label becomes a verb the caller supplies, the surface steps one place along its own ramp, and three static pips stand at the control's trailing edge, which is `WORKING_MARK` in that same file.
Where they stand is a departure from `component-controls.html`, `component-sign-out.html` and `screens-sign-in.html`, which all draw the pips after the last word: it is the captain's of 5 September 2026 and is staged in `docs/design-requests/2026-09-05-a-working-control-that-reads-as-cut-short.md`.
An ink fill steps to `action.primaryFillPressed` and a boundary control steps to `bg.sunken`, which is `component-sign-out.html`'s own rule.
The control never becomes a spinner, because the gardener has to still be able to read what they pressed, and it carries `busy` as well as `disabled` so the state is announced and not only drawn.
Greying it out instead drew `action.primaryLabel` on `border.strong` until 2026-08-12, which measures 1.59:1.
`disabled` still exists and now draws what the controls card draws, which is `bg.sunken` under `text.disabled`; it means the control is shut, which a control mid-act is not.

**A marked choice keeps its glyph, and its tick goes to the far end.**
`ChoiceButton` in `apps/app/src/ui/controls.tsx`, and it is two drawings of one rule rather than two rules: a choice carrying no glyph takes its tick leading, in the slot a glyph would occupy, which is what `component-inputs.html` draws on step 6.
A choice that already opens with one keeps it and takes the tick trailing, which `garden-plot.html` calls "the one departure from step 6's marking", because "a second glyph before the words would read as two icons arguing".
The tick replaced the glyph until 2026-08-12, under a firstmate call taken while the design system was silent on the question; the card-corrections push answered it and the code follows the card.
Both drawings are an outline and a tick, which is the part colour alone can never satisfy.
`apps/app/src/ui/controls.test.tsx` reads the marks off the rendered tree in both palettes so the older drawing cannot come back quietly; `ui/purpose-choices.test.tsx` held those cases until 11 September 2026, when the purpose question left the product and took with it the one component that drew them.

**Trailing is a room question and not an ordering one, so the same file reads that half separately.**
The tick is last in the body's own order whatever else is true, and what carries it to the far end is the words beside it growing into the room the body has left over.
That grow belongs on whatever is the direct child of the row the body lays out, because only a direct child of a flex container absorbs its leftover room: `e33a773` gave the words a wrapper to hold the working pips and left the grow one level down, and the tick stood against the words from 24 to 29 August 2026, 137 pixels in from where the card draws it.
Nothing caught it, because the frozen picture of it scored 0.998 and the comparison called it a match; see "Every difference is accounted for before a refreeze" under "The visual harness".
The direct child is the words themselves again since 5 September 2026, when the pips became a mark at the control's own trailing edge and the wrapper they were held in went with them.

**The You tab sorts its rows by what an answer changes, in four groups.**
`component-surfaces.html` states the question and the four tests, in the order it draws them: the first group holds the answers that change what the product plans, the second the answers that change what leaves the server, the third the answers that change only how a stored figure is drawn and never what is stored or planned, and the fourth what is about the account rather than about the garden.
There were three until 22 August 2026 and the third was called `The app`, which grouped by neither subject nor consequence: no question asked of a new setting would have kept a row out of it, and the notices had already landed there.
`apps/app/src/screens/you-screen.tsx` draws them and `apps/app/src/you/copy.ts` names them.
**Each heading is one word from 6 September 2026**, which is `Garden`, `Notifications`, `Display` and `Account` where the card writes `Your garden`, `How I reach you`, `How I show it` and `Your account`.
Twelve words became four, and two of the four sentences that went were a claim about who is speaking rather than a name for what is under them; the captain played the tab on 5 September 2026 and asked for fewer words and for the settings list every other product draws.
A group whose rows all wait on one read is drawn whole or not at all, because a heading over nothing reads as a screen that failed to load; `Garden` is the exception and says why in the code, since its first row comes off a season already on the device.
**Three headings in the whole product are more than one word, and each is exempt by name rather than by the rule being loosened.**
The first is `Notifications` on a phone that will let nothing through, which reads `Notifications, none delivered` there, and the rule yields in that one place because the alternative is a group of rows that reads as untrue.
The second is `None delivered`, which is that same fact said again inside the view that row opens: the bar has already said the subject there, so what is left is the consequence on its own and there is no one-word form of it.
The third is `Resting and removing` on a bed's and a container's own settings, which names two acts rather than one subject, and the two really are one group: they are what stops a bed being planned for, in the order of how much each takes.
Two tests hold those headings and they say different things: `apps/app/src/you/copy.test.ts` counts words, holding every other heading to the rule and naming all three exemptions in `MORE_THAN_ONE_WORD`, and `apps/app/src/ui/every-settings-row-fits-one-line.test.ts` measures every heading these surfaces draw against the heading's own track rather than counting its words, which is what really decides whether one fits.
**The rule reaches every settings heading in the product from 11 September 2026 rather than the You tab alone**, on the captain's own instruction: "Keep setting headers simple and concise for example 'Environment'. Do this for all settings headers going forward, even outside of the garden space."
`EVERY_SETTINGS_HEADING` in `you/copy.test.ts` is that list and it holds a bed's and a container's own headings beside the tab's four and the one the view behind `Messages` draws, and the case beside it builds the real settings surfaces and refuses any heading the list does not hold; see "Every settings heading is one word" for what moved under the gear.
`None delivered` is the one entry that case cannot reach, because the notifications view chooses between a headed group and a bare one inside its own screen rather than in a module a pure test can build, and it is held to all three rules in the list all the same.
**A group may also carry no heading at all**, which is the Account screen's first group, standing under a bar that has already said the word: `PickGroup` in `ui/pick-row.tsx` is where that is argued for, and it is a departure from a card that heads every group it draws.

**The whole tab was rebuilt as a settings list on 6 September 2026, and three screens went with the presses they cost.**
Every row is a name and its answer, and no row carries a sentence explaining the row above it: the tab reads 28 words where it read 55 and where the card's own specimen reads 67, counted between the bar title and the tab bar on the day it was rebuilt.
The city screen, the weekly-time screen and the daily-message screen each held one question the row on the tab had already stated the answer to, so the first press bought the gardener a second reading of what they had just read.
The city row opened the question itself, the weekly band opened the sheet that offers the bands, the daily message turned over in place, and the hour opened the sheet the message screen used to open, which took changing the city from two presses to one, the band from three to two, the message from two to one and the hour from three to two, with a back press saved on each of the three.
**Three of those four moved again on 11 September 2026**, in two directions, and both moves are the captain's own asks of that day.
The weekly band is `Time investment` now and it opens a view of its own, because the captain asked for a figure rather than a band, so the press count stays at two and what changed is what those two presses can say; see "A gardener's time investment is the one input that changes how much work they get" below.
That row costs the tab two words more than it did, so the 28 above is 30 as of that day: its answer moved off the line and under the name, because `Time investment` measures 124.40dp of a 196.00dp track and the shortest phrase the question can now produce is `1 hour a day` at 82.64dp, so nothing it can say fits beside the name and `10 minutes a week` is a caption where `10 minutes` was a value.
The two notification rows and the hour went the other way, onto a view of their own behind one row; see "Notifications are a view of their own" below, which is where the tab's `Notifications` group stands now.
Nothing that was reachable stopped being reachable, no confirmation was taken off anything, and no token moved.
The one warning that changed shape was reshaped rather than kept whole, and what it lost is named rather than claimed back.
A phone refusing notifications earned a screen of a heading, two sentences and a control, and it earned a heading and a row: the `Notifications` group is headed `Notifications, none delivered`, and `Frost warnings` stated `Not delivered` where it stated `Always on` on a phone that was letting messages through.
That heading is still the tab's, and the frost row is a row of the view now and states an answer the gardener can change.
So the consequence is said in five words where that screen said it in nineteen, counting its heading and its first sentence, which are the two parts that said it.
The screen's second sentence, `Your answers are kept and I will use them the moment they are on.`, is said nowhere in the product and is not replaced by a shorter one: the gardener's stored answers stay on the tab and stay pressable, which shows it rather than promising it.
The way out is the row above rather than the deleted control, which is `Phone notifications` opening the phone's own list.
The whole warning was dropped in the first cut and put back over the two review gates of 6 September 2026, because a group headed `Notifications` over `Daily message | On` and a delivery hour states as live facts what a refusing phone will deliver neither of.
The heading is where it is said rather than a row's answer, because `Daily message` carries the press that turns its own answer over, so an answer the phone had written would be a control that could not change what it states; that departure is staged in the design request below, since the card states the same rule on the row.
`docs/design-requests/2026-09-06-settings-that-read-like-settings.md` stages every departure this made from a published card, and it is the settings half of the same playtest the garden space view and the onboarding cut answer.

**A licence document answers nothing, so the notices left that list on 22 August 2026, and on 3 September 2026 they left the product.**
The captain's instruction was that the screen carried information nobody needed, so the row, the screen, its route, `apps/app/src/notices/`, the generated artefact and the package that wrote it all went.
`component-sign-out.html` leaves the Account screen open to growing, and what it grew is a credit: `apps/app/src/attribution-copy.ts` states Open-Meteo and the terms its numbers are published under, beside the version the build is drawing.
It was a block of a legend over a figure until 6 September 2026 and it is a row named `Weather data` now, with the source as its answer and the licence as the one sentence under it.
See "Third-party notices, and the screen that carried them" below.

**Two rows the card had always drawn were built with the regrouping**, so the list was reordered once rather than twice.
The time question is the second row under `Garden` and it has taken three shapes: it opened setting up's weekly question with the counter taken off, in `apps/app/src/screens/time-budget-screen.tsx`, until 6 September 2026; it opened the sheet that offers the bands directly from then until 11 September 2026, and that screen went with the first of those changes; and it is `Time investment` now, opening `apps/app/src/screens/time-investment-screen.tsx`.
`set_time_investment` in `0053_how_much_time_a_gardener_will_give.sql` is the write, through `apps/app/src/you/use-time-investment.ts`, which puts the week back where the account still has it when the account refuses it, for the reason the daily message does.
`set_time_budget` in `0034_a_week_can_be_changed.sql` is untouched and still writes the band, because setting up still asks one; `0053` is additive, so that function keeps its signature and now writes both the band and the three columns beside it.
Until `0034` `create_garden` was the only writer and the answer given at setting up was the answer a gardener had for good.

**The bands were a row of choice controls on both of those surfaces until 5 September 2026**, when the captain's playtest asked for a drop-down, and both moved on the same day because they are one question drawn twice.
Setting up states the band that stands on one `PickRow`, and `apps/app/src/ui/time-budget-picker.tsx` is the sheet that row opens; the departure from `scenario-onboarding.html` and `component-surfaces.html`, which both still draw three choice controls, is staged in `docs/design-requests/2026-09-05-where-the-list-of-bands-belongs.md`.
**The second of those two surfaces was the You tab, and it was one for five days.**
The row was a screen deep until 6 September 2026 and opened that same sheet from then until 11 September, when it stopped asking for a band at all, so the sheet has one reader now and `apps/app/src/screens/onboarding/plan.tsx` is it.
**Adding a band is a change to `data/enums/weekly_time_budget.yaml` and `TIME_INVESTMENT_BY_WEEKLY_BAND` and nothing else**, which is what the drop-down was built for: the list, its order, its accessibility and every test of it read `WEEKLY_TIME_BUDGET_VALUES` and `TIME_BUDGET_ANSWER` rather than a count of bands.
That was proved the day after it was built, and it is why the two bands the captain approved on 5 September 2026 changed neither screen, nor the sheet, nor a test of either.
The table it was a change to was `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET` until 11 September 2026, when the planner stopped reading a band at all: a band now says how many minutes a week it means and the curve answers the cap from that, so what a new band needs is its own figure rather than its own number of jobs.
**There are five bands, and the caps they come to are 2, 5, 7, 9 and 10 jobs a week in band order.**
`ten_minutes`, `thirty_minutes`, `one_hour`, `two_hours` and `hour_plus`, ordered low to high because an unanswered question falls to the lowest.
The two middle ones are the captain's decision of 5 September 2026, taken because the step from thirty minutes to the band above it doubled the work handed out and was the coarsest step in the product.
`hour_plus` is the top band relabelled and never renamed: a Postgres enum label is its own sort order, no additive statement can move one that has shipped, and every profile row recording it means the top band either way, so what changed that day is the words a gardener reads and never the answer stored under them.
Two new labels are two `ALTER TYPE ... ADD VALUE` statements, and `pnpm enums:generate` wrote them itself into `supabase/migrations/0049_enum_catchup.sql`; see "The generator now writes its own catch-up step".
**Whether a cap binds is measured rather than assumed**, and `packages/task-engine/src/every-weekly-band-binds.test.ts` is that measurement.
It walks a real week through `replaySeason` at each band, and every one of the five releases exactly its own cap, over one bed and over three alike, while the same bed with nobody asked releases 19 in its first week against the 21 `maxReleasedPerSpacePerDay` allows across seven days.
So the weekly cap is the binding cap at every band, the two new bands really do change what a gardener gets rather than reading as the top one, and it is only above the top band that a number would bind on nothing.
It asks the planner in the planner's own terms since 11 September 2026, through `minutesAWeekForBand`, so what it measures is the curve at each band's figure rather than a table keyed on the band; the five numbers are unchanged, which is what makes that move a migration rather than a retune.
That supersedes the reading recorded on 13 August 2026 that past an hour the caps that already exist bind first, which this test measured and found false.
The one thing that is measured rather than derived is whether a band's words fit the row: `apps/app/src/ui/every-pick-sheet-label-fits-one-row.test.ts` puts every label this sheet and the hours' can draw against the real face at the narrowest width a container is drawn at, and the five bands measure 187.46, 187.46, 151.74, 160.32 and 191.34 against a 196.00 track.
The top band is the one of them whose wording was chosen by that measurement rather than by taste: `More than two hours a week` measures 209.42 and wraps, so the label takes the digit form the other four already use, which `hoursPhrase` composes.
**Setting up's weekly question gained a `Next` with the sheet**, because a sheet records without moving a flow on and no sheet in this product advances one; `TimeFoot` in `apps/app/src/screens/onboarding/plan.tsx` commits the band the row states, so a gardener who never opens the list still records the lowest, which is what `timeInvestment` being in `ALWAYS_ASKED` requires.
That fall is the catalogue's own rule rather than the screen's: `data/enums/weekly_time_budget.yaml` is ordered low to high "because an unanswered question falls to the lowest band", `TIME_INVESTMENT_UNTIL_ASKED` in `packages/domain/src/time-investment.ts` is the one reading of that order on the account's own road, and `TIME_BUDGET_OPENS_AT` in `apps/app/src/onboarding/answers.ts` is the name setting up reads it by.
`CLOSE_AND_KEEP_THE_TIME` is that sheet's scrim, marked as an extension where it is written; see "So every scrim carries a name".
Bright light was the second row under the group now called `Display` and it is gone, on the captain's playtest of 3 September 2026: "no one knows what that is and it's hard to understand", and a setting whose subject a gardener cannot name is a setting they cannot answer.
`apps/app/src/bright-light.ts` went with it, along with `allowedOverride` in `apps/app/src/ambient-scheme.ts`, which is the only thing that answer ever gated, and `BRIGHT_LIGHT_KEY` in `device-keys.ts`.
**Nothing else in `ambient-scheme.ts` moved, and that is the whole of the care this removal needed**: the two ceilings, both readings and `resolveScheme` are `foundations-dark-theme.html`'s own rule that theme is a condition rather than a preference, so what the answer used to hold back now runs for every gardener and a dark screen is still never drawn into sunlight.
The one-time band that card also draws, said on the day the first time the light overrules somebody, is **not built**; it is a slot on the day's band stack and a stored date that moves one way, and it is queued work rather than a decision.

**A gardener can change their city, and what a change reaches is a new bed and nothing else.**
Setting up has always printed "Wrong city? You can change it any time" and nothing anywhere changed it, so the screen behind the first row of the tab was one disclosure and a back control.
The captain settled the whole shape on 24 August 2026, in `screens-your-city.html` and `garden-space-settings.html`: changing the city affects new garden spaces only, every existing space keeps the city it was created with, and no planned season is re-derived or re-planned.
That is what makes the promise keepable, because a plan cannot move under a gardener who is halfway through a season.
`apps/app/src/you/city.ts` is the answer, `you/change-city.ts` is the flow, `you/use-change-city.ts` is the edge, and `screens/change-city-screen.tsx` draws the question and the give-back.
**Nothing in that road can re-plan, which is a property of the shape rather than a rule anybody keeps**: `cityOf` reads and a change writes one value, and no season is built anywhere in it.
`apps/app/src/you/city.test.ts` holds the acceptance the decision turns on, over a garden that is already planted.

**A gardener who has never changed it has a city all the same, and it is the garden's own.**
`cityOf(season, stored)` falls back to the first space's location and the season's own guarded cell, so every reader states a city from the day the garden exists and a change is what replaces it.
That is why nothing about an existing garden reads differently: the same three facts the You tab's own row, the question that changes it and `onboarding/carry-over.ts` already read, from one function instead of three.
It had a screen of its own between the row and the question until 6 September 2026, which stated the city and the zone and offered one control; `apps/app/src/you/place.ts` was what it read and it went with it.

**It is a device key and not an account column, and that is named rather than excused.**
`ACCOUNT_CITY_KEY` in `apps/app/src/device-keys.ts`, owned by the gardener so a sign-out clears it, with `you/city-store.ts` around it.
There was no write path to reach when it was built: `0033` failed against the development project and `0035` was written and unapplied, so a new function would have failed on every project the app could reach.
That is gone, measured with `pnpm db:drift` on 29 August 2026: both hosted projects were level at 45 migrations, so a migration adding a setter could be applied to each of them.
So the key stays a device key because that is what is built rather than because nothing could hold it, and moving it onto the account is now a migration and the two runs of `pnpm db:migrate` behind it.
The cost is stated: a gardener who changes their city and then reinstalls describes their next bed against the city their garden is in.
It is the same shape `garden/measured-cells.ts` is in, and it goes onto the account with the migration that carries it.
So the only thing that can refuse a change is device storage, and a refusal is said rather than swallowed: `useCity` puts the held city back and the You tab draws the card `component-surfaces.html` already draws over the two unit rows, above the group the answer is in and with no control of its own.
It was `screens/place-screen.tsx` that drew it until 6 September 2026, and that screen went with the press it cost.
`couldNotSaveCity` is that sentence and it is an extension, because the card publishes no failure at all; see `docs/design-requests/2026-08-24-changing-the-city-a-new-bed-is-planned-against.md`, which holds the four gaps the built screens ran into.

**The first row under `Garden` is named `City` and states the city, and the zone is not on the tab at all.**
It led with the zone until 24 August 2026, which is something the product worked out rather than something the gardener said, and it is why somebody who had moved could not find where to say so; the city led it with the zone and the frost date under it from that day until 6 September 2026, when `zoneAndFrostLine` went with every other line that explained the row above it.
The city stands under the name rather than beside it, because a geocoder wrote that label and nothing here can measure text it did not write; `ui/every-settings-row-fits-one-line.test.ts` is where that rule is written down and where the name half of it is measured, `CITY` in `garden/copy.ts` is the one place the word is written, and `screens/you-screen.test.tsx` holds the row.

**The screen that row opens is titled from that same constant, and a screen title is held to the rules a row name is.**
The captain's playtest of 11 September 2026 met a header reading `Your city` over a row named `City` and asked for the word the row uses.
It is `CITY` rather than a second literal, so the row and the screen it opens are one name and renaming the row renames the header; `PLACE_TITLE` in `you/copy.ts` is deleted rather than reworded.
**What let it ship is that no title was in any list**: `apps/app/src/you/copy.test.ts` holds every row name and every group heading to three rules, which are no question mark, nobody's voice and at most two words, and `Your city` breaks the second of them and was in neither list.
`EVERY_SCREEN_TITLE` in that file is the second list, holding every title the product writes down to those same three rules, and it asserts that the city screen's title is the row's own constant rather than a string that agrees with it.

**A screen that hand-rolls its frame has nothing to check its own spacing against, and the city screen was the one surface spending neither figure.**
`PushedScreen`'s `body` and `OnboardingFrame`'s `stage` already agree that a centred answer stands `layout.screenGutter` in and `tokens.space.lg` under the bar, and that a list stands under `tokens.space.md` instead through `bodyListed` and `stageList`.
`screens/change-city-screen.tsx` draws its own bar, scroll and foot, so it agreed with neither: its question sat at `space.xs` with no top padding at all, and `ContentBlock` and `BackBar` add nothing under the bar, so the gap really was nought.
It spends both figures since 11 September 2026 and its give-back takes the listed one.
**It is deliberately not converted to `PushedScreen`**, because that frame sets the foot's own inset and top padding too, so the conversion is a change to the screen rather than to its spacing; that screen and `AccountScreen` are the two that hand-roll what the frame already states, and folding either in is its own piece of work.
`docs/design-requests/2026-09-11-a-city-screen-named-after-the-row.md` stages both departures and names `city` as the baseline they make stale.

**A bed says which city it is in on its own settings, and never offers to move.**
`apps/app/src/garden/space-city.ts` is that row and `garden-space-settings.html` is why it is read-only: "a bed somewhere else is a new bed".
It is the stated row `PickRow` already draws for a row with no handler, which is the rule that a mark promising a destination is drawn only where the destination exists, and it is never greyed out because nothing about it is shut.
It was a row at the foot of the space itself until the settings screen existed, and `spaceSettings` reads it through that one function rather than building it again, because the card puts it in the group of three that stay as they are and one row written twice is two places for it to disagree about the same bed.

**A bed in the city the gardener changed to is written with a place of its own.**
`add_space` takes no climate cell, so joining the `locations` row the account already holds would file the new bed under the old city's climate and plan it against frost dates that are not its own.
`FlowOptions.gardenCell` is what `handOver` in `apps/app/src/onboarding/use-onboarding.ts` compares the answered place's cell against, and a bed that differs takes `create_garden` instead, which is one `locations` row per city rather than per bed.
The cells are compared and never the labels, because the cell is what a bed is planned from and two names for one rounded coordinate are one climate.
`onboarding/finish.test.tsx` presses both routes.

**One residual is left open and is stated rather than worked around.**
A bed created after a change gets the new city's location, its account row, its cell and its shortlist, and the garden-wide plan still runs on the season's original climate and forecast.
`SeasonInput` takes one `climate` and one `forecast` for the whole garden, so a garden in two cities needs per-space weather, and that raises product questions the design system has not answered: which weather the day header shows, and which climate cell the season sheet counts the growing left from.
It is a decision before it is a refactor, so nothing here guesses at it.

**Signing out lives on the Account screen, one press behind the You tab's last row.**
`apps/app/src/screens/account-screen.tsx`, pushed over You by the stack in `navigation.tsx`, per `component-sign-out.html`.
It is the outlined control and not the quiet one: signing out is a way out of the product rather than a way out of a screen, and it must not wear the smallest control in the set.
Nothing is confirmed, because the garden is not on the phone and the next sign-in brings it all back.

**That screen is a list of rows from 6 September 2026, and it was three stacked blocks before it.**
The address, who the gardener signed in with, the version and the credit each stood in a block of a legend over a figure, and each is a `PickRow` now stating its answer beside its name, so the screen the account row opens reads the way the tab that opened it does.
It reads 30 words where it read 33 and saves no press, which is the point rather than a shortfall: the rows were already stated and what was wrong was that one surface drew two kinds of thing.
The address is the row a gardener can be told nothing about, so `no email on this account` is that row's caption where the session carries none, and it is one of the screen's three captions rather than the exception: the licence under `Weather data` is the second, and the sentence saying what goes under the row that ends the account is the third.
**Nothing about deleting the account moved**, so the typed confirmation, its own step clear of the keyboard and every guard of PR 359 are exactly where they were; the row that leads to it is the row it always was, with the sentence saying what goes still under it, because a destructive act keeps every guard it has.

**A sign-out is two acts, and only the first of them decides the outcome.**
`performSignOut` in `apps/app/src/sign-out.ts` answers `failed` when the session refused, because the gardener is still signed in and the control is the retry; it answers `signed-out` with a `note` when the session went and the cached Google account stayed, because there is nothing left to press.
By the time that note exists the account screen has been replaced, so `apps/app/src/sign-in/landing-note.ts` carries it across to the sign-in screen, which says it on the band in place of the provider line.

**Every destructive act in the product goes through one confirmation, and it is one surface with four callers.**
The captain's ruling of 24 August 2026, section 5 of `data/trellis-captain-decisions/2026-08-24-mvp-scope-and-garden-spaces.md`, drawn in full by `component-confirm-destructive.html`.
`apps/app/src/removal/` is the decisions half and `screens/removal-screen.tsx` draws it: the ask, a ruled block in the `status.due` hue saying what goes with it, the act, and the way back, with both answers as choice controls because no screen in this product carries two filled buttons.
A caller fills in the thing being named, the counted rows, the closing sentence and the two labels, and nothing else on the screen is a caller's to set.
It is registered on a root stack above the tabs, in `navigation.tsx`, because the card gives it the whole screen and a route on a tab's own stack would keep the bar or the rail beside it.
All four callers have a door: deleting an account is the last row of the account screen, deleting a space is the last row of the bed's own settings, taking a container out is the last row of the container's own screen, and taking a plant out is what follows the gardener answering that a crop is finished.
The last two were built and unreachable until 24 August 2026, when the two screens `garden-containers.html` and `voice-is-it-finished.html` hang them off were built.
**The write is awaited and never queued**, which is the one place in the app an answer does not reach the device first: a deletion that stands on the phone and never reached the account is a garden that comes back on the next handset, so the season is folded only after the account says yes and a failure leaves both copies exactly where they were.
**The last garden space is refused rather than deleted, and that refusal is the app's alone.**
A season names at least one and `spacesOf` states that as a type, so the device could never fold that removal in; `theLastBedStays` in `removal/write.ts` refuses the act before the account is told anything, because `archive_garden_space` refuses nothing of the kind and the write would otherwise land.
See "A gardener's only garden space cannot be taken out" above.
The failure card then says the row's own sentence rather than the one about signal, which `failureFor` in `removal/ask.ts` decides off that same `isTheOnlySpace` judgement: signal is not what stopped it, and a retry against a refusal no signal clears is the dead end `garden/read-failure.ts` was corrected for one screen along.
`docs/design-requests/2026-08-24-taking-something-out.md` holds that and every sentence the design system has not published.

**Deleting an account is typed out first, and no other caller is.**
The captain asked for it on 3 September 2026, over a card that refuses a typed name by name, and where the captain and a card disagree the captain wins.
`apps/app/src/removal/typed-name.ts` is the rule and it is the account alone, because that is the one caller that really deletes anything and the other three keep the diary and can be described again.
The phrase is `WORDS_BY_KIND.account.act` read back rather than a second copy of the same three words, so the field can never ask for words no control on the screen names.
**Case and surrounding whitespace are forgiven and nothing else is**, on the captain's own reasoning that a phone keyboard capitalises the first letter by itself and failing a gardener for that is a trap rather than a safeguard; a partial match is refused, or the field is a formality.
**It is a refusal and not only a drawing**: `useRemoval` will not run the act while the words do not match, so a surface that came to draw the control differently could not reach the deletion, and the shut `ChoiceButton` is the drawing of that refusal.
Nothing was invented for it: the field is `component-inputs.html`'s own and the act stays the choice control the confirmation already draws, because the token set names no destructive colour role.

**That field is a step of its own from 5 September 2026, and the screen behind it draws no answers while it is up.**
The captain playtested it and found two things: the keyboard covered the field, and the phrase to type blended into the sentence asking for it in the dark palette.
So pressing the act control raises the step rather than running the act, which is `RemovalHandle.begin` deciding between the two, and the step carries the whole frame: the ask, the field, the ruled block saying what the act costs, and the same pair of answers, while `RemovalScreen` gates its own foot off, so the act and the way back are on the glass once rather than twice.
**The block is on the step because the press that cannot be undone is made there**, and it is the confirmation's own block rather than a shorter account of the same garden: the same `status.due` rule over the same counted rows and the same closing sentence, so every counted thing is named again, no count is dropped and no word is reworded.
It stands under the field rather than over it, which is what keeps the whole of it clear of the keyboard: the question and the field stay at the top of the step where a keyboard can never reach them, so a block of any height costs them nothing, and the act is pinned under the block so it is still read before the press.
**It is a modal and never a sheet**, on `component-naming.html`'s own reasoning that "a scrim over a half-typed name is not a way out, it is a way to lose it", which holds harder here because this field is the guard on the one irreversible act in the product.
So it draws no scrim at all, and it offers one labelled way out, which is the caller's own `wayBack` control and still leaves the whole flow.
**The phone's own back gesture closes the step alone**, through `onRequestClose` answering `RemovalHandle.stopTyping`, which gives the ask back with the words still in the field and refuses while the write is in the air.
That is the same sentence that refuses a sheet here, said about a gesture: an edge swipe is at least as easy to make by accident as a scrim tap, so answering it with the way out would lose a half-typed name by the other door.
Material Design's full-screen dialog is the named convention, and the shape inside it is the naming card's: the question at the top, the field under it, the controls pinned at the bottom, with a `KeyboardAvoidingView` lifting them clear.
**Why that lift is needed at all is the platform rather than this screen**, and it falsifies the premise `naming-screen.tsx` had recorded: React Native 0.86.2 enables edge to edge unconditionally where the app targets SDK 35 or later on Android 16 or later, an edge-to-edge window is never resized for the keyboard however `adjustResize` is set, and `ReactModalHostView` enables it on the dialog window too, so a modal is in the same position rather than a way out of it.
That screen had carried the defect since it was built on 19 August 2026, and stood a week more after the premise was measured false, and it is corrected on 12 September 2026, by the lift this step already spent being lifted out of it rather than written a second time; see "A field a gardener names something in stays on the glass" below.
**The phrase stands on a line of its own directly over the field, and it is marked in ink and never weight.**
The ink half is the figures table's own rule of 24 August 2026 said about a sentence: the instruction stays `text.secondary`, the phrase takes `text.primary`, and `titleSmall` carries both, so the weight and the size are one throughout and the whole sentence is still the field's accessibility name.
The line is the half ink cannot carry, and it is why the fix is layout rather than a token: the two inks separate by 2.14:1 in light and 1.70:1 in dark, so a mark made by ink alone is faintest in exactly the palette the captain reported, while position does not vary by palette at all.
It is GitHub's own delete-repository shape, which writes the instruction, puts the words to type on their own line, and then the field; Vercel and Stripe draw the same.
`apps/app/src/removal/typed-label.ts` derives those lines off the label the phrase was built into, and `typeToBeSure` closes its sentence on the phrase so the split gives the instruction and then the phrase rather than a third line trailing after it.
Both inks clear the design system's own body floor of 7:1 against the canvas in both palettes, so what the captain met was hierarchy rather than a contrast failure; whether the system should publish a floor for one run of text against another is a question for the system rather than something this screen can answer.
`docs/design-requests/2026-08-24-taking-something-out.md` stages every departure and names the two cards that are now wrong.

**Notifications are a view of their own, and every one of them is adjustable.**
`apps/app/src/screens/notification-settings-screen.tsx` is that view, `apps/app/src/you/copy.ts` holds every word of it, and `Messages` is the one row of the You tab's `Notifications` group that opens it.
**The view is titled `Messages` too**, which is the rule the city screen was corrected to on the same day: a screen takes the word on the row that opens it rather than the heading over that row, because a gardener who presses one word and arrives at another has been told the screen is somewhere else.
`EVERY_SCREEN_TITLE` in `apps/app/src/you/copy.test.ts` is where that is held, and it is a check to satisfy rather than one to relax.
The captain played the product on 11 September 2026 and asked for two things: notifications comprehensive and in a view of their own reached by a row on the You tab, because there will be more options later; and the defect under it, which is that "frost warnings cannot be changed, we should allow the user to change that. Every notification should be adjustable."
**So the view is a list over a catalogue rather than a set of rows laid out by hand.**
`NOTIFICATION_KIND_VALUES` is what it walks, `NOTIFICATION_KINDS` in `@trellis/domain` says each kind's own opening position and whether the chosen hour governs it, and `NOTIFICATION_KIND_LABEL` says what a gardener calls it.
All three are total over the enumeration, so a kind added to `data/enums/notification_kind.yaml` is a typecheck failure until somebody has said those three things, and then it is a row here with no screen touched.
A kind cannot be left off by omission, which is the only way the captain's instruction stays true as the product grows, and it is what the row on the tab was built to hold rather than a screen that has to be laid out again.
**The frost row is a row like any other**, stating `On` or `Off` beside its name and carrying the press that turns it over, where it stated `Always on` and carried no handler at all.
It had to be a fact rather than an answer because `0016` gated the two digest channels on one column and gated the interrupt on nothing; `notification_preferences` holds one row per kind, so the two are the same question asked twice.
**The card refuses a bare switch and no row here is one**, which is the half of `screens-daily-message.html` worth keeping: its objection is that a toggle states one of the two answers and leaves the gardener to work out the other.
Every row states its own answer in words instead, which is what makes a list of kinds readable at all.
What the card argues beside that, which is that the other answer is the one that matters "because a frost warning comes either way", is what the captain reversed: it came either way only because nothing could turn it off.
**The hour is drawn under the kind it governs and only while that kind is on**, and which kind that is comes off the catalogue rather than out of a condition written on the screen, because `profiles.digest_hour_local` is one hour for the account and a frost warning fires on the night the frost falls.
**What a refusing phone costs is said on the group's own heading at both grains.**
The view's group is headed `None delivered` and opens on `Phone notifications`, which opens the phone's own list; the tab's group is headed `Notifications, none delivered`, which is the whole of what the tab says about it now that the group under that heading is one row.
Every row keeps the answer the account holds and keeps its press, because those answers are the gardener's own and are true as answers: what would be false is reading them as live, and a heading is what a group is read under.
Writing the fact into a row's answer instead is refused because each of those rows carries the press that turns its own answer over, so an answer the phone had written would be a control that could not change what it states.
`docs/design-requests/2026-09-11-every-notification-is-the-gardeners.md` stages every departure this makes and every string it adds, and `docs/design-requests/2026-09-06-settings-that-read-like-settings.md` is the one before it, which records the screen these answers came off.
That file is the hours and their bound alone since 5 September 2026: `apps/app/src/ui/pick-sheet.tsx` is the drawing under it, lifted out whole the day the weekly time budget asked for the same shape, so the two questions are one arrangement rather than two and a third would add no chrome of its own.
**The hours were fourteen rows on the screen itself until 3 September 2026**, when the captain's playtest called that list a waste of the screen and asked for a dropdown instead.
The list inside the sheet is the card's own, unchanged, because the card's reasoning against fourteen buttons was never about where the list stood: it still opens on the hour that stands, and it still says where it stops rather than reading as a list that failed to load the rest.
The card draws the list on the screen and argues for that arrangement in its own words, so the departure is staged in `docs/design-requests/2026-09-04-where-the-list-of-hours-belongs.md` rather than left silent.
`CLOSE_AND_KEEP_THE_HOUR` is that sheet's scrim, marked as an extension where it is written; see "So every scrim carries a name".
`set_notification_preferences` is the write, through `apps/app/src/you/use-reach.ts`, which rolls every answer back when the account refuses one, because nothing is marked until it is stored and the rows are themselves the retry.
So the failure card carries no control, which is what the card says, and its sentence names no kind: one write carries them all, so naming one would be true about one row and silent about the others.

**Whether the phone will let a message through is followed, not read once.**
`apps/app/src/notify/permission-watch.ts` is the rule and `use-permission.ts` is the edge, in the same shape the clock and the reachability watch are: one module-scope store, asked again on every return to the foreground, because leaving for the phone's own settings and coming back is the whole of what the refused state asks for.
Anything other than `granted` is the refused state and nothing branches on `canAskAgain`, which the card states outright.
It changes three surfaces: the group heading and the way out of it on the notifications view, the same heading said again on the You tab, and the promise sentence over the hours.

**Every key the app writes on the device is declared in `apps/app/src/device-keys.ts`, with an owner.**
A `gardener` key holds something one person told the product and is cleared by the last step of `performSignOut`, and only where the session that reaches it was really released; see "One owner for the departure".
A `handset` key describes this phone and survives, which today is the theme choice and the name this installation is measured under.
The two unit settings are a gardener key, and what is under it is a copy of the account's own answer rather than the answer itself; see "The two unit settings live on the account".
A store takes its key from that module rather than naming one, and `device-keys.test.ts` reads the app's own source to prove it: a key literal anywhere else, or an `AsyncStorage` call passing something the registry has not classified, fails the build.
A gardener key stays on the phone where the session that reaches it is still held, and what protects the next gardener then is `settleHandset` in `apps/app/src/garden/claim.ts`, which is keyed on the auth user id and clears a garden another gardener claimed.

**A failure the app has to say is `FailureCard` in `apps/app/src/ui/statements.tsx`**, which is `component-states.html`'s ruled card: the agent's own heading, the reason under it, and at most one action.
The rule down its side is a hue axis rather than a fixed colour, defaulting to the rust of a failure, because not every case it draws is one; see "The fifth absence is the Tasks stack's", and the bed that cannot hold a tick under "Adding a plant to a space that already exists".
It goes above the control that failed, never under it, because that control is the retry the message offers and a reason printed after it is a reason read too late.
No code reaches the surface, and `voice-rules.html` bans _error_, _invalid_ and _failed_ by name.
`apps/app/src/notice.ts` ranks the six things it can say, and a refused answer is the one that carries no action at all: something else settled that job first, so there is nothing to try again and the card says what the record holds instead.

**A message is not a card, and it goes away on its own or under a finger.**
The captain's playtest of 11 September 2026 met both halves of it at once: "For all error messages and toast messages, they should be dismissed automatically after a small duration or when the user swipes on it. Also the UI of an error message or toast message looks exactly the same as our card or list item, make them visually distinct, a toast and error alert should not look the same as our cards."
The drawing half was measurable rather than a matter of taste: `ds-shared.css` writes `.card.ruled` as `.card` plus a left rule, so a failure really was the task card's own surface, corner, boundary and shadow with one edge changed.
It is drawn on the hue's own surface now, in `status.<hue>.line` at `radius.sm` with no shadow and the heading and the sentence both inked `status.<hue>.ink`, which is the band's own recipe said about a component that carries a heading and may carry a control; nothing was minted for it and no hue ramp moved.
That is also what settles the two weights, because both were already two components and only one of them was on the status palette: `Band` is a row with a mark and one sentence for a fact nobody can act on, and the ruled message is a heading, a sentence and at most one control for something that went wrong.
**The design system publishes no toast at all**, swept on 11 September 2026 over the vendored cards, `docs/` and the tokens: no transient surface, no duration for one standing, and no swipe anywhere but the phone's own system bars.
So every figure the behaviour spends is named in `docs/design-requests/2026-09-11-a-message-that-is-not-a-card.md` rather than taken from a card.

**How long a message stands is read off what it says, and `apps/app/src/message/dismiss.ts` is the whole rule.**
`lingerFor` counts the heading and the sentence at `READING_CHARS_PER_SECOND`, which is 200 words a minute at 6.1 characters a word, and holds the answer between Material Design's own short and long snackbar figures.
`LONGEST_MESSAGE_CHARS` is what the ceiling is sized against rather than a figure chosen beside it: a heading and a body are capped by `renderRule`, so the longest message this product can raise reads in 9.4 seconds and the ceiling is a bound rather than a cut.
**A message carrying its own action does not take itself away**, which is `leavesOnItsOwn`: the captain asked for a duration or a swipe, and where the message holds the one control that would put the failure right, a duration would take the retry off the screen while the gardener was reaching for it.
**A failure that is the whole of what a screen has to say is not a message at all and is `StandingFailure`**, which is the same card with no shell around it: `screens/missing-answer-screen.tsx` and `screens/garden-out-of-reach-screen.tsx`, where the card is the whole screen, `MissingAnswer` in `ui/onboarding.tsx`, which is the whole of three steps of setting up, and the refusal on the plant list in `screens/onboarding/crops.tsx`, where letting it go would put the refused control back.
Which callers those are is deliberately not counted here or in `ui/statements.tsx`, because a counted sentence about a list that grows goes stale in silence: `apps/app/src/a-failure-that-is-the-whole-screen.test.tsx` measures it instead, by dragging one finger across every screen body of that shape and finding the heading and the reason still there.

**The gesture is core `PanResponder` and the movement is core `Animated`, because a new native module moves the EAS fingerprint.**
`apps/app/src/ui/message.tsx` is the shell and it decides nothing: how long the message stands and how far a finger has to push it are both the pure module above.
The claim waits for more than Android's own 8dp touch slop across and more across than along, so a press on the one control a message can carry still reaches that control and a scroll that began on the message is not stolen; the message goes at `touch.min` of travel, in either direction, because the swipe says take this away rather than naming a side.
Leaving spends `motion.duration.transition` on `LEAVING` and a push that did not go far enough comes back on `motion.duration.feedback` on `ARRIVING`, both through `motionDuration`, so a phone asking for reduced motion still has the message leave rather than slide.
`apps/app/src/ui/message.test.tsx` drives the responder the way React Native dispatches one, with real touch-history events, because `PanResponder` builds its own gesture state and ignores anything a test hands it beside the event.

**The reason behind a failure goes to the log, and `apps/app/src/log.ts` is the only place the app writes one.**
`component-states.html` and `scenario-add-space.html` both say it: "No code on the surface; the code goes to the log", so the card carries the gardener's own words and the reason is read in `adb logcat`, in the Metro console, or in the browser console under the visual harness.
It is one function rather than a reporter, because nothing collects anything off a handset yet.
`writeGarden` in `apps/app/src/onboarding/publish.ts` is the first caller and it logs on its way out rather than at the call site, because the call site is where the reason was dropped for four days; that module also records what the app deliberately does not say on screen and which design request is waiting on an answer.

**A launch that goes wrong says what went wrong, and it takes three layers to cover the load.**
`apps/app/src/crash/` is the whole of it and the captain asked for it on 1 September 2026, after the build on their handset crashed on launch and said nothing at all: there was no screen, no log a maintainer could reach and no way to tell an environment fault from a native one, so the diagnosis was reading the shipped APK by hand.
**An error boundary on its own would not have covered it**, which is the sentence the whole shape rests on: `apps/app/index.ts` does real work before React exists, so a module body under the app throwing kills the launch at a point no boundary is running.
So the three layers are the entry, the boundary and the runtime, and each catches what the ones beside it cannot.
`rootComponent` in `apps/app/src/boot.ts` wraps the load, so a throw there registers a root component that draws the crash instead of the app, and something is always registered.
`CrashBoundary` in `crash/boundary.tsx` stands outside `ThemeProvider`, `SafeArea` and `BundledFontGate` alike in `app.tsx`, because each of those is a thing that can throw and a boundary inside one cannot catch it.
`watchForFatalCrashes` in `crash/fatal.ts` takes over the runtime's global handler for whatever reaches neither, and a fatal error stops there rather than being passed on, because React Native's own handler calls the native reporter and a release build closes.
It reads the handler off `globalThis` rather than naming `ErrorUtils`, so a runtime without the polyfill simply has no third layer instead of the guard becoming the crash.

**Nothing about a crash leaves the handset, and that is a decision rather than an absence.**
No network call, no crash reporter, no analytics event, not now and not behind a flag; `apps/app/src/log.ts` still gets the stack, so `adb logcat` reads it exactly as before.
The screen states what was thrown, where it stopped and which build is drawing it, every line of it selectable so the captain can copy it out by hand.
`crash/build.ts` reads the build identity behind its own `try` and through a deferred `require`, because a native module's module body is one of the things that can be what threw.

**The crash screen cannot use the design system's own machinery, and every departure is written down.**
`crash/crash-screen.tsx` restates `.card.ruled.late` out of `@trellis/design-tokens` rather than drawing `FailureCard`, reads the palette off `useColorScheme()` rather than `ThemeProvider`, keeps a flat head strip rather than the safe-area insets, and draws text steps alone and never a display step.
That last one is load bearing rather than taste: a display step names the bundled serif, and one of the things this screen exists to survive is `BundledFontGate` throwing, so a heading in the serif would be a crash screen that cannot draw itself.
`docs/design-requests/2026-09-01-the-app-could-not-start.md` stages all four departures and the five strings, because the design system draws no such screen.

**The task detail view is a screen pushed over the Tasks tab, never a fifth destination.**
`apps/app/src/screens/task-detail-screen.tsx` is reached by tapping the card on the day and left by the back control in its own bar, and the tab bar is not drawn while it is up.
`apps/app/src/day/detail.ts` decides everything on it, and the figures table is the part worth knowing: each row comes from a dotted path the generator cited in `justification.crop_fields`, read out of the curated record behind that job, so a figure the record does not publish or that its own basis says is counted from somewhere else is absent rather than estimated.
There is no second list of what a template ought to show, because a second list drifts away from the first.
The technique behind a figure and the reason a job is being asked for now are two closed disclosures that open in place, and both the day's card and this screen file an answer through `apps/app/src/day/use-answering.ts`, because the design system says they are one action.

**Two surfaces state a figure in the design system's `table.data`, and exactly one component draws it.**
`apps/app/src/ui/figures-table.tsx` is that component and `apps/app/src/figures.ts` is the row it takes: a name, and an answer as runs, where a run is either a measurement or the words standing around one.
The task detail view and the confirmation that takes something out both write that row, and neither of them draws a table.
The city screen was one of them until 3 September 2026, when the captain's playtest took both frost bands off it, and onboarding's read-back was one until 5 September 2026, when the playtest of that day took the read-back out of setting up altogether.
The runs are what let one row say `1.5 m` **by** `1 m`, and the read-back had hand-rolled a second table until 2026-08-22 because the row could not say it: that copy drew no hairline under any row and halved the cell's padding, which made the card 55dp shorter than the drawing of it.
**Every step of `table.data td`'s `padding: 8px 12px` belongs to the cell, and the row carries the hairline and nothing else.**
`CELL_PADDING` in that component is the pair, `space.xs` above and below and `space.sm` at each end, so the 12 is spent twice between two neighbouring cells and once at each outer edge of the table.
Both halves sat on the row until 24 August 2026, the 12 as a `gap`, which spends it once across the middle and nought at the two ends: the figure sat hard against the card's right edge and the hairline started where no cell did.
Captain's decision of the same day, restating what the card already drew.
A caller holds no margin over the table, because the first cell's own padding is the gap to whatever stands above it.
**How the table marks a measurement out is settled and it is ink, never weight**: the row name is `text.secondary`, the figure is `text.primary`, and the weight is one throughout.
The captain settled it on 24 August 2026 in the app's favour and corrected the card, because following the card as drawn needed a semibold body step the scale does not publish: `bodyMedium` is 15 on 22 at weight 400 and the nearest semibold is `titleMedium` at 17 on 23, which is a heading step and would draw the figure larger than the row it stands in.

**One action, two labels: the day says `Done` and the detail view says the job's own words, as in `I have sown them`.**
The captain settled it on 2026-08-17, decision `task-detail-primary-label`.
`donePrimaryLabel` and `jobPrimaryLabel` in `apps/app/src/day/copy.ts` are the two, and the second reads the family's own claim out of `COMPLETION_WORDS_BY_FAMILY` in `packages/task-engine/src/verbs.ts`.
That record carries both forms of one phrase on one entry, `asked` for "Which day did you sow it?" and `claimed` for "I have sown them", so a family added to `data/enums/task_family.yaml` cannot ship with one form and not the other; `day/completion-verb.test.ts` compiles a probe that proves the gate bites.
`Done` on the day is not drift: every drawn specimen of the day card says it, in the design system and in the captain's prototype, and the detail view is the one surface that departs.
The detail view has no late variant of the label either, because a claim in the perfect states no day and the question of which day is the natural next one.
`apps/app/src/screens/task-detail-primary.test.tsx` mounts both screens for two families and holds each to its own words, because `day/copy.ts` was right about this on the day the screen drew `Done` anyway.

**The season sheet is the one surface that shows a whole season, and it has no close control.**
`apps/app/src/season/sheet.ts` folds the whole season onto one row per job, groups the rows by month, collapses a run of thin months into `June to August`, and picks each row's when-label off a closed vocabulary: `Done`, `Late`, `Today`, `By Sat`, `Wk of 20`, `Ongoing`, `Early Jun`.
Every threshold behind that ladder is a named constant carrying the design-system example it was read off, and `sheet.test.ts` holds all of them.
`ui/season-sheet.tsx` draws what it returns and decides nothing.
The scrim is how the sheet goes away, because a button on the sheet would compete with the answers on it, and `season-sheet.test.tsx` counts the controls so a helpful addition later cannot reverse that quietly.

**So every scrim carries a name, because it is the only way off the sheet it covers.**
`SheetSurface` in `apps/app/src/ui/sheet.tsx` takes `dismissLabel` as a required prop, so a sheet built on it cannot be added unlabelled, and the season sheet draws its own scrim and states one beside it.
Each name says what pressing it does rather than what it is, and each is written locally and marked as an extension, because the design system states the scrim and publishes no name for it.
`docs/design-requests/2026-08-22-naming-the-scrim.md` holds every wording, why one shared string is wrong across them, and what the system is being asked to settle.

**A row of the sheet speaks for the occurrence the gardener can still act on.**
A watering job re-issued every morning is one row, not seven, and the occurrence it speaks for is the earliest one that is neither answered nor past its own window.
Yesterday's closed window says nothing about where the job stands today, and reading the earliest outstanding one instead painted every ongoing job rust on the day the app was opened.
`day/day.ts` exports the `jobKey` both the sheet and the counted line fold on, because two definitions of one job would make the two numbers disagree for a reason nobody could see.

**Today wins over Ongoing on a repeating job's own last day.**
The captain settled it on 21 August 2026: a job the season keeps asking for reads `Ongoing` on every day of its run except the last one, where the day screen already says today is the last day, so the sheet has to agree rather than contradict it.
`whenLabel` in `apps/app/src/season/sheet.ts` therefore counts the days left before it asks whether the job repeats, and it counts them with `daysLeft` from `apps/app/src/day/window.ts`, which is the derivation the kicker, the window bar and the ordering already share.
Both screens had always read the same field; what differed was the reference for today, because the sheet counted from its own date and the day screen counts from the instant.
Those are the same day in production and they are not the same reading, and a second derivation is two screens free to disagree about which day is the last one.
A run whose last day has already gone stays `Ongoing` rather than turning `Late`, because the season really does keep asking for it.

**The one timeline spans every space, and where a job is is a line under its headline.**
The captain settled both halves on 13 August 2026, and the losing options are kept in `docs/design-requests/2026-08-13-cross-space-timeline.md`.
The sheet gets no filter and keeps exactly one control, which is the scrim, so narrowing to one space stays the Garden tab's job.
The place is drawn in the diary's own shape, `labelSmall` in `text.muted` under the headline, and only where the garden holds more than one space: at one space the space is the garden, so the line would put its name under every row of the season.
The sheet needs it and the day does not, because a task card carries the place in its body and the sheet draws headlines alone; a headline never carries one, so two beds both growing radish gave two rows reading `Sow radish outdoors`.
`SPACES_WORTH_NAMING` in `apps/app/src/season/sheet.ts` is the threshold and `season-sheet-garden` is the surface that photographs it.

**`placeOf` in `apps/app/src/day/season.ts` is the one answer to where a job is, and it names the space.**
The gardener's own name for it, never the container's label: onboarding writes that out of what the container is, so two spaces of two raised beds each carry a container labelled `two raised beds`.
`garden-plot.html` says the space name is "how tasks say where to go", and the design system's own diary draws the same three names its carousel does.
Both timelines read that one function, because `timeline-diary-entry.html` states they are one lane drawn in two directions and two resolutions would let the book and the plan disagree about the same job.

**How much growing is left is counted off the climate cell, never off the compiled season, and `seasonPosition` is the one place it is counted.**
The artefact the app carries is a window onto a season rather than the season itself, so counting its own first and last day would say the whole season was one week long about a garden in the middle of August.
`nine more growing weeks` comes from the median first autumn frost and `growing_season_days`, which are the same pair of numbers the length is counted between, so the figure and the season it sits in cannot disagree.
`apps/app/src/day/season.ts` holds it, beside `placeOf` and for the reason `placeOf` is there: the sheet and the book are one lane drawn in two directions, so two readings of one morning is two surfaces free to disagree about it.
The diary counted whole weeks from `season.days[0]` until 25 August 2026, which is whenever this device last rebuilt a plan rather than when the growing season opened, so a gardener opening both on one morning a year after their plan opened read `week 26 of 26` on the sheet and `54 weeks in` in the book.
**It answered which week rather than how much is left until the captain's playtest of 5 September 2026**, which met `week 24 of 31` and answered that a year does not have 31 weeks: the figure was arithmetically right and was stated against a length neither surface named, so a gardener could read it and know nothing about their garden.
Both surfaces state how much growing is left now, which is the same two frost dates asked the way a gardener plans, and it is the one number on either surface that says what it counts.
`growingLeft` in `apps/app/src/season/copy.ts` is the one builder of the phrase and the diary reads it from there, so the book cannot word it a second way; `seasonProgressLine` in `apps/app/src/diary/copy.ts` is that reading, with the capital and the stop a sentence needs.
The figure is held to the length of the growing season and floored at nought, so it can never offer more growing than there is between the two frosts and never counts a negative day for a garden opened in November.

**`seasonPosition` answers days and `growingLeft` owns the ladder that turns them into words**, which is `daysLeftSentence`'s own shape in `day/copy.ts` said about a season rather than about a window.
The count of weeks was rounded up until 6 September 2026, so a garden with one growing day left read a whole week of them, and flooring it on its own is the same fault the other way round, because nought weeks is both a season that has ended and six growing days still to run.
So the days under a week are a rung of their own, the week itself is floored, and only a day past the frost reaches `the growing season is over`.

**The meta line states the growing left and the count of work, and nothing else.**
It opened on `Zone 5a` until 6 September 2026, and the zone was cut because three segments do not fit: the sheet draws that line in a `Text` with no `numberOfLines`, the track is 320.00dp at the 360dp floor and 329.00dp on the captain's own folded panel, and the three-segment line measured 352.88dp there.
No honest phrasing of the growing left holds three segments inside the floor, so a segment had to go, and the zone is the one of them nothing anywhere depends on: it is a label rather than a derivation, other surfaces state it already, and the captain had demoted it on the You tab on 24 August 2026 as "something the product worked out rather than something the gardener said".
The words that are left are the author's own reordered, and measurement chose that rather than taste: `seven more weeks of growing · seven things left` is 320.80dp and `seven more growing weeks · seven things left` is 303.31dp, which is the widest line the sheet can now write and leaves 16.69dp at the floor, 25.69dp on the folded panel and 68.69dp on the reference phone.
**Nothing had ever measured that line, which is why lengthening it was invisible.**
`apps/app/src/ui/season-meta-fits-one-row.test.ts` is the gate, in `every-pick-sheet-label-fits-one-row.test.ts`'s own idiom, and it sweeps every line the two figures can produce rather than an example of one.
`apps/app/src/season/where-the-season-is.test.ts` holds the agreement itself over the real fold both surfaces run, and each surface's own wording stays in its own file.
`docs/design-requests/2026-09-05-a-figure-that-says-what-it-counts.md` stages the two published cards this departs from.

**How far the weather reaches is the forecast's reach and never the plan's.**
`lastForecastDateBy` is the one reading and both the day and the book take it.
The book read `lastDate`, which is the last day the plan holds, until 25 August 2026: the plan runs to the autumn frost and the forecast runs about a week, so on the committed seeded season the day said the weather was last known on 24 August and the book, drawing the same band off the same season, said 14 October.
The band's own sentence is "I have not been able to check your weather since", so one of the two was stating the plan's reach as the weather's.

**The Garden tab draws no picture at all, since the captain's playtest of 3 September 2026.**
That playtest refused the drawn garden in those terms: the tab was "very hard to read and very hard to navigate", the scenes "take up to much space and do not match our current design system", and "we just have too much information shown at once".
So a space is a card with its name and the few facts that matter, the plants in it are a plain list, a row of that list opens the plant, and what a bed still needs before anything can grow in it is one control reading `Let's go to setup` with one sentence under it saying setting up is not finished.
`garden/plot.ts`, `garden/glyph-palette.ts`, `ui/garden/plot-scene.tsx`, `plant-glyph.tsx`, `planting-site.tsx` and `space-thumbnail.tsx` are deleted with their tests, and `layout/width.ts`'s `sceneWidth` and `layout/use-width.ts`'s `useSceneWidth` go with them, because a scene was the only thing that ever read either.
Everything on the tab takes the screen's own column now, because the drawing was the one thing in the product that reached further out than `layout.screenGutter`.
**`react-native-svg` stays**, and that is measured rather than assumed: `fallow dead-code --trace-dependency react-native-svg` reports it used from `ui/app-mark.tsx`, `ui/icons.tsx`, `ui/onboarding.tsx` and `ui/window-bar.tsx`, and removing it would move the EAS fingerprint for nothing.
`garden-plot.html`, `garden-scale.html` and `garden-planned-planting.html` all still draw the scene, and `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md` carries every string the change added along with the `Design system catch-up` list of every card that now draws something the app does not.

**A plant opens, and its own screen is where a plant's own detail is drawn.**
`apps/app/src/garden/plant.ts` decides it and `screens/plant-screen.tsx` draws it, in the order the captain's playtest of 11 September 2026 asked for: where it stands, every job open on it today under `Tasks`, the two days its sowing is waiting on, how many plants stand here with the one way to add more, and the container's own settings.
Every figure is read off a module that already decides it, which is `group.ts` for what the plant is and `sowing-opens.ts` for the days, so the plant's screen and the bed's list can never disagree about the same plant.
**It is a pushed screen rather than a sheet**, which is where it parts from the counted field it replaces: a sheet is for a detail that should not lose its place, and this answers more than a bed can carry over the top of itself, so it takes a bar, a title and a way back that a scrim cannot give it.
It is also the one screen in the garden stack that draws a `TaskCard`, and it draws every job rather than the day's first few, because the Tasks screen is what decides how much a gardener is asked for in a morning and a plant's own screen is where they came to find out what that one plant wants.

**Where the plant stands is one line and it never elides.**
The captain played it on 11 September 2026 and said so in as many words: "right now it is hard to read what container it is in and what garden space it is apart of".
`containerStoodIn` in `apps/app/src/garden/naming.ts` is that name, and it parts from `containerNameUnder` beside it in the one place that matters: the older one says nothing at all in a bed of one thing to plant in, because its two readers are lists drawn under a heading that has already named the bed, and this screen is not a list and nothing above it has said what the plant is in.
The caption under the container's own row is `containerRowFor` in `garden/containers.ts`, which is the row the bed's own list of containers already writes rather than a second wording of it, so the two rows cannot come to disagree about one container.
**The container's settings are reached rather than rebuilt**: the row carries the chevron into the screen `garden-containers.html` already draws, because a second surface answering the same five questions is two places for them to disagree.

**The stepper is gone and `Add more` stands in its place, over a form that says whether they will fit.**
The captain asked for "a button to 'add more' instead of a plus and minus" and for "more of a form so we can inform the user if adding more may cause issues with the current container or not".
`apps/app/src/garden/add-more.ts` decides it and `screens/add-more-screen.tsx` draws it: where the plant stands, how many more, and one band saying what the container makes of that number.
The judgement is `capacityFor` in `packages/task-engine/src/capacity.ts` and never a second opinion, which is the same reading the shortlist, the move and both flows that add a plant already take.
**A warning is not a refusal**, which is a property of that judgement rather than a rule this screen keeps: material and depth are the two gates and neither of them is what a fuller container trips, so the room condition says the bed is full or that this many will crowd it and the control under the band still plants them.
Once committed the count travels the way the stepper's count travelled, through `store.setCount` and `withPlantingCount` on the device and the `count` edit on the account, so nothing about how the planner and the model hear about it moved.
**What went with the stepper is the only way down.**
`GROUP_FLOOR` is 1 and the minus was what took a group of twelve back to four; the only other producer of a smaller garden is taking the plant out altogether, in `day/finished.ts` and the removal confirmation behind it.
So a gardener who adds more than they meant has no route down short of removing the plant, and putting one back is a product question rather than something this change can answer.
`docs/design-requests/2026-09-11-a-plant-that-says-where-it-is.md` stages every departure and every string, and names `garden-plant` and `garden-waiting` as the baselines it makes stale in both palettes.

**Setting a bed up is one control and a screen behind it.**
The captain's own words: "If you need the user to set up things then just have simple CTA's that will say let's go to setup Instead of showing a huge list of things that they need to do it is messy hard to read and hard to follow".
`apps/app/src/garden/setup.ts` is the seam and holds no figure of its own, `screens/space-setup-screen.tsx` draws the list `ContainerSpecList` has drawn since 10 August 2026, and `garden/spec.ts` still decides every card on it, so whether the control is drawn and what the screen behind it holds are one reading of one bed.
**The control carries no count at all**, which is firstmate's decision of 4 September 2026: it carried one until then, the figure is of plantings because `containerSpecs` writes one card per planting, and neither noun the sentence could reach was the answer, since `plant` was false about what was counted and `group` is this repository's own word for what a tap acts on rather than a gardener's.
So the count is dropped rather than reworded, which is the captain's own instruction of 3 September 2026 read as it was written: a simple call to action rather than a list of everything outstanding.
Losing the number costs a beginner nothing, because it previewed what the screen one press behind the control states in full, and it is the second branch of this file's own rule that a list's count is either guarded by a test or is not written as a number at all.
Should the voice ever need a figure there, the noun is `planting` and `plantings`, which is what that screen draws one card of.
**It is absent rather than drawn where nothing is outstanding**, which is the rule a mark promising a destination already keeps, and the same screen is reached from the bed's own settings by a gardener who wants to read it anyway.
**A card on that screen states the figure and never where the figure came from**, since the captain's playtest of 5 September 2026: "the why is unnecessary, we do not need to show the user what our sources said or what universities said. All the user cares about is facts".
A fourth block headed `Why` printed each record's publishers and the pages the curator read, and it is gone along with the disclosure's own question, which asked a why the card no longer answers; the disclosure states what it opens instead, which is what the plant needs.
Three blocks are left, `Material`, `Fill` and `Spacing`, all three always drawn, and a figure no record publishes is stated as not known for the crop rather than as no source publishing it.
The records keep every citation, which is how the project stays honest with itself and is what `validateCandidates` still refuses a low-confidence field on; `garden/spec.test.ts` sweeps each card against the publishers and locators of the record behind it, so the day a card starts quoting one it fails.
`docs/design-requests/2026-09-05-a-card-that-states-the-figure.md` stages it, and it is the one departure in this pair that could not be measured from here: this list is not a photographed surface and no vendored card draws it, so whether it departs from `garden-containers.html` at all is a question for the system rather than an answer this repository has.

**A planting the gardener has chosen and not yet put in is said in words, and `isInTheGround` is the question every count turns on.**
`apps/app/src/garden/stage.ts` answers `planned` beside the five growth stages, and `plantTally` answers what is in the soil and what is waiting as two numbers.
The mark for it was a dashed outline standing in the scene where the plant would go, and `ui/garden/planting-site.tsx` went with the scene on 3 September 2026; `PlantingSiteIcon` in `ui/icons.tsx` was the same mark at chip size and went on 11 September 2026 with the chip row that was its only reader, so nothing in the app draws a mark for this state at all and the plant's own row says where it has got to in words.
A plant on a bed reads `Radish to plant` and never a count, because a count is a claim about a bed nobody has touched yet.
**`garden-planned-planting.html` is the card for this whole state**, added on 22 August 2026 because the bundle drew nothing for it and the app therefore had nothing to follow.
It states four forms of the one sentence a space says about what it holds, and only `Nothing is in it yet` is drawn: the other three were the switcher card's line, and a card in a plain list already carries the space's name and the few facts that matter, so a sentence counting the same plants again is the crowding the captain refused on 3 September 2026.
`empty` on a space means the gardener has chosen nothing for it, never that nothing is growing: calling an all-`planned` garden empty is what told a gardener their bed was empty on the day they filled it, which is finding 3 of the fourth walkthrough.
**Two cards in the bundle still disagree with that card and are named on it rather than corrected.**
`garden-scale.html` draws the index row for an all-`planned` space as `3 grow bags · empty until May`, where the app draws `3 grow bags · tomato`; and `scenario-add-planting.html` draws the sown mark as the confirmation for a plant that has only been chosen.
Both are the captain's to settle, and until then the row is not changed; that chip is no longer drawn at all, because the chip row went on 11 September 2026 and the mark went with it.

**The garden ladder is a set of counts, and each one is a named constant with its reason.**
`apps/app/src/garden/scale.ts` holds all three: 1 space is the space itself, 2 to 11 open on the garden overview, and 12 upward is `largeIndex`, which draws the same three groups with the field that finds one bed over them.
**There were four until the captain's playtest of 11 September 2026**, and the one that went is the switcher: a garden of two or three opened on one of its spaces with a row of controls under it for moving between them.
That playtest asked for the Garden tab to open on "an overview or dashboard of all garden spaces, in card format, with a add space card in there as well", so the overview is what every garden of two or more opens on and there is nothing left for a row of two controls to do.
The boundary between three spaces and four is gone with it, and `garden-scale.html` still publishes the four-rung ladder; `docs/design-requests/2026-09-11-a-garden-overview-of-cards.md` stages it.
That last rung was called `searchableIndex` until 22 August 2026 and was named for a search no surface drew; the field is built now, in `apps/app/src/garden/find.ts`, and the rung keeps the name of the index it draws because the search is one of the three things `garden-scale.html` asks for at that count and the other two are open.
**No rung is a ceiling**, per the captain's ruling of 25 August 2026: every one of them draws every space the gardener has, and the largest is the arrangement a garden of forty is read in rather than the point one stops being drawn.
**There was a second rung set until 3 September 2026 and it was the containers of one space**, at full size to 6, scaled to 12, and a shortlist of what is asking above that.
Every one of those three rungs was a statement about how a scene drew a container, so the playtest that took the scene off this tab left nothing for any of them to be an answer about; `garden-scale.html` still publishes that ladder.
`layout.spaceCarouselVisible` and `layout.spaceCarouselPeek` are read by nothing since 11 September 2026, because the row they bounded was the switcher.
**The seeded garden has one space, so the app itself only ever draws the bottom rung today.** Every rung above it is covered by `screen.test.ts` and `scale.test.ts` against hand-built gardens.

**The overview carries the way in to adding a space, and every garden reaches the overview.**
The card that adds a space stands among the cards that open one, and it was an outlined control at the foot of that list until 11 September 2026, when the captain asked for the card among the cards instead.
**There is one way in rather than two from that day**, because the same playtest took the add control off the row under a space: "remove '+ add a space' button since we are now showing that add a space button on the garden overview section".
A garden of one space still opens on that space rather than on the overview, so what keeps a garden of one able to grow is the `UpPill` in the space's own bar, which steps up to the shape the card is on.
Reading a row as the only way in froze a garden at four spaces once already: the switcher row was replaced by the index at four, the add card lived in that row and nowhere else, and the flow behind it went on working with nothing on the phone able to reach it.
The invariant is in `garden/screen.test.ts`, as `always reaches the shape that carries the way in to adding a space`, asserted at 0, 1, 2, 3, 4, 5, 11, 12, 13 and 40 spaces: the tab either opens on the overview or opens on a space whose bar steps up to it.
The card itself is proved where it is drawn, in `ui/garden/space-index.test.tsx`.
The index can be drawn on any rung, because a garden whose open space cannot be found falls to it, so the way in is never gated on the count.

**A space card on the overview names what fits whole and then counts the rest, and no crop name is ever cut in half.**
It was a ruled row until 11 September 2026 and the line it writes is unchanged by the move to a card, so every figure below is a figure about that one line.
The captain settled it on 21 August 2026, after a row read `4 containers · lettuce, radish, ch…`.
Shortening a crop name would invent an abbreviation the curated catalogue does not hold, and dropping to a bare count throws the naming away, so `Back beds` reads `4 containers · lettuce and 2 more`.
`tailFor` in `apps/app/src/garden/rows.ts` is that ladder and it steps down rather than truncating: every crop named, then a named list closed with `and n more`, then `3 plantings`, then the head on its own.
The count is of crops not named and never of plantings, it is a figure the row already holds rather than an estimate, and `cropsNotNamed` in `garden/copy.ts` writes it through the same `and` list builder the rest of that file uses.
What fits is measured against the row's own track rather than against a character cap: `gardenIndex` takes a `trackWidth`, which `use-garden.ts` reads once with `useContainerWidth`, and the row subtracts its one gap and whichever of the status pill or the next date it draws on the right.
**The 56dp the thumbnail took is width the words now get**, since 3 September 2026: `Back beds` reads `4 containers · lettuce, radish, cherry tomato` on the reference phone, and the row the captain settled this on falls at the 360dp floor instead.
Both figures are measured against the real face in `apps/app/src/garden/rows.test.ts` rather than counted.
`numberOfLines={1}` stays on the row, because naming what fits is what stops the ellipsis and not a licence to take the guard off.

**There is no row under a space at all, since the captain's playtest of 11 September 2026.**
It held the switcher and the add card together until that day; the overview of 11 September 2026 took the switching half and the space-view playtest of the same day took the adding half, so `apps/app/src/garden/add-entry.ts`, `addSpaceRow` in `garden/screen.ts` and `ui/garden/add-space-row.tsx` are all deleted and the space's own bar is what leads anywhere.
`garden-plot.html` still draws the row at one space holding the add control by itself and `garden-scale.html`'s ladder still answers for one space with "the add card alone in the row under it", so both cards are stale about it.
**This is a correction to the sibling request of the same day**, because `docs/design-requests/2026-09-11-a-garden-overview-of-cards.md` recorded the row as surviving the move to cards and it does not; `docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md` is where that is said.

**A space's containers are named by their kind, and the category word is what a mixture is called.**
`containersNamed` and `uniformContainerKind` in `packages/domain/src/garden.ts` are the whole rule, and the words come from the same enumeration `CONTAINER_KIND_NAMES` reads.
`garden-scale.html` writes `4 pots`, `2 trays`, `2 beds`, `3 grow bags` and `Open ground` on the rows of its own index, and `14 containers` on the one space holding beds, pots, trays and open ground at once.
Open ground is never counted, because it has no units anybody owns.

**A weekday names a date only where the surface it sits on is bounded to a week.**
`shortDate` writes `Tue 20` for the window bar, which is at most a fortnight long.
Anything that says when something will next want attention reaches as far ahead as the season does, so it takes `dayAndShortMonth`: the garden index writes `Next 20 Apr`, and so does a plant's own card inside a space, because `nextOn` is the one wording and a list of plants carries no sentence over it saying every date under it is a next one.

**A bare month names a month only where the surface cannot span a year, which is the same rule one level up.**
Two surfaces in the product are not bounded to a year, because the plan keeps every day behind the current season that carries an answer: the season sheet groups a whole plan by month, and the diary's strip names every month the book holds.
Measured on 25 August 2026, the sheet read `May to June`, then `April` marked as now, then `May`, and the strip drew two chips both labelled `Apr` twelve months apart.
`yearOf` and `shortYear` in `packages/domain/src/clock.ts` are the two forms, marked there as extensions to the date vocabulary because the design system publishes no year form at all; `crossesAYear` in `apps/app/src/day/calendar.ts` is the condition, and today's own date is part of the span it measures, because a book whose entries are all in one year read in the next crosses a year for the person reading it.
**The year goes on every label of a surface that spans one, including the labels inside the reader's own year**, since naming only the years that are not this one is a convention a gardener has to learn from a surface that never explains it.
**The strip's year is a second line and that is measured rather than judged**: a chip is 29dp at the 360dp floor once the strip holds eight months, `Aug '26` is 49.65dp of that and `Aug 2026` is 61.94dp, while `'26` alone is 19.29dp against the narrowest month at 24.57dp, so the year line can never be what decides how wide a chip has to be.
The apostrophe is load bearing: a bare `26` under a month reads as the twenty-sixth of it, which is exactly the stack the lane's own date margin one row below draws.
A range whose two ends share a year says it once, `June to August 2026`, and one that crosses a year writes both ends out.
Nothing on a surface inside one year moves at all, which is what makes the addition safe; `docs/design-requests/2026-08-25-a-month-that-crosses-a-year.md` stages every sentence and figure the design system has not published.

**A group is one planting, and it is what every tap on the garden acts on.**
The captain settled it on 2026-08-09: "Make groups interactive, so if you have 12 tomatoes, then the whole tomato group is interactive, and same with other groups."
`apps/app/src/garden/group.ts` is that unit, and the reason it is the planting is that the planting is the record the count lives on: a control acting on two records at once would have to decide which of them lost a plant, and no source says.
**Three questions about a garden count three different things and none of them is the same number.**
`plantTally` counts individual plants, because it answers what is in the soil and what is still waiting to go in.
The plan counts plantings as records, because it asks how much garden there is, so growing a group from 1 to 40 moves no ceiling at all.
This asks what a tap acts on, and the answer is the group.
`group.test.ts` holds all three apart.
The chips merged by crop and stopped at two until 9 August 2026; a merge cannot say which sowing it is changing and a cap leaves a group unreachable, so they became one per planting and uncapped, which is the shape the plant list inherited from them on 3 September 2026.
**A plant says how far along it is, and the ending is part of that.**
`drawnStateOf` drew all three terminal statuses as `spent` on purpose and said the difference belongs in words rather than in a glyph, so `groupStateOf` reads the planting's own status and the row says `finished` or `no harvest`; `voice-rules.html` bans the status's own word from anything a gardener reads.
Folding `spent` into `growing` had a bed of ten plants the season was over for reading as ten plants growing.
`ENDING_BY_STATUS` in `group.ts` is exhaustive over `PlantingStatus`, so a status added to the catalogue fails to compile rather than quietly becoming growing.

**A status ending and a stage ending are two readings and neither implies the other, so the label reads both.**
`harvested` draws spent from any stage; `senescence` and `dormant` draw spent under any status, which `STAGE_BY_KEY` answers on purpose because a stage with no drawing would be bare soil where a plant is.
Reading the status alone left six pairs of status and stage holding a drained plant beside a label counting it as one that was up, and `STATE_BY_GROWTH` in `group.ts` is the second half: it is exhaustive over `GrowthStage`, which is what `isInTheGround` now narrows to.
The label says `Spent`, which is `garden-plant-glyphs.html`'s own word for the shape, glossed there as "finished or lost"; it is never `finished`, because drained withholds which of the two happened and the status is the only thing that can say.
No curated record reaches either stage yet, so none of it is on a phone: `data/enums/stage_key.yaml` reserves both for the `end_of_life` family, and `group.test.ts` holds the six pairs so the day a record carries one the answer is already there.
`plantTally` still counts a spent plant as planted, so nothing a space says about what it holds says anything about an ending; that needs a third count and words the design system has not written.

**A plant is over at both ends of its life, and the second ending never reaches `failed`.**
A `planned` planting every sowing window has closed on can never become `active`, so `end.ts` cannot reach it and the label read `Cantaloupe to plant` on 31 October: a cantaloupe in `data/fixtures/minneapolis-melon-bed.yaml` gets one card in 245 days and a kale in the nine-crop bed gets none.
`apps/app/src/garden/sowing-closed.ts` is that judgement and it needed no wiring: `sowingOutlookFor` already answers `{ kind: 'shut', on }`, and the season already carries the curated records and the guarded cell on the device.
It is a fact about a sowing, so it speaks only for a planting whose `source` is `seed`, which is the same gate both sowing rules keep.
The label says `Past its sowing window`, which is `scenario-plant-list.html`'s own published one at 22 characters against `renderRule.kickerMaxChars`; the card's other three refusals are not the chip's, because `shut` is one engine answer and that label is the only one of them that names the thing that shut.
The whole label is not held to that cap and never was: a batch suffix already takes `Cantaloupe, no harvest, sown 15 Apr` past it.

**The other end of that ending is a sentence on the plant's own screen, and it is carried rather than derived.**
`Cantaloupe to plant` is a promise with no date on either side of it, so from 22 August 2026 the product states the two days the engine is waiting on: "I will not sow it until 3 May, and I will take no sowing after 5 May", which is the crop shortlist's own line said about a crop already chosen.
`apps/app/src/garden/sowing-opens.ts` decides it, one answer per planting and never one per crop, and `screens/plant-screen.tsx` draws it from 3 September 2026, where it was a block under the chip row on the opened space before.
It is a statement rather than a control, so it carries no mark and opens nothing.
The two ends reach their dates differently on purpose: a shut window is a judgement about a crop and a cell, so the phone derives it, while the day a sowing opens is the sowing rule's own window counted back from a frost-guarded planting-out date through the crop's lead weeks, so it arrives on the wire as a held reason and a second reading of it on the device would be a second copy of the rule.

**What `group.ts` decides is a label, and one row is what draws it.**
A plant's own row in a space and on its own screen since 3 September 2026, and the same row on the screen that adds a plant to a bed since 11 September 2026; `ui/garden/group-chips.tsx` drew the last chip row until that day and is deleted, and the words are unchanged by either move.

**`INSTEAD_OF_A_COUNT` in `copy.ts` is keyed on `GroupState`, and `GROUP_STATES` is the list behind the type.**
`Record<GroupState, ...>` is what makes an eighth state fail to compile; the run-time list is what makes it fail a test even if somebody widens that annotation to get past the compiler.
It was two tables until 11 September 2026, and the second went with the mark below.
**The vocabulary that chose a mark for a state went with the chip row on 11 September 2026**, which is `GroupMark`, `MARK_BY_STATE`, `markOf` and the `mark` and `form` fields on `PlantGroup`, along with `garden/container-form.ts` behind them: each was proved to have no reader with `fallow dead-code --trace` rather than assumed, and what a plant is doing is said in words on its row instead.
**A shortlisted space drew no chip row of its own from 18 August 2026 and folded them into a panel from 25 August**, and both of those went on 3 September 2026 with the picture the rung was about.
A bed draws one row per plant at every count now, so there is nothing to fold and nothing to cap: fifteen chips over five rows was most of a screen of scrolling, and fifteen rows in a plain list is a list.

**A count is changed through the season store, and the store is handed a function rather than a total.**
`setCount` on `useSeasonStore` folds `withPlantingCount` into whatever React holds, so two commits of the `Add more` form in one tick add twice; working the total out in the render would work both out from the number that render was drawn with and keep only the second.
That is the same rule `useUnitPreferences` and `RecordProvider` each keep, and the same reason.
`countAfterStep` is the clamp, and it has a floor and deliberately no ceiling.
**Changing a count does not re-plan, and that is a stated limit rather than an oversight**: `replaySeason` walks `forecast.days` forward, so replanning against the recording already on the device would shorten the season every time somebody added more. The seam is `withPlantingCount` in `apps/app/src/day/season.ts` and it says so.

**Frost outranks late on a garden row, and one list says so for the whole surface.**
`PRESSURE_ORDER` in `apps/app/src/garden/attention.ts` is the ladder the ring on a container and the word on an index row both read: `cold`, `late`, `due`, `growth`, `rest`.
The captain moved frost above late on 18 August 2026, because weather you cannot undo outranks a job you can catch up, and every other pair is the order the design system publishes.
That one pair is an open difference from two cards, `garden-plot.html`'s ring and `timeline-task-card.html`'s hue ladder, which both still open with late; `garden-scale.html`'s own drawn index already walks Frost above Late, so the system disagrees with itself and the app now matches the picture.
Four tests in `attention.test.ts` and `rows.test.ts` hold every rung rather than that one pair, walking a container down all five as each one above is taken away.

**What the gardener has said about having a thing lives on the planting, and nowhere else.**
`planting.supply_marks` is the one home, keyed on the plant and the supply together, read by `readinessMarkFor` and written by `withSupplyMark`, both in `packages/domain/src/garden.ts`.
Three states, and `not_said` counts as outstanding rather than as fine, because assuming otherwise would be the product inventing what it was told.
It stopped being a second device-local store on 20 August 2026: the Garden tab kept its own map keyed per planting under its own device key, which no engine rule could read, so the acquisition job it was meant to close went on asking every morning.
`apps/app/src/garden/marks.ts` is now only the tap's own cycle, and the tab writes `container` onto the planting through the season store.
Its database home is `planting_supply_marks`, written through `set_supply_mark`; see "The database".

**A job that only ever happens once stops coming back, and the family is what declares it.**
`REPEAT_BY_FAMILY` in `packages/domain/src/constants.ts` is a `Record<TaskFamily, JobRepeat>`, so a value added to `data/enums/task_family.yaml` fails to typecheck until somebody has said which of three it is: `once_per_planting`, `once_and_already_settled`, or `as_often_as_it_applies`.
Only the first is read anywhere.
The gardener's answer is written on the planting as `jobs_done`, keyed on the template the job came from, read by `jobDoneOn` and written by `withJobDone` in `packages/domain/src/garden.ts` and by `plantingAfterOneTimeJob` in `packages/task-engine/src/once.ts`.
`rejectForSettled` in the validator is the one gate, so no rule holds a copy of the rule and the next one-time family needs no new code at all.
On the phone the write is `apps/app/src/season/once.ts`, with `use-once.ts` as the wiring, beside `sown.ts`, `stocked.ts`, `observed.ts` and `worked.ts` and running off the same `useNewAnswers`.
It settles the one plant the work was done to and never a group, which is where it parts from `stocked.ts`: a crop's seed is bought once for every sowing of it, and a stake is driven in next to one plant.
The first answer is the one that stands, in the fold and in `set_job_done` alike, because it is a fact about a day that has already happened.
Its database home is `planting_jobs_done`, written through `set_job_done`; see "The database".
Both readers select it as an embedded array, `packages/db/src/garden.ts` for the phone and `apps/engine/src/read/space.ts` for a scheduled pass, so a garden loaded fresh carries what was recorded and `rejectForSettled` declines to raise the job again.
The phone publishes it as the `jobDone` edit in `apps/app/src/garden/edits.ts`, carried by `publish-edit.ts` and `use-edits.ts` like every other change to a garden the gardener already has, so there is no second route beside the one the other bridges use.
It is the one call in `post-edit.ts` that sends a calendar day rather than an instant, because `planting_jobs_done.done_on` is a `date`, and the day it sends is the day the gardener said the work happened rather than the day the request left.
**A send that did not land leaves the device's own fold standing and the answer owed**, which is why `knownAfter` never seeds `jobsDone` from the garden: the gardener is never asked again on the handset they answered on merely because they were out of signal, and the next launch carries the answer rather than deciding it has already been carried.
Before it, `ruleSupport` handed a cherry tomato walked alone twenty-six staking cards over one recorded season and every one was answered Done; on the app's own path over the same recording the count was twenty-two, and it is one.
`once_and_already_settled` is the honest answer for a one-time act whose rule already reads a fact of its own: a sowing reads the status, an acquisition reads the supply mark, and planting out reads the stage.
Planting out is there rather than in the first group because the card is offered from the frost-anchored date, which can fall before the plant's own stage gate opens, so an answer given then settles nothing.

**A plant remembers the day it was watered, and which families count is one table both sides read.**
`WATERS_THE_PLANT_BY_FAMILY` in `packages/domain/src/constants.ts` is a `Record<TaskFamily, boolean>` for the same reason `REPEAT_BY_FAMILY` is one: a value added to `data/enums/task_family.yaml` fails to typecheck until somebody has said whether it waters a plant.
Three do today, and the two readers are `plantingAfterWatering` in `packages/task-engine/src/watering.ts`, which the phone and the season simulator both fold answers through, and `season/watered.ts` in the app, which reads it to decide which answered card is worth walking the garden for.
On the phone the write is `apps/app/src/season/watered.ts` with `use-watered.ts` as the wiring, the sixth bridge `app.tsx` mounts and the last of them.
**The latest answer wins, which is the opposite of `once.ts`**: the field answers "how long has it been", so a later watering replaces the day rather than being refused, and `withWatering` in the domain moves forward only so an answer given late cannot pull it back.
Before it, `waterOutdoorHold` and `ruleWaterGreenhouse` had both held on `last_watered_on` since they were written and nothing in the product ever wrote it, so the largest family in the catalogue had no "already done" check at all: a bush bean walked alone on the app's own path was handed 58 watering cards over four and a half months and 24 of them on the morning after one was answered, and an aubergine under glass was handed 214 with 207 of them the next morning.
Of the 204 curated stages that state `task_cadence_days`, exactly one states a single day.

**A plant moves from one container to another, and the card that asked is where it is moved from.**
The captain's instruction of 24 August 2026.
`MOVES_THE_PLANT_BY_FAMILY` in `packages/domain/src/constants.ts` is the table, a `Record<TaskFamily, boolean>` for the reason the two above are one, and three families answer true: planting out takes a plant raised in a tray and puts it in the bed it will grow in, potting on is the same act one container earlier, and grafting joins a scion to a rootstock, after which the one plant lives where the roots already are.
`packages/task-engine/src/move.ts` is the engine's reading of it and `apps/app/src/day/moving.ts` is the phone's, so the boundary control is drawn from the family rather than from a list of template identifiers.
Both surfaces that answer a job draw it, the day's card and the task detail view, which is where `LAST_OF_IT` already sits and is the same rule: the design system holds those two to one action.
**Which containers are offered is `containerSuitsCrop`**, the same judgement the crop shortlist and the add-a-plant flow already make, so no surface can hold a second opinion about whether a bed is deep enough.
**Where none of them suits, every container is offered anyway** and the screen says so: the product suggests and never gates, which is the same rule `grow-anyway.ts` keeps at the other end of the season.
`apps/app/src/garden/move.ts` decides the screen and `screens/move-screen.tsx` draws it.
**It is an ordinary choice screen and never the destructive confirmation**, because nothing is lost by moving a plant and it can be moved again the next time a card asks; `component-confirm-destructive.html` has four callers and all four are acts that cannot be undone.
**The design system draws no card for this at all.**
`garden-containers.html` covers adding a container, taking one out and the rows a container carries, and says nothing about a plant changing which one it stands in, so the screen is built on the shape the system does publish for a question with a closed set of answers and every string is an extension marked as one; `docs/design-requests/2026-08-24-moving-a-plant-from-the-card-that-asks.md` stages the lot for hand-back.
**`apps/app/src/ui/asked-screen.tsx` is that one drawing**, which `garden-paused-space.html` states and which resting a bed and moving a plant both read: two copies of a closed question is how two surfaces come to disagree about the same shape, which is the argument `ui/band-answers.tsx` already makes.
The fold is `withContainer` in `@trellis/domain` and there is deliberately no second guard beside it: whether a job may move a plant is settled once, where the offer is made, so a card that does not ask has no way to reach the write.
It reaches the account as the `moved` edit through `set_planting_container` in `0042_a_plant_can_move.sql`, which finds the plant and the destination in one predicate, so a container naming another gardener's bed and one naming nothing at all are refused in the same words.
**`graft` is declared and reserved**, beside `grafted` in `propagation_method`: the template is written and the generator does not emit it, because no curated record publishes a rootstock and dating a graft would be the product inventing a figure no source states.

**`season/walk.test-helper.ts` is how a bridge is proved to be worth something.**
It walks the committed 245 day recording twice with a diligent gardener, once with every bridge `app.tsx` mounts and once with the one under test taken out, so a count that moves between the two moved because of that bridge.
Adding a bridge changes the other walks' numbers, which is correct and is why they are stated with the date they were measured: a card that stops coming back gives its place in the week to the work behind it.

**The diary is one book for the whole garden, filed by date and never by bed or pot.**
A plant that moves from a sill to a porch to a bed over one season would break a per-place diary into three, so the place is a line under each note and there is no per-plant view, no per-bed filter and nothing else that would turn one book into several.
It draws that line on every entry, unlike the season sheet, because the diary card makes the place one of the four parts an entry is built from.
`apps/app/src/diary/book.ts` holds that rule, and the month strip across the top is an indicator rather than a filter.
It is also why tapping a plant in the Garden tab opens that plant and not a book: `screens/plant-screen.tsx` says what the plant is and what is asking for it today, and a log of everything that has happened to it would be this one book broken up again.

**A completed task is what fills it, and the words come from the template.**
Every template in `packages/task-engine/src/templates.ts` carries `diary_headline` and `diary_note` beside the three fields the card and the detail view use, written in the past tense, and both are held to the design system's caps by `copy-length.test.ts`.
Nothing is generated at completion time and the figures are rendered in the gardener's own units, so a change to a unit setting re-writes every entry from the source numbers.
`tasks` carries the two columns as of `0011_task_diary_copy.sql`, and they are nullable as of `0015`, for the one family that files nothing.

**The design system's diary has six kinds of entry; four are drawn and one of those four is dormant.**
The second voice is lit for two things, and both are read off the garden rather than off the answer log because nobody answered anything.
The first is a planting the season left `failed`, which `data/enums/planting_status.yaml` itself says "the diary must carry why".
`endingsOf` in `diary/book.ts` files it off the garden's own record rather than off the answer log, because nobody answers a plant dying, and it dates it the median first autumn frost read off the same climate cell `packages/task-engine/src/end.ts` read when it wrote the status.
**The two read that cell for the same year, and the book reads the plant rather than the plan to get it.**
`seasonEndsOn` in `diary/book.ts` took the year off the season's own first day until 24 August 2026, which agreed with `seasonYearOf` in `end.ts` only while the plan kept every day it had ever held.
Two things move that first day into a later year: the restore path, which plans from a fresh forecast, and the trim in `season/trim.ts`, which keeps only the current season's plan days.
Under either one a plant that died in the autumn of 2027 was dated by the 2028 frost, so the book carried nothing at all for the whole of 2028 and then filed an entry a year after the plant died.
`seasonYearOf` is exported for this, so there is one reading of when a plant's season ended rather than two.
It files nothing ahead of the day the book is opened on, because the garden's status and the app's clock are settled by two different hooks and a book stating a plant _would_ come to nothing would be a prediction.
Its three sentences are in `diary/copy.ts` rather than in a template, which is the one entry that is: a plant coming to nothing was never a task, so no template can speak for it.

The second is a plant whose sowing time ran out, which is the other end of the same silence and the larger one.
`closingsOf` in `diary/book.ts` files it off `garden/sowing-closed.ts` and dates it the day the engine says the last window shut, which is a `SowWindow`'s own closing date and therefore the same day the sowing rules stop on.
`scenario-plant-list.html` asks for exactly this entry on "Grow it anyway", so the label and the entry are one promise and land together.
Its own changed line is narrower than the ending's on purpose: the sowing stopped being planned, not the whole plan, because the plant is still in the garden.
The two still dormant name the table they wait on: `CHANGED_RULES` wants a `diary_entries` row for a _job_ going wrong, and the first-of-the-year badge wants `planting_stage_events`.
Neither can be lit from the answer log, so do not light one by inferring it; the constants that would fill them say why in full.
The weather line and the photo plate are not built at all, because there is no observation history joined to this lane and nowhere to keep a photograph.

**What the gardener answered lives above the tab bar, appended and never edited.**
`apps/app/src/record/` is the log, in the shape `task_status_events` already has: the day the work happened, which the diary files against, and the instant we heard, which nothing shows.
It is a provider rather than a hook because both tabs read it, and a second copy would let the Diary miss a job marked done on Tasks.
Three answers: `Done` is a fact and files an entry, `Not today` is a deferral scoped to the day it was given and files nothing, and `I did not` is the second degree of a question and reaches the database as `user_declined`, which the enumeration calls a fact rather than an assumption.

**A job carries forward until it is answered, and an answered one leaves the day after the one it was answered on.**
Captain's decision, 19 August 2026.
A window that runs for nine days is handed to every day it covers, because a job that can still be done has to keep asking; before that decision an answered one kept being handed over too, so three consecutive mornings read finished with a done count of one on days that held no work at all.
`settledBefore` in `apps/app/src/record/answers.ts` is that rule and `stillAsking` in `day/day.ts` is its one reader.
It is read strictly before the day, because the day an answer was given is the day whose progress row, position and done count are built from it.
`Done` and `I did not` each settle a job; a deferral settles nothing and is the answer the carry-forward exists for.

**Answering what is still asking takes two readings of the log, and `jobsOn` is where both are taken.**
`settledBefore` keeps a job answered today on the day that answered it, so the card cannot vanish under the gardener's own finger; `answersOn` is what the Tasks screen lays over that stack to decide which card is on the stage.
Either one alone is a half answer, and the Garden tab took `settledBefore` alone until 20 August 2026: a gardener could work through every card on the day and find the bed still ringed as asking on the tab beside it.
So `jobsOn` in `day/day.ts` takes both, and a surface that wants to know what is still open reads it rather than assembling the pair again.
The Tasks screen is the one surface that needs the two apart, which is why it reads `buildDay` and `answersOn`.
A deferral is scoped to `today` rather than to the day being shown, in both readers, because a job put off this morning is still a thing said this morning where a stale season shows its last known day.
The one deliberate asymmetry is `anythingClosingThisWeek`, which still counts an answered job's window: it holds back the quiet day's reason rather than letting it claim something untrue, and that file says so.

**The device is where an answer is true, and the database is where it is sent afterwards.**
A garden is a place with no signal in it, so `apps/app/src/record/outbox.ts` keeps what each answer still owes and `send.ts` drains it one at a time, stopping at the first send the network could not carry rather than spending a request per answer proving the same thing.
A refusal is kept rather than retried for ever, because asking again gets the same answer.
`post-status.ts` is the only call, and it tells a refusal from an outage by the Postgres error code and nothing else.
**Nothing is sent while the season came from the device.**
`Season.origin` says which, `use-outbox.ts` is the one reader of it, and it is `device` for every season the app can read today: a season the phone replayed for itself has no `tasks` row behind any of its jobs, so every send would be a request to be told the identifier means nothing.
The scheduler slice is what flips it.

**A completion cannot travel as a task status, and no identifier can be made to agree until it can.**
`set_task_status` opens by reading the `tasks` row the answer names and raises where there is none, `tasks.candidate_id` requires a `task_candidates` row beside it, and `authenticated` holds no privilege on either table, so only the engine can write one.
The gate in `use-outbox.ts` is therefore correct and stays: removing it would burn every answer as a terminal refusal.
What a completion _means_ travels on its own instead.
A seed going into the ground is a change to a `plantings` row, and the account has had a write path for those since `0022_changing_a_bed_and_its_plants.sql`, so it is a third `GardenEdit` in `apps/app/src/garden/edits.ts` carried by `publish-edit.ts` and `use-edits.ts`.
Every later answer that means something about a garden arrived the same way, and there are ten kinds of edit now; a job that only ever happens once is the last of them.
**A seed in the ground is the one answer `knownAfter` never takes as read**: every planting is written into the account `planned` whichever flow wrote it, so only a send can put one there, and a run that assumed otherwise would lose the answer of a gardener who pressed Done with no signal and then closed the app.
It costs one request per plant in the ground on each launch, it writes nothing where the account already agrees, and it heals a garden the two copies had drifted apart on.

**A question is a job on the day, and it is answered about the job underneath it.**
`apps/app/src/day/confirmation.ts` decides it and `ui/task-card.tsx` draws it: two degrees rather than a boolean, inside the card, with the dashed boundary `voice-confirmation.html` states and no window bar, because its own window is not what it is about.
Two rather than three because whether a job happened is a genuinely binary fact, which is the exception the card itself names; the unsure route is a photograph and is not built.
Answering marks the question done and files the real answer against its subject, which is why a confirmation carries no diary lines of its own.
Neither is reachable in the app today, because the seeded season is a replay with nobody in the garden and the engine raises a question only about a job somebody was actually offered.

**The other of the two questions in the `observe.confirm` family is drawn as ordinary work, and only the question about a job is a gap in the record.**
`voice-what-does-it-look-like.html` settled it on 31 August 2026 and `questionAbout` in `apps/app/src/day/confirmation.ts` is where the two are told apart, off `isStageObservation` rather than off the shape of a template identifier, so a template renamed in the catalogue moves both sides at once.
Asking what a plant looks like is work with a real window that a gardener goes out and does, so nothing about it is a gap in the record and `Nothing written down` was false about it: the record holds everything it is going to hold until somebody looks.
It takes the ordinary status ladder, where the kicker names the last day it can be answered, and it loses the dashed box along with the kicker.
**Neither of those two questions draws a window bar, whichever it is**, and the gate is the family rather than an urgency rung: `isConfirmation` is true of the `observe.confirm` family and of nothing else, so the question about whether a crop is finished keeps its bar.
A confirmation is about a job that has already been and gone, so a bar counting down the question would be measuring the wrong thing, and the observation's bar is withheld on `voice-what-does-it-look-like.html`'s own measurement: with the bar the longest question on a frost day overflows the floor stage by 59dp and by 93 with a three-line headline, and six of the eight cases at 412 overflow, where without it those two fall to 13 and 47 and none of the eight overflows at all.
That same card refuses the urgency reading by name, that "the task card was read as giving an urgency 3 card no bar, and it gives no such thing": its urgency table names what each rung adds to the card below it, and both of its own drawn urgency 3 specimens carry a full window bar with ends, a spent hatch and a legend.
`apps/app/src/ui/a-window-bar-the-family-decides.test.tsx` is what holds the family reading against the urgency one, by standing the two questions in one open window and drawing each at every urgency there is: the observation loses its bar at all five and the finished question keeps its bar at all five, which no reading of a rung can produce.
That is what `overdueLine` beside `overdueSentence` in `apps/app/src/day/window.ts` is for: a card with no bar in a list used to be a card whose window had closed, and stating "Still open, closed today" over a question with four days left would be the card inventing a deadline it has just refused to draw.
**Its two answers moved from inside the card to the day's foot**, where every other card's answers are, and both are choice controls rather than a primary and a quiet one, because neither of them is the answer the screen is asking for.
That is a measurement rather than a taste: drawn inside the card the pair scrolled out of sight behind a hidden scrollbar in five of sixteen cases, and a gardener standing in front of the plant cannot answer a question whose answers are below the fold.
`Not today` is drawn under them in the same 4dp step `voice-is-it-finished.html` puts a deferral under a pair at, and it needed nothing new in the answer log: `not-today` already files nothing and is scoped to the day it was given.
`degreesOnTheCard` and `degreesInTheFoot` are the one decision about where a question's answers go, so the card and the footer cannot come to disagree, and `apps/app/src/screens/what-the-plant-looks-like-walkthrough.test.tsx` walks the morning end to end.

**A job answered after its window has closed is asked when it happened.**
`apps/app/src/day/completion.ts` is that rule: one tap for the common case, three targets in all, and the picker is a bounded list rather than a calendar.
It never asks inside the window, because asking would make being on time cost more than being late.

**The app asks to be allowed to send after the first job is finished, never at launch.**
`apps/app/src/notify/asking.ts` is the whole of that rule and it is pure; `register.ts` holds the order and the failure handling with the platform passed in, and `platform.ts` is the wiring.
Nothing draws anything: the platform raises its own dialog, the reason in front of it is the completed job, and a gardener who declines has simply declined.
A phone with no permission, no network or no project id all end the same way, which is no address on file and nothing sent, and there is no screen anywhere that reports it.

**The phone's own notification list is a per-kind control too, so the three channels are named in words.**
`scenario-notifications.html` gives the frost interrupt a channel of its own so it "can be kept while the digest is muted", and draws no in-app switch for it, because Android already draws one under this app's name.
That delegation only works if those rows read as words, and every one of them carried the raw identifier until 22 August 2026: the choice on offer was between `digest.quiet`, `digest.active` and `frost.interrupt`.
`apps/app/src/notify/copy.ts` is the name and the sentence under it for each, in the same gardener prose gate `you/copy.ts` sits in, and `channelsToCreate()` joins them to the behaviour the shared table in `@trellis/domain` holds.
The two digest channels are named as a pair on purpose, because they are one message on two kinds of day, and the frost one repeats the promise the daily message already makes rather than writing a second one.
**It stopped being the only one on 11 September 2026**, when the captain settled that every notification is the gardener's to answer, so the card's own reason for drawing no in-app switch no longer holds.
The two controls are not a duplicate: the phone's list decides what a handset will show and the view decides what the product will send, so a gardener who wants nothing sent at all can now say so once for every handset they own rather than per phone.
Where the phone is refusing, the view's first row is what opens that list, which is the one thing only the phone can answer.
Nothing of this reaches an iPhone, which has no channels at all.

**A surface held back is a named constant with a date and a reason on it, and there is one left.**
`PLANS_ARE_IN_FORCE` in `apps/app/src/entitlement/plan.ts` is it, and it is false, per the captain's direction of 18 August 2026 that no feature is locked behind a plan while the MVP is being tested.
`DAILY_MESSAGE_SCREEN` in `apps/app/src/you/message-entry.ts` was one of the other two, true since 2026-08-18, and it went with that module on 6 September 2026 when the daily message stopped having a screen to hold back.
`ADD_CARD_AT_ONE_SPACE` in `garden/add-entry.ts` was the third, true since 13 August 2026, and it went with that module on 11 September 2026, when the captain took the add control off the row under a space and left that module with nothing to decide; see "There is no row under a space at all".
**The mark on a row still follows the handler rather than a prop**, so a row and its destination can never disagree about whether that destination exists; that is two handlers rather than one since 6 September 2026, and `ui/pick-row.tsx` is where the pair is argued for: `onOpen` draws the chevron, `onPress` draws no mark at all because the press is itself the whole change, and a row carrying neither is a bare stated row.
A constant of this shape stays where a surface really is held back, so that the day another one has to be there is a shape that does it.
**The comment on that constant is the lesson worth carrying**: it described the design system as it stood for five days after the card had already landed, a walkthrough read it as current, and a captain's decision was spent on a question that was already answered.
A comment or a line here that stands in for the design system is a claim about somebody else's work, and it goes stale without anything failing.

**The Account screen names the version drawing it, and no figure on it is written down.**
The app drew nothing about itself anywhere until 2026-08-18, so nothing a gardener or the captain reported from a handset said which code produced it, and a phone sat four days and six builds behind the trunk for a week with nothing on any screen to say so.
`apps/app/src/build-identity.ts` is the contract and `read-build-identity.ts` is the edge, in the split every other boundary in this app keeps, and `AccountScreen` takes the result as a prop so the block can be drawn and tested from a supplied identity.
**It states a version rather than a build ordinal, and that is the captain's instruction of 3 September 2026**: a version is the one figure a gardener can read off the screen and say back over the phone, and `Build 47` is the number expo.dev files a build under.
The commit went with it for the same reason, so what was three lines became two, and from 6 September 2026 it is a row like every other row on that screen, named `Version` and stating the version beside the name, with `Not recorded` as the answer where nothing names one.
The version is `app.config.ts`'s own, read off the installed binary through `expo-application`'s `nativeApplicationVersion` and off the manifest through `expo-constants` where there is no binary to ask, and `build-copy.ts` says what the block reads where nothing names one at all.
**The other two figures are kept and are the crash screen's alone.**
The version code is `expo-application`'s `nativeBuildVersion`, which reads Android's own package information: `eas.json` sets `appVersionSource: remote`, so EAS owns it and the app config never carries one.
The commit is `EAS_BUILD_GIT_COMMIT_HASH`, read in `build-env.ts` and published into the manifest by `app.config.ts` under one key both halves name.
**It is a build variable and not an update one**, so a build that later takes an over-the-air update reads whatever that update's manifest carried, which today is nothing, and the crash screen says the commit is not recorded rather than showing the build's own.
That is the honest answer, because after an update the build's commit is no longer the commit the running JavaScript came from; closing it means giving the two `type: update` jobs a commit of their own.
So the two surfaces say different things about one build on purpose: a gardener reads a version they can quote, and a maintainer holding a stack trace reads the tree it came from.
The design system draws no such block on either screen, so both are second drawings of the one `component-sign-out.html` already states, with no new component and no new token, and `docs/design-requests/2026-09-03-what-the-account-screen-states.md` is what routes this one back to the system.

**Expo commands run inside the app, never at the repository root.**
`expo` resolves from `apps/app` and does not resolve from the root, so a bare `npx expo` or `eas` command at the root fails with `ConfigError: Cannot determine the project's Expo SDK version because the module 'expo' is not installed`, or with `eas.json could not be found at <repo root>/eas.json`.
Either run the command from `apps/app`, or use the root passthroughs `pnpm eas <command>` and `pnpm expo <command>`.
`pnpm expo` delegates with `pnpm --filter @trellis/app exec`; `pnpm eas` goes through `apps/app/scripts/eas.ts`, which runs `eas` in the same directory with the prebuild guard below in front of it.
Add a new root script that runs EAS through that wrapper rather than reaching for a bare command, because a second route to `eas` is a second route past the guard.

**Getting it onto a phone.**
Google native sign-in cannot work in Expo Go, so a development build is required from the start.
`pnpm app:build:android` produces an installable APK and prints a download link, which opens straight from the phone's browser.
Install it once, then `pnpm app:start` and the phone attaches to this machine over the network.
From then on JavaScript changes reload instantly; a change to the native inputs needs another build.
A new native module is the obvious case, and React Native Skia arrives in build stretch 9b; a bundled font file is the quiet one, because it moves the fingerprint the same way.
`expo-secure-store` landed as one of these, so the first phone build after it is a rebuild rather than an update, and a development client older than it cannot read a session at all.

**A phone's wireless-debugging address is never written down, because it is wrong the moment it is stored.**
Android picks a new port every time Wireless debugging is toggled and a new one again for each pairing dialog, so a remembered `host:port` is a stale value that reads as a real one; `.env` carried `ANDROID_DEVICE_ADDR` at a port that had not been the phone's for weeks.
Find the current one rather than keeping one: `adb devices` for a phone that is already attached, and `dns-sd -B _adb-tls-connect._tcp` or `avahi-browse -rt _adb-tls-connect._tcp` for one announcing itself on the network.
`scripts/dev-setup.sh` does exactly that and connects to what it finds, which is why it asks nobody to type an address.

**Building the native project here instead writes `apps/app/android`, and the gate ignores that directory on purpose.**
`npx expo prebuild --platform android` writes it and continuous native generation rebuilds it from `app.config.ts`, so `apps/app/.gitignore` keeps it out of git.
Git is not the whole gate, though: Prettier reads the root `.gitignore` and never a nested one, and ESLint reads no `.gitignore` at all, so both are told about `apps/app/android` and `apps/app/ios` by hand, in `.prettierignore` and in `eslint.config.mjs`.
Without those entries one Gradle invocation is enough to fail `pnpm gate` on Gradle's own JSON and HTML, which is not this repository's to format.
Delete the directory when the build is done, because nothing in git speaks for what is in it.

**Nothing publishes from EAS while a generated native project is on disk, so `pnpm eas build` and `pnpm eas update` refuse to start while one is there.**
`runtimeVersion.policy` is `fingerprint`, and git ignores `apps/app/android` and `apps/app/ios`, so the archive EAS is sent can never hold one while the working tree the runtime version is read from here can.
Publishing under a reading taken of something EAS never saw is what is refused; `apps/app/scripts/generated-native-projects.ts` is the rule, `apps/app/scripts/eas.ts` is the wrapper every root script reaches EAS through, and the refusal names the directories and the one command that removes them rather than deleting anything itself.
`update` is guarded as well as `build` because it is the quieter one: nothing recomputes an update's runtime version, so it publishes under whatever this machine read and every installed app that disagrees simply never sees it.
`workflow:run` is deliberately not guarded, because that command runs the whole pipeline on EAS where every reading is taken of one tree.

**A prebuild artefact does not move the fingerprint today, and that is measured rather than assumed.**
`@expo/fingerprint` resolves this project as managed exactly because the native directory is gitignored, and a managed project has `android/**/*` appended to its own ignore paths, so the directory hashes to null and the hasher skips it.
Measured on 24 August 2026 against `@expo/fingerprint@0.20.9`: the hash was `805482b4` before an `expo prebuild --platform android` and `805482b4` after it, with and without the ignore paths eas-cli adds for a managed workflow, and the one difference between the two readings was `added dir android hash=null`.
**So a fingerprint diff whose only line names `android` with the reason `bareNativeDir` has not explained anything**, because a null-hash source appears in a diff and contributes nothing to the hash.
Build `72715cc3-1b09-47dd-94e4-eaa7c273c545` failed on `Runtime version mismatch` on 22 August 2026 and its diff named exactly that, and on these figures that directory cannot have been what differed.

**What really differed is `extra.buildCommit`, and it is measured to the hash as of 4 September 2026.**
`resolveBuildCommit` in `apps/app/build-env.ts` reads `EAS_BUILD_GIT_COMMIT_HASH`, which EAS sets on a build worker and nothing sets anywhere else, so `app.config.ts` publishes the commit into `extra` on EAS and null on a maintainer's own machine.
The resolved Expo config is itself a fingerprint source, so the two sides hash it differently every time and the runtime version the CLI computes can never equal the one the worker computes.
Build `2b106693-e0f3-4a50-9988-f13e0be0fd63` is the reading: it failed at `CONFIGURE_EXPO_UPDATES` naming `109d69145950af4f559c82d71c2f93819af72265` against `f7f927e4a72dc2c14d8767621786e273a228389e`, and its diff carried two entries, the `android` directory at a null hash and one changed `expoConfig` whose single differing key was `buildCommit`, empty here and the commit being built there.
`eas fingerprint:generate --platform android --build-profile internal` then answered `109d6914...` with nothing set and `f7f927e4...` with `EAS_BUILD_GIT_COMMIT_HASH` set to that same commit, which reproduces both figures exactly.
So the hypothesis this paragraph used to carry was half right: the resolved Expo config is what differs, and the environment values are not the part of it that differs, because `pnpm app:env:push` really has kept those two halves the same.

**So no EAS build started from a maintainer's machine can pass that check, and none has since `d5d28759` of 22 August 2026**, which is the commit that put the build commit into `extra`.
Build `1293b874-2e54-4846-baf2-20ad3971a645` of 29 August 2026 is what makes that a boundary rather than a guess: it finished, and its own commit `ae325585` predates `d5d28759`, so the config it fingerprinted carried no `buildCommit` at all.
**The fix belongs in the repository and is the captain's**, because every candidate moves the fingerprint and so orphans every installed build from every future update: dropping the key, filling it from git where no worker set it, or skipping the `extra` section from the fingerprint.
Until one lands, start a build with the commit supplied to the CLI, `EAS_BUILD_GIT_COMMIT_HASH=$(git rev-parse HEAD) pnpm eas build --profile internal --platform android`, which is not a way around the check: it hands the CLI the same true fact the worker reads for itself, so the two readings compare like with like and the artefact is the one a worker would have produced anyway.
**An update published from here still cannot reach such a build**, because `eas update` resolves the runtime version the same way and answers `109d6914...` unless that same variable is set, which is the defect rather than a property of the workaround.

**The workaround is measured rather than argued, as of 5 September 2026.**
Build `b625f41f-baf7-4f98-8a79-703059392294` was started from a maintainer's machine with the commit supplied, from `main` at `d17c7bdb`, and it finished.
`eas fingerprint:generate --platform android --build-profile internal` answered `109d6914...` with nothing set and `3d97abc3789d9db5c49ba3a18ad6301c3c5131f6` with `EAS_BUILD_GIT_COMMIT_HASH` set to that commit, and `assets/fingerprint` inside the finished artefact reads that second figure, so the command line tool and the worker computed one runtime version and `CONFIGURE_EXPO_UPDATES` had nothing to disagree about.
That is the first build started from here to pass since `d5d28759` of 22 August 2026, and it is evidence about the workaround rather than about the defect, which is unchanged and still the captain's to settle.

**A public value is read back out of the artefact rather than out of a settings listing, and `assets/app.config` inside the APK is where it is.**
A release build carries the resolved Expo config there, `extra.publicEnv` and all, which is what `expo-constants` answers `Constants.expoConfig` from, and `assets/fingerprint` beside it carries the runtime version the build was made under.
`assets/app.manifest` is not that file and never was: it holds the update's own id, its commit time and its asset list, so a reader looking for a public value there finds nothing and can read that absence as the value being missing from the build.
Read out of build `b625f41f` on 5 September 2026: every public value the contract declares is there, `EXPO_PUBLIC_ENGINE_URL` at `https://trellis-engine.tedsimonian.dev` among them, and `extra.buildCommit` is the full `d17c7bdb...`, which is the half a settings listing can never answer for.

**`eas.json` is a fingerprint source, so adding a build profile orphans every installed build from every future update.**
Measured on 1 September 2026 with `pnpm eas fingerprint:generate --platform android --json`, which names its sources: `eas.json` is in that list, beside `build-env.ts`, `.gitignore`, `src/env-contract.ts`, `src/build-identity.ts`, `packages/design-tokens/src/generated/tokens.ts` and the brand rasters.
Adding the `internal` profile took the android fingerprint from `de9bd4338eb02a008b7d2e9cc03763ebc52ac2dc` to `183c07fd84a2562967abf8786031301a04981af0`, on trees differing in nothing else.
**A workflow file is not a source**: adding `.eas/workflows/internal-android.yml` to that same tree moved the reading not at all.
So a change to `eas.json` is a native change however purely JavaScript the rest of the branch is, and it has to be planned for as one: the next build is a build rather than an update, and every handset already out there stops receiving updates until it takes that build.
That is what makes the reading below worth taking before assuming an update will reach anybody.

**A comment is a change to `eas.json` like any other, measured on 3 September 2026.**
The file's own note about the `develop` build profile says the profile's channel went with it, which is false: the profile and its update branch went and the EAS channel of that name is still Active, which "EAS holds fewer of those names than this table does" above records.
Correcting that sentence and nothing else took the android fingerprint from `550954c85be79070d04e0d81cea6e912f5d68ec9` to `627079f0b9e008f0f3faf3ee8aca9591c6807208`, on trees differing in nothing but those two lines of comment.
The same file's note that the version code on the captain's handset is 47 is stale in the same way, because `autoIncrement` draws the remote counter and every build since has moved it, and it is left where it is for the same reason.
So the sentence is left where it is and the correction is made above instead, because a native change is a thing to plan for rather than a side effect of correcting prose, and this file is not a fingerprint source.
The day something else moves that fingerprint is the day to carry the comment with it.

**A build already installed can be orphaned by the trunk without anybody deciding to, and `pnpm eas fingerprint:compare --build-id <id>` is what says so.**
It reads the fingerprint recorded on a real build and names the sources that differ from this tree's, which is a stronger answer than comparing two hashes because it says what moved.
Worked on 1 September 2026 against `1293b874-2e54-4846-baf2-20ad3971a645`, the build on the captain's handset: version code 47, profile `develop`, commit `ae325585`, runtime version `8a59f21d31b7f16de81350ae82bac0a4826bbb89`.
Three sources differed from `main`, which are `tokens.ts`, `build-env.ts` and `eas.json`, and `git log ae325585..origin/main` over those three paths attributes every one of them: `1562b44`, the single-branch collapse, which rewrote `eas.json` and `build-env.ts`, and `06e36e6`, a design-token pull.
So that handset was already unreachable by any update the day before anybody set out to reach it, and the answer to "can this ship as an update" was settled by the trunk rather than by the change asking the question.
**Ask this before promising a delivery**, because the two answers are a link the captain taps and a build somebody has to spend.

**An `.easignore` is not the fix for any of this and would cost something.**
`@expo/fingerprint` hashes `.easignore` as a source of its own, beside `eas.json`, so adding one moves the runtime version of every build that already exists and orphans each installed handset from the updates it would otherwise take.
It also replaces `.gitignore` outright for what is uploaded, which puts `.env` and `node_modules` one forgotten line away from an EAS worker, and it is deliberately not read as an ignore file by the fingerprint at all, so it could not remove a native directory from this machine's own reading.

**The Expo packages move together, on the patch line the installed SDK asks for, and `npx expo-doctor` is the check.**
It runs on every EAS build, so a failure there is noise sitting in front of a real build log.
Two of its twenty-one checks are about dependencies and in practice they are one: a package left behind pulls its own copy of a native module, and a native build may hold only one version of one.
That is exactly what happened on 22 August 2026, where `expo-notifications` held at `57.0.10` pulled `expo-constants@57.0.10` in beside the `57.0.9` the app itself named.
So bring the seven Expo packages up as one change and re-run the check, rather than taking whichever one a warning names.
Doctor needs the app's environment to read the config at all, so run it with the repository `.env` in place or with the three required values exported.

**`typescript` is in `expo.install.exclude` in `apps/app/package.json`, and it is the only thing there.**
The SDK asks for TypeScript 6 and this workspace is on 5.9; that is a major bump for all thirty-one workspace projects and for `tsc --build` over every one of them, so it is its own piece of work rather than a patch sweep's tail.
An exclusion is a decision on the record, which is why doctor is held at twenty-one of twenty-one rather than at nineteen with two known failures: a check that is always red says nothing on the day it goes red for a new reason.

**Four build profiles, in `apps/app/eas.json`, and "Branches and environments" above is the table.**
`development` is the dev client: internal distribution, an APK, and Metro on the same network.
`production` is the store shape, an app bundle, and nothing submits it yet.
`e2e-test` is the throwaway APK the Maestro run drives: `withoutCredentials`, so EAS signs it with a debug key rather than the project keystore, which is why the end-to-end flows cannot sign in even once the OAuth client exists, because Google matches the signing certificate.
`internal` is the real app as an installable APK, added on 1 September 2026 to replace the route the single-branch collapse deleted.

**Updates, not rebuilds, for JavaScript.**
`expo-updates` is installed and `app.config.ts` points it at `https://u.expo.dev/<project id>`.
Each build profile that ships names a channel of the same name, and the runtime version is the fingerprint policy, so a build only accepts an update whose native side matches its own.
That channel is baked into the binary, which is what keeps a development build and a shipped one apart: see "Branches and environments".
The pipeline publishes an update itself whenever the native side has not moved, and since 31 August 2026 it is the only route: the root script that published one by hand went with the second long-lived branch, because `eas update` takes no `--ref` and so published whatever was in the working copy to the one channel every shipped build listens on.

**Shipping a build happens on a merge, since 31 August 2026.**
The captain's decision of that day: `production-android.yml` carries a push trigger on `main` and starts itself, so what lands on the trunk ships.
That reverses the direction of 18 August 2026, which had disconnected automatic building on Expo because it built too often and ate the account's build credits, and it reverses it because two things underneath it changed on 31 August.
The Expo GitHub connection was restored, so EAS resolves a git ref again and a run no longer uploads whatever happened to be in somebody's working copy.
And the two long-lived branches became one, so a push to `main` is a merged change rather than a step on the way to one, and the two builds a merge used to cost are one.

**The cost control is inside the run and always was.**
EAS fingerprints the native project, looks for a build it already holds carrying that fingerprint, and builds only when none does; a run whose changes are JavaScript alone publishes an over-the-air update and spends no build at all.
So an automatic trigger costs roughly what the native side moves rather than what the repository moves, and a new native module, a bundled font and a change to `app.config.ts` are the three things that move it.
**That holds for runs that are serialized and fails for runs that overlap**, so the concurrency block in `production-android.yml` is what makes the fingerprint reuse real: two merges inside one build window would each look for a build the other had not finished, and each spend one.
It queues rather than cancels, because cancelling an in-flight run would drop the older change's ship, and the ordering it settles matters as much as the cost, since both runs otherwise publish to the one channel every installed build listens on.
**There is deliberately no paths filter on the trigger.**
One was tried as an outside control and was wrong twice over: a merge commit whose own tip changes no file matches no path, so the pipeline skipped itself in silence, and it was wrong about the app as well, since the bundle carries the workspace packages and the generated season.
A filter that can silently decline to ship is worse than a run that decides for itself.

**Run it by hand as well, when a build is wanted before a merge.**
`--ref` resolves again now the connection is back, so name the branch rather than uploading a working copy:

```
pnpm eas workflow:run .eas/workflows/production-android.yml --ref main
```

Without `--ref`, `eas workflow:run` packages the entire local project directory and uploads that, so an uncommitted experiment or a stale checkout is what gets built and what reaches the `production` channel.
Nothing in the tooling checks that and nothing can, so if you leave `--ref` off, prove the local copy first; every command below either reports or refuses, and none of them writes over anything:

```
git fetch origin main
git checkout main               # refuses on a dirty tree rather than discarding it
git merge --ff-only origin/main
git status --short              # this must print nothing at all
git rev-parse HEAD origin/main  # these two must print the same hash
```

**Never reach for `git reset --hard` to make one of those pass.**
The build is run from the captain's own checkout rather than from a disposable worktree, so a hard reset throws away work that lives nowhere else, and it makes the `git status` check after it vacuous: it is the one command that can turn a real answer into a clean one without anything being fixed.
Each refusal is telling you something instead.
A checkout that refuses means there is uncommitted work to commit, or to set aside on a branch of its own.
A `--ff-only` merge that refuses means this branch has diverged from the remote, so the right answer is to find out how before shipping it.
And `git status --short` printing anything at all means the upload would carry it, which is the whole reason the line is there; it prints an untracked file as readily as a modified one, and the upload carries both, so a clean tree is the thing being proved rather than the thing being arranged.
The two hashes are the same proof "Before you branch" already asks for at the other end of a change, said here about the copy that is about to be uploaded rather than about the copy a branch is cut from.

**`pnpm app:env:push` has to have run since any value changed**, because the fingerprint job reads the EAS environment and a production run fails outright without it.

**The pipeline lives on EAS, not in GitHub Actions.**
`apps/app/.eas/workflows/` holds the workflow files, beside `eas.json` as Expo requires.
`production-android.yml` is the one that ships: fingerprint the native project, publish an update when a matching build already exists, and build only when none does.
There were two of it until 31 August 2026, one per branch, differing only in the environment, the profile and the update branch; the second went with the branch it shipped.
`Base directory` in the project's GitHub settings on expo.dev has to be `apps/app`, because the app is not at the repository root and otherwise nothing is found.

**EAS is not reading the workflow files where they are, measured on 4 September 2026, so no pipeline here can be started by ref.**
`pnpm eas workflow:run .eas/workflows/internal-android.yml --ref main` resolved the file on disk and then answered `[GraphQL] Failed to read "/.eas/workflows/internal-android.yml"`, which is the repository root rather than `apps/app`.
`eas workflow:list` says the same thing from the other side: EAS holds `develop-android.yml`, `production-android.yml`, `preview-android.yml` and `e2e-test-android.yml`, it has never heard of `internal-android.yml`, and the revision it holds of the shipping pipeline was last updated on 22 August 2026, which is nine days before the push trigger was written into that file.
No build has ever run on the `production` profile, and before 4 September 2026 the newest build of any kind was `1293b874` of 29 August, so **nothing has shipped from a merge since the trigger was added** and the claim above that a merge ships a build is not true of the account as it stands.
Whether that is the base directory, the connection, or workflow sync being off is settled in a dashboard the captain holds and no credential in this repository reaches, so it is written down rather than diagnosed further from here.

**The trigger says when a run happens and the fingerprint says whether it spends a build**, and they are two different jobs rather than one control in two places.
`apps/app/eas-workflows.test.ts` reads the shipped YAML and holds both halves: the shipping pipeline starts on a push to `main` and no other branch, with no paths filter, and every other workflow in the directory starts only when somebody asks.
`e2e-test-android.yml` builds an APK and runs the flows in `apps/app/.maestro/`, and it stays manual because a `maestro` job needs a paid Expo plan and there is nothing about it a fingerprint can skip, so an automatic trigger would spend a build on every pull request that touches the app.
Its own `pull_request` trigger is written out and commented in that file, waiting on the plan alone now that the connection is back.
Validate any of them with `pnpm eas workflow:validate .eas/workflows/<file>`.

**The signing key and the OAuth client are a pair.**
EAS created the Android keystore on the first build and keeps it.
`pnpm eas credentials -p android` prints its SHA-1, and Google's Android OAuth client names that fingerprint together with the package name `com.tedsimonian.trellis`.
Changing either one breaks sign-in, which is why the app id is fixed in `app.config.ts` with a comment saying so.
Reading the fingerprint off a built APK instead needs `apksigner`, not `keytool`: the APK carries an APK Signature Scheme v2 signature and no legacy JAR signature, so `keytool -printcert -jarfile` answers "not a signed jar file".

**Sign-in needs three things to agree.**
The Android OAuth client authorises this build to ask Google.
The web client id is the audience Google mints the ID token for, and it is what `GoogleSignin.configure` is given, on both platforms.
Supabase accepts the token only because that same web client is registered on its Google provider.
Until the Android client exists in Google Cloud, sign-in fails on the device with `DEVELOPER_ERROR` however correct the code is; that is a missing credential, not a defect.

**iOS is deferred**, per plan section 2.5, so `@react-native-google-signin/google-signin` has no config plugin entry.
Without Firebase its only job is the iOS URL scheme, which needs an iOS OAuth client that does not exist.
`app.config.ts` says this where the plugin list is.

## The app's environment

The repository has two environment files at its root and neither is in git: `.env` is what local work and a `development` build read, and `.env.production` is what a production build reads.
Both files name the one project, read on 2 September 2026, and "Branches and environments" above is where that is set out and where the project is named.
`.env.example` and `.env.production.example` are their shapes, are in git, and hold no real value.

**Both files carry the same names, so the file is what says which environment a value belongs to.**
It replaced a `PROD_` prefix on 2026-08-13, when it was the whole of the guarantee that a production build could not silently point at a development database.
It is not that guarantee now, because there is one database: both files name it, all three EAS environments name it, and every build profile reads one of those environments, so a production build reads the same project local work does.
What the shape leaves is somewhere for the two halves to diverge again, and something that would show it.
`resolveProductionEnv` in `apps/app/build-env.ts` reads `.env.production` and nothing else: `.env` is not merged under it and neither is `process.env`, so a developer with `EXPO_PUBLIC_SUPABASE_URL` exported in their shell cannot poison a push to production.
Where there is no `.env.production` there is no repository either, which is the EAS worker, and `process.env` is read on its own instead.
`resolveBuildEnv` keeps the ordinary shape for development: `.env` parsed, then `process.env` over the top, because a shell export beating a local file is what a developer expects.
A production value that has not been recorded yet is commented out rather than left empty, because an empty value is present-but-malformed to the schema and would fail the push instead of being skipped.

Expo reads `.env` from the project directory rather than the workspace root, so `apps/app/build-env.ts` reads the root files explicitly and `app.config.ts` publishes the result into the Expo manifest's `extra`.
`apps/app/src/env-contract.ts` is the Zod schema every reader uses, and it is the allow list: it strips everything it does not declare, so a secret in the same file cannot reach the app.
Adding a value to the app means adding it there and nowhere else.

A file is parsed rather than loaded into `process.env`, deliberately.
`.env` also holds an `EXPO_TOKEN`, and it is a dead robot: `trellis-claude` authenticates and is authorized on nothing, so pushing it into the process shadows the working credential and every `eas` command answers `Entity not authorized: AppEntity[...]` as though the account were at fault rather than the token.
**The working credential is the `Hostinger VPS` robot**, a Developer on the `tedsimoniandev` account, which `~/.bashrc` exports as `EXPO_TOKEN` from `~/.config/expo/token`, so an ordinary shell already carries it and `pnpm eas` inherits it.
Nothing in this repository may load `.env` into the process before running an Expo command; `apps/app/scripts/eas.ts` deliberately does not.

An EAS worker cannot read either file, so `pnpm app:env:push` copies the declared values up to the EAS `development`, `preview` and `production` environments, which the build profiles name.
It is the only thing that writes them: `.env` fills `development` and `preview`, and `.env.production` fills `production`.
Every value goes up as `plaintext` in every environment, because each one ships inside the installed app, and hiding it from the maintainer would not hide it from anybody holding the app.
Run it after changing any of them, and run it before the first `production` build, because `app.config.ts` refuses to return a config when a required value is missing.

**`EXPO_PUBLIC_ENGINE_URL` is `https://trellis-engine.tedsimonian.dev` in both files and in all three EAS environments, since 3 September 2026.**
There is one trunk, one Vercel project and one deployed lane, so there is one address at which `apps/engine` answers, and the two files carry the same one for the reason they carry the same Supabase project: the shape is kept for the divergence it would show rather than because the halves differ.
It had never reached a build at all before that day, so account deletion on any installed build stopped with the sign-in intact, which is what "A deletion that got half way says so once" above describes, along with the retry that was taken off it.
A value only reaches a handset through a build or an update that reads its EAS environment, so an app already installed carries whatever it was built with until the next one.

**An address is established from the deployment record and never from the name.**
Until 3 September 2026 `.env` named `https://trellis-engine-dev.tedsimonian.dev`, on a reading taken on 29 August that was true that day: the second long-lived branch deployed to a Vercel custom environment behind that domain, and it answered 405 on `GET /api/identity` and 401 on `DELETE`.
The collapse of 31 August deleted that environment and that domain, and the name outlived them, because `tedsimonian.dev` is on Vercel's own nameservers and every subdomain of it resolves to Vercel's edge whether or not a deployment stands behind one.
So the dead name answered 404 with `x-vercel-error: DEPLOYMENT_NOT_FOUND` rather than failing to resolve, and pushing it would have looked like configuring the app rather than breaking it.
**404 is a name with nothing behind it, and 405 on `GET` beside 401 on `DELETE` is the route's own guard answering**, which is the cheap probe; `vercel inspect <url>` is the record behind it, and it names the deployment, its target and the functions its build carries.

## Measuring the product

`apps/app/src/analytics` is the whole of it, and the captain asked for it on 25 August 2026: analytics, feature flags and A/B testing, through PostHog.
It is one boundary in the shape every other boundary in this app is drawn in: `events.ts`, `installation.ts`, `flags.ts`, `payload.ts` and `analytics.ts` are pure and take the platform as an argument, and `configuration.ts`, `installation-store.ts`, `posthog.ts` and `use-analytics.ts` are the wiring.
**Nothing is drawn.** No surface anywhere tells a gardener the product measures itself and none offers a way to decline, because both are the captain's decision and a design system question.

**Nothing personal can travel, and that is a property of the design rather than a rule somebody keeps.**
Four things hold it up and each closes a different door.
The event vocabulary is closed in the type system, in the shape `REPEAT_BY_FAMILY` and its neighbours already use, so a measurement added to the union fails to typecheck until somebody has said what it carries.
**There is deliberately no shape for free text at all**: a property is a word off a named list, a whole number inside a stated range, or yes and no, so a container label, a town, a crop name and a diary line cannot be expressed rather than being filtered out.
`payload.ts` builds the wire payload by walking `PROPERTIES_BY_EVENT` rather than by reading the event object, so a key nobody declared is never looked at even where a caller got past the compiler.
And every word list is read off the module that owns it, so `flow` is `FLOW_KINDS` and `answer` is `ANSWERS` rather than a second copy of either.
`events.test.ts` and `payload.test.ts` are the gates, and the second serialises a whole batch and refuses a town, a crop, a bed name and an address anywhere in it.

**The name a measurement is recorded under belongs to an installation and to nobody.**
`installation.ts` mints it from a drawn string and the instant the app was first opened on this handset, and it is derived from nothing: not the auth user, not the profile, not an email, not a platform device identifier, not an answer.
It is a **handset** key, `ANALYTICS_INSTALLATION_KEY` in `device-keys.ts`, and that classification is load bearing rather than tidy.
`purge_profile` is the one act in this product that deletes anything, and the measurements have to survive it carrying nobody, so the name must not be reachable from anything that deletion removes and must not be cleared with it; a gardener key would fail both halves, because `forgetGardenerState` would clear it and the next launch would count one installation as two.
Two gardeners signing in on one handset are measured as one installation, which is what the word means.

**No software development kit, and no native module.**
`posthog-react-native` composes the handset make, model, name, locale, timezone, screen size, operating system and version onto every event, which is several of the things this boundary exists to refuse, and a client that builds its own property bag defeats a vocabulary closed in the type system however carefully the call sites are written.
So `posthog.ts` is two calls, `POST {host}/batch/` and `POST {host}/flags/?v=2`, and nothing is added to the build at all, which means the EAS runtime version is untouched and the first build after this lands is an ordinary over-the-air update rather than a rebuild.
What it costs is session replay, autocapture, surveys and the client's own flag caching, and autocapture is the opposite of what was asked for since it records every press including what was typed into the field being pressed.

**The request's own address is not something the app can withhold, and it is the captain's to settle.**
Every event carries `$geoip_disable: true`, which stops the service working a place out of the request, and `$process_person_profile: false`, which stops it building a person out of these events at all.
Neither stops the address itself being recorded: that is **Discard client IP data** under the project's own settings, and it has to be turned on in the dashboard.

**A build with no key configured is every build there has ever been, and it is the case the whole boundary is written around.**
`EXPO_PUBLIC_POSTHOG_KEY` and `EXPO_PUBLIC_POSTHOG_HOST` are both optional in `apps/app/src/env-contract.ts`, and both have to be recorded before anything is sent, because the service runs a United States cloud and a European Union one and a default would decide which side of that line a gardener's measurements land on.
With no configuration the store queues nothing, asks nothing, arms no timer and holds every flag off, which is exactly how the product behaved before any of this existed.
The key is checked for the `phc_` prefix a project key carries, which is the same guard the Supabase publishable key gets: a personal key and a project secret key carry different prefixes and neither belongs anywhere near the app bundle.
`configuration.ts` reads the manifest itself rather than `env.ts` and never throws, because measuring the product may never be the reason the product does not start.

**A flag is read at launch and on the two events the app's own clock already reads on, and there is no third trigger.**
`use-analytics.ts` follows the clock exactly as `season/use-forecast-refresh.ts` does, so the day turning over and the app coming back to the gardener's hand are the whole of it.
**A flag that cannot be read is off and that is not a failure**: the reason goes to `apps/app/src/log.ts` and no further, and the product behaves as it does with the flag off.
It does not replace `PLANS_ARE_IN_FORCE`, which is a decision on the record with a date and a reason on it; a flag is for a switch somebody has to be able to throw between builds, and the one declared today is `analytics.paused`, which stops the product measuring itself.
No surface reads a flag, so there is deliberately no hook for one: the store reads `analytics.paused` itself, and `use-analytics.ts` records in place what the three-line edge would be and why it arrives with the first surface that needs it rather than ahead of it.

**Which arm of an experiment an installation is on is settled by the first reading and never moved.**
So a screen cannot change under somebody halfway through a flow, and the arm travels as a `$feature/<key>` property on every measurement rather than as an identity of its own.
`EXPERIMENTS` is empty, which is the honest state rather than a gap: starting one is a decision about the product.
The flags themselves do move on every reading, which is what makes the switch above a switch.

**Four measurements, chosen rather than swept up**, and each is raised from exactly one place.
`app.opened` follows the platform's own foreground signal rather than the clock, because a phone left on the kitchen table turns its calendar over without anybody opening anything.
`setting.up.reached` and `setting.up.finished` answer the question nothing else can, which is which step of setting up a gardener stops at; the step is recorded once per flow rather than once per screen, because the container step takes several screens and the step is what the gardener was promised.
`job.answered` sits in `RecordProvider.append`, which every answer the gardener gives already passes through, so nothing is instrumented twice.
A measurement is held in memory, survives a walk to the bottom of the garden and does not survive the app being closed, which is where this parts from `record/outbox.ts`: losing an answer loses the gardener's work and losing a measurement improves a count slightly less.

**The visual harness sends nothing**, and that is a property of the bundle: `configuration.harness.ts` answers null on both routes, so the whole boundary is cold under the flag.
`analytics/harness-sends-nothing.test.ts` is that half and `apps/app/harness-inertness.test.ts` is the other, which is that no real module names a stand-in.

## Third-party notices, and the screen that carried them

**There is no notices screen, and `docs/licensing.md` is the record of what each obligation rests on instead.**
There was one from 19 August 2026 until 3 September 2026, one press behind a **Notices** row on the Account screen, and the captain took it out that day, on the reading that a generated list of package licences is not something a gardener has any use for.
The row, `apps/app/src/screens/notices-screen.tsx`, `apps/app/src/notices/`, `apps/app/src/generated/notices.ts`, the `tools/notices` package that wrote it and both of its commands went together, and nothing replaces them.

**Three of the four obligations it carried are met without it, and one is not.**
Both bundled faces carry their own copyright line, licence and address inside their `name` table and ship byte for byte, which is exactly what clause 2 of the Open Font Licence accepts; Google's mark is governed by the branding guidelines `apps/app/src/ui/google-button.tsx` satisfies rather than by an attribution screen; and Open-Meteo, which asks for attribution wherever its numbers are shown, is credited on the Account screen, which is the only place in the product that names it at all: the city screen named it without naming the licence and was reachable only by a gardener who already had a garden, and that screen went on 6 September 2026.
**That credit is owed rather than explanatory, which is what makes it the deliberate exception to the rule that a row is a name and its answer**: the name is the source and the line under it is the licence, because a source named without its licence is half a credit.
The package licences are the one that is not: the permissive ones ask for their notice to travel with a distributed copy, that screen was the only place in an installed build they appeared, and nothing carries them now.
So it is a gate on shipping in the same way the non-commercial term on Open-Meteo's free tier is, and both are the captain's to settle.
`docs/licensing.md` holds the whole of it, including what was read out of each font's own `name` table on the day the screen went.

**Do not build a replacement screen**, because taking this one out was the captain's own instruction rather than a consequence of something else.

## The season the app opens on

The engine plans a real season into `tasks` on a schedule, but the app has no reader for one yet, so `tools/season-seed` stands in on the device.
It runs the real engine over the committed data one day at a time and writes what the validator released into `apps/app/src/generated/seeded-season.ts`.
Nothing is invented: the same `generateCandidates` and `validateCandidates` the simulator runs produce it, and `pnpm seed:check` refuses an artefact the curated data would not produce today.

**Three files have to move together**, and `SEED` in `tools/season-seed/src/season.ts` names them: the space fixture `data/fixtures/minneapolis-app-seed.yaml`, the weather recording for the same cell and first day, and the planting dates inside that fixture.
Move one and move all three, then run `pnpm seed:generate`.

**The recording has a fixed end and is deliberately not rolled forward.**
A forecast reaches seven days and the plan reaches the autumn frost, so from the eighth day the app has no weather for the day it is drawing.
Generating against today would make the artefact a function of the clock, so `pnpm seed:check` would fail every morning; stretching the recording to cover the season would be shipping weather nobody published.
So the day's own quiet strip says the weather is out of date instead, which is what the design system asks it to do, and the generated artefact states in its own banner which week the recording covers.
The retake recipe is on `SEED`, and the planting dates move by the same number of days so the garden stays the same garden.

**The artefact also carries the crop records the garden plants.**
The Garden tab states what each plant needs to grow in, and every figure on that card is read from a curated record rather than chosen, so the records have to be on the device.
Every curated record is written, keyed by slug and sorted, into `apps/app/src/generated/crop-catalogue.ts`, which is around 700 KB of the bundle for the 35 records `data/crops` holds.
The seeded space plants four of them, and the other thirty-one are there for onboarding: the shortlist narrows the whole set for one place, and the whole catalogue in front of it has to be able to name what was left off, so a subset of the catalogue would be a subset of what a gardener may choose.
`garden/use-add-planting.ts` and `garden/use-restore.ts` are the other two readers, and both need any crop a gardener has ever planted rather than the seeded four.

**The artefact holds candidates, not tasks.**
A candidate carries no language, so the app calls `synthesise(candidate, at, units)` on the device and a change to a unit setting re-renders every sentence from the source figures rather than from a stored one.

**The wire carries what the day decided not to ask for, filtered to a closed vocabulary.**
`SeededDay.held` is a list of `HeldNote`, and it is never the engine's own sentence.
The engine writes a reason for every rule that declines and a sweep counted at least 102 distinct shapes across 13 families, all of them written for a log: no copy cap, no folk-measure gate, no unit-token gate, and one family that is the product admitting a curation hole.
So `packages/domain/src/held.ts` closes a set of three facts, each a value with named figures and no prose in it, and `replaySeason` keeps only the holds that carry one.
A hold with no entry in the set carries nothing at all, which is the same rule a crop field marked low confidence already gets: silence rather than a sentence.
`docs/held-reasons.md` is the whole accounting, including which 53 of the 102 shapes map in, which 27 of those are drawn, and why the other 49 stay silent.

**`apps/app/src/held/spoken.ts` is the one place a held reason becomes words**, and the gate over that table is the gate over every held sentence the product can say.
`spoken.test.ts` walks `HELD_REASON_KINDS` through it and holds each entry to `renderRule.cardBodyMaxChars`, the folk-measure vocabulary, the unit-token vocabulary and the three words `voice-rules.html` bans, at the longest thing a gardener reads rather than at one example: the rain clause is never drawn alone, so it is measured inside the joined quiet-day line, at every horizon the curated catalogue can produce.
Silence is an entry too: a kind the app says nothing about is written `null` with the reason beside it, so it is a decision on the record.
`eslint.config.mjs` names the file in the folk-measure and hardcoded-unit lists beside every copy module the app draws prose from.

**The quiet day's rain sentence is said in the future tense, and the design card's past tense is the half that is wrong.**
`scenario-quiet-day.html` publishes "Monday's rain covered the watering, and nothing has a window closing this week", calls it the whole load-bearing sentence and says this half is a measured rainfall.
The engine holds no measured rainfall: `waterFacts` sums the forecast from the day being planned, so what stopped the watering is rain that is forecast and still ahead of the gardener.
The captain settled it on 22 August 2026 in the engine's favour, because skipping today's watering because rain is due is itself a forward-looking decision, and firstmate is correcting the card rather than the app matching it.
So the app says "Rain in the next three days covers the watering, and nothing has a window closing this week", and the horizon is named for the same reason the tense was changed: without it a gardener cannot tell a rainfall from a forecast.
**The horizon is read and never chosen**: the note carries the length of the forecast slice the engine really counted rain over rather than the cadence it asked for, so a day near the end of a recording never names days the forecast did not cover.
That figure is one to seven across the whole catalogue, so `countWord` always spells it; one day names the day rather than counting it, which is the idiom `daysLeftSentence` already uses at the small end of the same file.
Where a day holds several rain holds the sentence names the furthest horizon, because it is the only figure true of every plant one sentence speaks for.
`watered_recently` is what stops it overclaiming: the engine checks the watering can before the rain, so a day carrying any `watered_recently` note is a day where rain is not the whole story and the half is withheld whole rather than narrowed.
`restReasonLine` in `apps/app/src/day/copy.ts` is the one place the two halves are joined and the opening one is capitalised, and each is drawn alone where the other does not hold.
**None of it is reachable in the app's own season**, because the seeded recording is a week of August whose rain never covers what a crop needs; `day-resting` in the visual harness is the only picture of it.

**The wire carries the week the plan was built with and what the last rebuild moved.**
`timeInvestment` is on the season because rebuilding it has to spend the same week rather than a fresh one; the three `time_investment_*` columns on `profiles` are its real home and it lives here until the app writes that table at run time.
It was `timeBudget`, a band, until 11 September 2026, and a season written before that day is lifted rather than migrated: `liftedInvestment` in `apps/app/src/day/season.ts` reads the stored band through `timeInvestmentForBand` and `withoutTheBand` drops it on the way back out, so the key stays at `v2` and no plan is thrown away.
Dropping it is the decision rather than the tidying: keeping both would write a coarser second statement of one answer back on every store for the life of the install, and a reader meeting the pair would have no way to tell which of them the plan in front of them was built against.
`replan` is `{ saidOn, movedJobs, added }` and is what the day reads to tell the gardener their plan changed.
`saidOn` is the day the line was first drawn rather than the day the rebuild happened, and `storedSeasonFrom` lifts an older account's `on` into it rather than bumping the key, because under that build the line was drawn on that day and on no other.
Null on the committed artefact: nobody was asked how long the seeded gardener's week is, and it has never been rebuilt.
`SEASON_KEY` is `trellis.season.v2` for those two fields and for the list of spaces, and a version one season is not read at all rather than migrated, because the week cannot be recovered from a value written before the field existed.

**`seasonFromWire()` in `apps/app/src/day/season.ts` is the seam.**
It is the one place a wire shape becomes a domain shape, with both window dates as ISO strings, which is the shape a row from Supabase arrives in.
`loadSeason()` is the same function over the committed artefact, and it now has two callers and no third: the visual harness's stand-ins and the tests.
When the scheduler lands, only `seasonFromWire` changes.

**The seeded season is a fixture, not a fallback.**
`apps/app/src/use-season.tsx` reads the gardener's own season off the device, and `app.tsx` draws onboarding once the database has said there is none too.
Putting one committed Minneapolis garden in front of somebody in Seville would be the product inventing a garden, and so would putting setting up in front of somebody whose garden a read could not reach; see "A garden comes back after a reinstall".

**Replaying a recording shortens the forecast each morning.**
The engine reads `forecast.days` as the days ahead of it, so a fixed recording fed whole to a later day plans against weather that has already happened and warns about a heat run that is over.
`forecastFrom` in `tools/season-seed/src/season.ts` is that slice, and `tools/season-seed/src/season.test.ts` holds it in place.

## Onboarding

Two flows walk the same screens, in `apps/app/src/onboarding/` and `apps/app/src/screens/onboarding/`.
Setting up is six steps between signing in and having a garden, and it was seven until the captain's playtest of 5 September 2026.
Adding a space is five, because where the gardener lives and how long their week is describe the gardener rather than a place and are already answered; `garden-plot.html` calls that "six asked, two carried over" and is still counting the flow that playtest cut.
The pure half decides and the screens draw, which is the same split every other surface keeps.

**The flow is five questions and a choice, in the captain's own order, and that is the playtest of 5 September 2026.**
Their words were that setting up asked "way too many questions and too many words and too many information in general", and the order they gave is where the gardener is, where they will grow, what they will grow in, how much time a week and how much sun.
The sixth thing they asked for is "a step before recommending plants and allowing the user to select the plants they want", which is the `Plants` step below.
`ALWAYS_ASKED` in `apps/app/src/onboarding/space.ts` was ten answers with up to six more conditional on them, and the most questions a gardener could be asked before they saw a single plant was fifteen rather than sixteen, because the greenhouse question and the overhead question are exclusive on `exposure`; it is seven answers now, with two conditionals.
Five routes went with it: `Fixed`, which prefaced question one with what stays as it is set, `ReadBack`, which stated the bed back before the plant list, and `Facing`, `Purpose` and `Growing`, which asked which way the bed faces, what the bed is for and what is already in it.
**Every dropped answer is classified rather than merely removed**, because a silent degradation of the season plan is the one outcome that is not acceptable here: `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` holds one row per answer saying whether it is unused, derived, defaulted or defended, and what each of them costs.

**`steps.ts` is the only thing that knows how many steps there are, and `flow.ts` is the only thing that knows the order.**
One `STEPS` table drives both flows, because the step number, the progress fraction and the way forward are three readings of one fact.
The flow is a line with two branches on it, and both are read off the answers rather than off a stack of visited screens: whether the gardener typed a town, and whether they said greenhouse.
That is what makes back land on the screen that asked the last question.
Backing off the second flow's first screen is the way out of adding a space, which is `backFrom` answering null and the screen calling `onLeave`.

**Which way out of step one a gardener takes is decided by whether they have a place, not by which screen they are standing on.**
No place means the screen that takes a typed town, and that route is a first-class path rather than a fallback: `data/enums/location_source.yaml` says so and the refusal message names it out loud.
Sending both ways to `Found` made the whole typed route unreachable until 2026-08-13, and a gardener who refused the permission walked to the end of the flow with no place at all.
`onboarding-walkthrough.test.tsx` is what holds it; see "The two test suites".
A step that finds it has no place draws `MissingAnswer`, which is the ruled late card, rather than an empty fragment: a screen that renders nothing under a working progress bar and a working Next is how that route stayed invisible through nine slices.

**Adding a space re-plans from today across every space, under the one shared weekly budget.**
The captain settled it on 12 August 2026, decision `add-space-replan`: a gardener has one hour a week, not one hour per space, so planning the new bed forward on its own would let two plans together exceed the promise the product printed.
Work already promised can move, and the accepted cost comes with a condition: the gardener is told rather than having their plan quietly rewritten.
`apps/app/src/season/replan.ts` is the rebuild and the count, `use-season.tsx` holds what it produced, and `notice.ts` turns `replan` into the strip the day draws, on the first day it is seen and only where something moved.
Days before today are kept exactly as they were and handed back to the engine as what the garden is already carrying, so the shared week survives the seam.
The cell is taken off the stored season rather than derived again, because `guardFrostDates` is not idempotent and would pull the planting window in twice.

**The plan-moved line is said once, on the first day the day screen is opened after the rebuild, and then never.**
`scenario-add-space.html` takes the rule from `foundations-dark-theme.html`'s own band: the line is drawn while the stored date is today, the date is written the first time it is drawn and is never rewritten, and a rebuild already reported cannot report itself again.
One value moving one way, so it is `replan.saidOn` and never a flag with a clearing step.
Keying it to the day the rebuild happened lost the line for most gardeners, because adding a space leaves them on the Garden tab and the day is usually not opened again before midnight; that was live until 19 August 2026.
`notice.ts` decides whether the line is still owed, `withPlanMovedSaid` in `day/season.ts` is the write, and `day/use-plan-moved.ts` joins the two.

**A tab the gardener leaves stays mounted, so a screen being drawn is not a screen being read.**
There is no `freezeOnBlur` in this app, so the Tasks tab goes on rebuilding its day behind whichever tab the gardener moved to.
Anything that must happen when a surface is _seen_, rather than when it renders, has to be told: `navigation.tsx` reads `useIsFocused` and hands `TasksScreen` a `showing` prop, because React Navigation is that file's alone and no screen in this app knows it is in a navigator.

**Only the second flow asks for a name, and the field opens on the phrase the gardener already confirmed.**
With one space a name is a label; with two it is how a gardener tells their spaces apart on the overview and how a task says where to go.
`spaceLabelFor` in `space.ts` writes that phrase and is also what a cleared field falls back to, so pressing on without typing gives exactly what was on the screen.

**The container step is a table, not a screen per answer.**
`onboardingQuestionsFor` in `questions.ts` says which screens it has, given where the gardener will grow and what they will plant in: a raised bed answers five, which are what the container is, how many there are and its three dimensions, and a pot answers three, because a pot states no length and no width.
`ASKED_WHILE_SETTING_UP` is that list and it is what the captain's playtest of 5 September 2026 cut the run down to, from a run that could reach nine screens.
It is a narrowing of `questionsFor` rather than a second table, so the two cannot come to word one question differently, and `questionsFor` still builds all ten because the Garden tab reopens every one of them; see "A space carries six questions" above.
The run no longer differs by exposure, because the question a place under cover was never asked is one of the four that left setting up.

**A greenhouse is asked what kind it is on the step that asks where they will grow, not as a question of its own.**
The schema will not accept a greenhouse space without a profile, and the other four profile fields take their claim-nothing values.
`space.ts` says which and why.

**The shortlist reads two answers, and setting up stopped asking one of them.**
Purpose decides which crops are offered, through `eligibleFor` and `orderFor`, and `SHORTLIST_SIZE_CURVE` in `apps/app/src/onboarding/shortlist.ts` decides how long the list is, read at the minutes a week the gardener's own answer comes to, which is the whole of what the time question does here.
What the bed is for is not one of the five questions the captain asked for on their playtest of 5 September 2026, so setting up stopped asking it and passes a literal `trying_it` instead; the column is left where it is, no migration goes with it, and the space's own settings is still where a gardener answers it.
**Setting up's own shipped list does not move at all**, because `trying_it` excludes no category and orders the easiest crop first, which is exactly the list setting up already offered a gardener who gave that answer.
The step the playtest asked for in front of the shortlist is what answers the loss: a gardener who wants food chooses it themselves off the whole catalogue rather than being narrowed towards it, and `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` carries the whole reading.
The Garden tab passed the bed's own stored answer through `shortlistForSpace` in `apps/app/src/garden/add-planting.ts` until the captain's playtest of 11 September 2026, and passes `SHORTLIST_IS_NOT_NARROWED` for every bed now, so a bed answered `flowers` is offered a radish when its owner adds a plant to it and `garden/a-stored-answer-no-longer-narrows-the-list.test.ts` measures that over the real curated catalogue; see "A garden space's purpose is a column nothing in the app fills or reads".
A crop the place cannot grow is never on either list: `struggleFor` is the first unmet condition of the matrix, which asks season, then this space, then whether this space could start it at all, then container, then depth, then fill, then sun, then sowing time.
A crop the product could build no sowing job for crosses the last of those conditions rather than being checked ahead of them, and since 11 September 2026 it is a crossed row on the catalogue rather than a crop on no list at all; see "The catalogue is every plant there is" below and the confidence entry under "Things that are load bearing".

**The gardener chooses their own plants before the product suggests any, which is the captain's sixth ask of 5 September 2026.**
`Plants` is the whole curated catalogue, and it is the step in front of `Shortlist` rather than an overlay opened from it, so what the gardener chose is what the shortlist is drawn beside rather than a correction to it.
It is one step with the shortlist rather than a seventh, because the number a progress bar promises is a number of questions and choosing plants and reading what is suggested are two screens of one question; `steps.test.ts` holds both halves of that, and `'Route'` sits in the same row for the same reason.
**A crop that will not grow where the gardener is is still theirs to take**, which is the rule `grow-anyway.ts` already keeps, and it is why the step needed nothing invented for it: every card that does not fit carries `GROW_IT_ANYWAY`, and the refusals a press cannot overrule state their own reason in its place; see "Grow it anyway" below.
So somebody picking something that will not grow here is answered the way the product already answers it, which is to say what will happen on the row and let them choose anyway.

**There is no read-back, and the depth verdict went with it.**
The read-back stated the bed back before the plant list and it was the second half of what the captain called too many words, so `apps/app/src/onboarding/read-back.ts` and both of its tests are gone, along with `offeredBeforeDepth` and `DEPTH_NOT_YET_LOOKED_AT` in `shortlist.ts` and `readBackFrom` in `onboarding/facts.ts`.
What it verified is not lost, because the shortlist itself is the surface that says whether a bed is deep enough for a crop: `depthSuffices` is unchanged, `struggleFor` still checks depth, and the row that names a crop the bed is too shallow for says so in its own words on the screen where the gardener is choosing.
The captain's decision of 24 August 2026 that the verdict be measured against the crops this space would really be offered is therefore satisfied by there being one measurement rather than two.
`docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` stages the cut, because `scenario-onboarding.html` still draws the read-back as step 3 of seven.

**The catalogue is every plant there is, and one condition matrix decides everything drawn on it.**
The captain's playtest of 11 September 2026 refused the old screen in those terms: the cards were cramped and their prose was "incorrect most of the time and do not make sense", and what they asked for instead is "a list of conditions and show a checkmark, and a x mark based on which conditions your garden and environment meet with the plant".
`apps/app/src/onboarding/conditions.ts` is that matrix, and it is the centre of the view rather than the layout: eight conditions, the same eight on every card, in one order, and the status, the grouping, the colour down the card's edge and the marks on it are four readings of one report.
The set is closed and every table over it is a total `Record`, which is `missing-answer.ts`'s own shape, so a ninth condition fails to typecheck until somebody has said how it is checked, and a crop cannot invent one because a condition is a question this module asks rather than a field a record offers.
`struggleFor` is the first unmet verdict of that report rather than a ladder of its own, so the shortlist and the two flows that add a plant all read a view of the matrix and can never disagree with it.
**Four of the conditions the captain named are not in the set and each is a curation question rather than a comparison this could make honestly**: no curated record publishes a wind tolerance, none publishes a moisture a garden could be compared against, `shade_level` is what stands around a bed rather than a figure a crop states, and a climate row would restate the season, the sowing window and what a space can hold.
**Three marks rather than two**, because a fact nobody has stated is not a fact that is false: `not_said` is the dashed box the have-or-need mark already publishes, exactly one condition can reach it, and it never moves a status.
`apps/app/src/onboarding/condition-appearance.ts` holds the shape and the ink apart from whatever draws them, which is `garden/mark-appearance.ts`'s own rule that a table of three states can be proved distinct and a component cannot.
`docs/design-requests/2026-09-11-a-catalogue-of-every-plant.md` stages every string, the cross glyph, the third card rule and every departure this view makes, because the design system draws no catalogue at all.

**The grid is derived from what a card has to hold, and never from a width band.**
`CARD_MIN_WIDTH` in `apps/app/src/onboarding/catalogue.ts` is a card's own chrome plus two of the widest condition mark plus the gap between them, every term a token or a width measured through `layout/text-advance.ts`.
Two marks on one row is the whole of the constraint: a column narrower than that wraps the marks to eight rows and the card becomes the tall card the playtest asked to have made shorter, so a column that cannot hold two marks is not a column and there is deliberately no ceiling on how many do fit.
It reads the container width, which is what a surface really has, and **`bandFor` is deliberately not asked**: that function takes the window width, so feeding it a container width read `narrow` on the captain's unfolded panel, where a 707dp window holds a 587dp container, and the panel drew a list where the playtest asked for a grid.
A gardener who presses grid on a phone gets two columns, because one column is the list they could have chosen instead, and honouring the press with a single column would be refusing it quietly.
`gridLines` pads the last line with `null` so one card never stretches to the width of three, and the grouping is the filter row rather than headings, because a heading per status over every plant there is puts most of the screen under one heading nobody can scroll past.

**"Grow it anyway" overrules nine of the eleven refusals and is refused on the other two.**
`CAN_BE_OVERRULED` in `apps/app/src/onboarding/conditions.ts` is the rule and `grow-anyway.ts` re-exports `refusesGrowAnyway`, its one reader, because the matrix reads that table to decide a status and the press reads it to decide whether it stands, and two tables saying which refusals are the gardener's is two places for them to disagree about one crop.
Both flows call it, so setting a garden up and adding to one later answer a press the same way.
Nine of the struggles are the app's judgement about a garden it has never seen and the gardener is entitled to a different one.
**The other two are statements about the product rather than about the garden**, and neither leaves the gardener anything to disagree with.
`never_reaches_the_ground` is the app saying it has no curated route out of the tray, and `no_sowing_to_stand_behind` is the app saying the crop's own sowing figures are curated low confidence, which blocks every task built from them.
Honouring either press builds a plan that cannot exist: a sweet pepper grown anyway in an open Minneapolis bed drew two jobs telling the gardener to buy seed and mix, then nothing at all for the remaining two hundred days.
The refused press states the row's own reason under `CANNOT_PLAN_THIS_ONE` and replaces the control, because a refusal offers no retry.
**The struggle handed to the press is the refusing one and never the first crossed row**, which is `refusingCondition` beside `firstUnmet`: a card is coloured by its status, so the press has to read the row the status was decided on.
Measured on 10 May 2027: a nasturtium in a 4 cm windowsill tray at two hours of sun crosses container, depth, sun and sowing time, its first crossed row is an overrulable `wrong_container`, and the row its `cannot_grow_here` was decided on is `no_sowing_to_stand_behind`, so handing the first one over would let a gardener through on a card drawn `Cannot grow here` into a planting no rule could release a job for.
There is deliberately no second guard over the `acquire` family: the crop never enters the picks, so no planting exists for the engine to be asked about, and two rules for one decision is a place for them to disagree later.

**A press that is honoured has to produce a plan, and until 25 August 2026 it produced nothing.**
The captain's principle of 24 August 2026 is that a gardener can still grow a crop at any point and the product only suggests.
A pick taken through the control on a row reading `Past its sowing window` was written as a planting both sowing rules then declined every morning for the rest of the year, so the crop was chosen, no card was ever offered for it, and there was nothing anywhere to press.
Three things produced that one silence and each is fixed where it was made.
`acquire.plant` was dated against the day the hardening-off run opens, which is behind a gardener who chose the crop late, so `acquire.plant.run_open` is the same job dated against the last day that run still fits inside the season and `usableUntil` on the need is what chooses between the two, exactly as `acquire.seed` and `acquire.seed.sowing_open` already are.
`sourceForPick` in `apps/app/src/onboarding/space.ts` is now shared by both flows, because setting up read the calendar alone and never the row's own reason, so a late pick was written as a seed whatever the gardener had been told.
And `canBeBoughtAsPlants` in `packages/task-engine/src/acquire.ts` is what stops the fix moving the silence: fourteen of the thirty-five curated records state neither the planting-out date nor the hardening-off run, which are the two figures the bought-plant job is dated from, so a late pick of one of those stays a seed rather than becoming a planting no rule can speak for.

**The other eighteen records needed the sowing itself, and `packages/task-engine/src/insisted.ts` is that judgement.**
A planting the gardener chose **after** the last window for it here had shut is offered its sowing from the day they chose it, outdoors through `insistedSowWindow` and under cover through `insistedIndoorSowWindow`, because a windowsill tray never reaches `ruleSowDirect` and would otherwise have no escape route at all.
Two things have to be true and both are already stored.
`sowingOutlookFor` has to answer `shut`, which is the same judgement that drew the row the gardener pressed, so a crop with a real window still ahead of it is untouched: basil chosen on 15 April is past its sowing under cover and three weeks short of sowing outdoors, and what it needs is the May window rather than a second card today.
And `plantings.stage_entered_on` has to be later than the day the window shut, so a crop chosen in April whose window ran out in May keeps the silence it already had: that gardener was offered the sowing and did not take it, and the diary's "sowing time ran out" entry is the honest record of it.
`SowWindowDating` gains `chosen_after_the_window_shut`, which cites no curated calendar field, because the day is the gardener's own and citing `late_sowing_habit` would claim the record says there is a sowing left when it says the opposite.
The run is the family's own ceiling from `WINDOW_BOUNDS_BY_FAMILY`, so it is one card: suggested once and then out of the way.
`acquire.ts` reads the same two windows in the same order the rules read them, through `outdoorStart` and `indoorStart`, or `orderForRelease`'s invariant breaks and a sowing goes out on a day that refused the seed for it.

**The reason is then filed in the diary, once, on the day the crop was chosen.**
`scenario-plant-list.html` has asked for it since the plant list was drawn and it had never been built, so the product warned a gardener once, on a screen they then left, and said nothing about it again.
`apps/app/src/garden/chosen-anyway.ts` derives the reason rather than carrying it: `struggleFor` is the same judgement the row was drawn from and every input it reads is already on the device, so the entry says what the gardener read word for word rather than a second sentence written about the same crop.
`sowingClosedOn` goes silent for that plant, so the plant's own row on the Garden tab cannot argue with the card on the Tasks screen and the book cannot file "the last day it could have gone in was 5 May" about a plant that did not exist on 5 May.
It speaks only for a planting that is still `planned`, because `stage_entered_on` stops meaning the day the crop was chosen the moment the plant is sown; carrying the day the control was pressed is a column and a migration, and it is what the design card's own October example needs.
Three sentences the design system does not publish are marked as extensions and staged in `docs/design-requests/2026-08-25-a-crop-taken-anyway.md`.

**Two hard gates are left and both are curation rather than product.**
`never_reaches_the_ground` is one of the two struggles the control does not overrule, above, and the way out of it is curating `sowing.hardening_off_days` on the four records that mark it low.
`speakableIn` is the other and the larger: a crop whose sowing figures are marked low confidence is on none of the three lists, because every sentence a shortlist row could write about it would be false.
**It is no longer unreachable and no longer silent**, since the captain's playtest of 11 September 2026: the catalogue lists every plant there is, so such a crop stands there with its sowing row crossed under a status saying the product has no plan it could build, which is what the gardener was owed and never told.
The way out is still curating the field rather than adding a control, because what the product can do about the crop has not changed.

**Every card the gardener has not taken carries the control, at every status, and the word on it is the only difference between them.**
`GROW_IT` on a crop that fits and `GROW_IT_ANYWAY` on every other, drawn by `CataloguePress` under each of those cards, in `apps/app/src/screens/onboarding/crops.tsx`.
Only the struggling group had one until 21 August 2026, so a gardener could insist on a crop the app says will fail and could not reach a cucumber it says will thrive.
It is every card at every status since 11 September 2026, on the captain's own ruling that "If they decide to plant something that is clearly impossible to grow, we provide the necessary information, but it is ultimately there decision to go forward with it", and the crosses on the card are that information.
**A card whose crop is already on the list has carried none since 12 September 2026**, and states `ALREADY_ADDED` on the sunken ground where the control stood, which is the captain's own ask of 11 September 2026 that a crop already added be greyed out and say so; `CatalogueFoot` in that same file is where the two are told apart, and `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md` stages it.
One act behind every one of them, `flow.grow(row)`, because the refusal is a property of the row rather than of the status and a crop that fits has no struggle to refuse.
The list is still not a tick box: a crop is taken one card at a time by a named control at the foot of it, and the shortlist is the screen after it.
`docs/design-requests/2026-08-21-a-fitting-crop-a-gardener-can-take.md` stages the first half and `docs/design-requests/2026-09-11-a-catalogue-of-every-plant.md` the second.

**The photo route is not built.**
The prototype draws a camera and a screen that reads three facts off the picture, and the app has no image understanding, so those read-outs could only be synthesised.
The questions in `ASKED_WHILE_SETTING_UP` are the whole of the container step, which the design system's own card calls "the real path, not a fallback".

**Setting up writes the garden to the device first and to the database second, and the second cannot fail the first.**
`apps/app/src/onboarding/publish.ts` holds both rules and `post-garden.ts` is the one call, in the split every other boundary in this app keeps.
The device copy is what the app reads its season from and it is authoritative, so a database that is not there costs the gardener nothing, says nothing on any screen and is not retried.
A garden that never reached the database is a garden still on the phone, which is what the carry-over slice exists for; nothing carries one over today.
The two identities also differ on purpose: the device keeps `space-<epoch>` and Postgres mints its own uuid, and reconciling them belongs with that same slice.

**The gardener's climate is derived on the device, from the same archive the tools read.**
`packages/climate/pure.ts` and `packages/weather/pure.ts` are the Metro-bundlable halves of `pnpm climate:derive` and `pnpm weather:record`, and `replaySeason` in `packages/task-engine` is the same function `tools/season-seed` calls at build time.
So a first season is the real engine over the gardener's own coordinate, not a fixture reshaped.

**Every Open-Meteo read asks three times, and every figure in that policy is somebody else's.**
The walkthrough of 17 August 2026 watched `archive-api.open-meteo.com` accept connections and answer nothing for about two minutes.
A gardener setting up inside that window lost the flow at the place question, a weather recording taken inside it was lost outright, and a blink of the forecast host handed a gardener who had answered seven onboarding questions no forecast at all.
`readOpenMeteo` in `packages/open-meteo` holds the retry and every reader goes through it, on both hosts: `fetchArchive` for the climate cell, `fetchObserved` for `pnpm weather:record`, and `fetchForecast`, which reads twice per forecast and so felt one blink twice as often.
That package exists because the thing that blinks is the vendor rather than either reader, and because `@trellis/weather` already depends on `@trellis/climate`, so a policy either package owned would either lie about its subject or close a cycle.
It answers the body unparsed, because each reader asks for different variables and holds its own schema for the answer, and because a response that read as JSON and then failed a schema is a disagreement about shape rather than a blink.
The count is `packages/db/src/postgrest.ts`'s own three, the backoff and the retryable statuses are Open-Meteo's own published client, and each constant names where it came from.
What a gardener sees is the control's existing working state held for longer, because `component-states.html` gives this product no spinner and `component-controls.html` has a control mid-act draw its working state.
A host that stays dark still ends on the ruled failure card with every answer kept.
The per-attempt ceiling is unchanged, so it is the ceiling on one attempt of three rather than on the whole read, and the worst case is that ceiling three times over plus 400 ms of backoff.
That worst case is longest where the patience is shortest, so onboarding's two ceilings are measured rather than reasoned about.

**What onboarding may wait on a weather host is measured, and `docs/open-meteo-response-times.md` is the measurement.**
The archive is a computation and the forecast is a lookup: a cold coordinate cost up to 16.95 s across nineteen of them, while every forecast read landed within 40 ms of 1.13 s, so the fast read had been carrying 8.6 times its own measured worst and the slow one 1.8 times its.
Each ceiling in `apps/app/src/onboarding/season-for.ts` is now the slowest that host was measured to answer carried onto a mobile link and rounded up, which is 21 s for the archive and 5 s for the forecast, and `season-for.test.ts` pins both along a chain that forces the stated worst case to be restated with any change.
A ceiling under the honest answer is never a saved wait: the read is cut off, the ruled card appears, and the gardener's one move is to press again, which the measurement shows costs that ceiling and then a whole cold read after it.
The command line keeps its own single number for both hosts, because a script has nobody watching it.

## Things that are load bearing

**Never read the clock inside the engine.**
`taskWindowState(task, at)` and every generator rule take the time as an argument.
The wall clock is read at the edge and nowhere else: `tools/simulate/src/cli.ts` on the command line, and `apps/app/src/clock.ts` in the phone app.
A command line run reads it once, because the run ends.
A phone does not end, so it holds one clock for the whole app, in `createClock`, and reads again on the two events that can make the held instant wrong: the app returning to the foreground, and the phone's own calendar turning over.
`use-clock.ts` wires that to the real `AppState` and the real timer, and `useDay`, `useGarden` and `useDiary` all take their instant from it, which is what stops two tabs disagreeing about what day it is.
A screen that reads the clock for itself is the defect that hook exists to prevent.

**The wall clock is read as the gardener's own time of day, and the translation happens in exactly one function.**
`instantWithinDay` in `apps/app/src/day/calendar.ts` is that function, and it translates a share of a day rather than a time of day.
The season's days are UTC-bounded because that is what makes a season replayable; the gardener's day is the day where they are standing.
So the point a screen is drawn at is the share of the gardener's own day that has gone, placed that far into the season's day, which reads the same at the same local time in every timezone and stays inside the day on a spring-forward one.
Adding a wall-clock time of day to a UTC midnight instead is the defect fixed on 21 August 2026: it only lands in the right place while every window closes on a whole UTC day and every day is twenty-four hours long.
**A test fixture therefore builds a clock from local parts, never from an ISO `Z` instant**: `localMorningOf` in `apps/app/src/day/season.test-helper.ts`.
A clock written `2026-08-22T09:30:00.000Z` is half past nine in Greenwich and half past six in the evening in Seoul, so a suite built that way answers a different question on every machine.
Sweep `TZ=UTC`, `TZ=Asia/Seoul` and `TZ=America/Chicago` when touching anything that reads a date.

The SQL side agrees: `trellis_task_window_state(status, start, end, at)` holds the rule and `task_view` passes `now()` into it.

**A window ends at an instant, and the day the gardener is told is the day before it.**
`lastUsableDate` in `@trellis/domain` is the one place that conversion happens, and it is read in UTC because the engine places every window on a UTC day boundary.
A window closing at midnight on Sunday leaves the whole of Saturday and none of Sunday, so the end instant itself is never named to anybody.
Eight readers take it: the task card's kicker, the window bar's right-hand end, the completion picker's closed row, the season sheet's due date, the garden row's `By Sat`, the day the shade is standing until, which `apps/app/src/season/shaded.ts` and the season simulator's own fold both read, the engine's own `closed_on` slot on a confirmation, and the `window_closes_on` the reviewer is told about a past job in `apps/engine/src/read/recent.ts`.
The garden row read the end instant straight until 2026-08-18 and so was a day late on every job with a window.
`apps/app/src/ui/last-day.test.tsx` drives all four drawn surfaces and `apps/app/src/day/last-day.test.ts` asks the same question from nine hours either side of UTC, because reading the last instant in the device's zone would put every gardener east of UTC a day out.
The same rule sets where "closing this week" turns: `daysLeft` in `apps/app/src/day/window.ts` counts to that day, and `day/day.ts` ranks a job and justifies a quiet day off the same count.

**A day named as a deadline lasts the whole of that day, and `lastDayHasPassed` is where that is said once.**
`endOfLastDay` beside it in `@trellis/domain` is the instant such a day runs out, which is the midnight after it, and the pair is the inverse of `lastUsableDate` above: one turns a window's exclusive end into the day a gardener reads, and the other turns a day the product named back into the instant it stops being true.
A sowing window's `closes` is the midnight that **starts** its own last day, so comparing an instant against it directly called the whole of that day gone.
That read correctly only for a caller holding a midnight of its own, which is why it survived: `replaySeason` steps at UTC midnight and agreed with itself, and every test in the engine built its context at midnight too, while the crop shortlist reads the phone's own clock and the scheduled pass runs at five in the gardener's morning.
MVP walkthrough 11 measured what it cost: on 30 August 2027 a garden created that day was handed the radish sowing and picked it fifteen days before the frost, and the shortlist told the same gardener there was nothing left to sow this year.
Eight comparisons took it and every one now asks the same question: `nextSowWindow`, `sowingOutlookFor`, the hold gates behind sowing under cover and the succession chain, the acquisition's in-hand day and the chance it is dated against, the run `insisted.ts` opens after a window has shut, and the shortlist's own countback in `apps/app/src/onboarding/shortlist.ts`.
`windowWithinBand` already clamped a card to the end of the closing day and now reads `endOfLastDay` for it, so the gate that decides a band is over and the clamp that keeps the last day of it cannot come apart.
**Both sides of the comparison are days, and the pass gets its own from `passDay`.**
That was a stated residual until 29 August 2026: every one of these comparisons read `context.at`, which is a real instant, so west of UTC the last hours of the gardener's own closing day fell past the UTC midnight that ends it and the day was called gone while the gardener was still standing in it.
All eight read `passDay(context)` now, which is the garden's own calendar day at its own midnight; see "Every window rule reads the same frame" below, which is the one decision they were all moved by.
The app's own reader is the same shape, which is `dayStartOf(deviceDateOf(clock))` rather than the clock: `apps/app/src/garden/use-add-planting.ts` passed the raw device instant into `startingRoutesFor` and so called a route shut from the evening of its own last day onward.
`apps/app/src/onboarding/last-day-to-sow.test.ts` holds both readings on both sides of the boundary day, `packages/task-engine/src/last-day-of-a-sowing-window.test.ts` asks the two engine readings at every hour of it, and `packages/task-engine/src/window-day-on-the-garden-calendar.test.ts` asks a sowing on its closing day at six offsets from UTC-8 to UTC+14.

**The day the screen is about is today, and there is no fallback to anything else.**
The captain settled it on 24 August 2026 and `scenario-coming-back.html` states it: today is the day the gardener is standing in, and the date, the weather, the window bars, the kickers, the sheet and the answers all speak for it.
The screen fell back to the last day the plan reached until 25 August 2026, so a gardener opening the app on 20 April 2028 read 14 October 2027 at the top, drawn as though it were this morning with nothing marked late; four different future dates all drew the same stale October.
`DayScreen` carried two instants for that, `at` for the shown day and `answeringAt` for the gardener's own, and the second is gone with the fallback: there is one instant now, and `useAnswering` reads it.
`dayScreen` in `day/state.ts` and `gardenScreen` in `garden/screen.ts` are the two places the fallback lived, and both open on `input.today` now.
**Showing today closes a second defect for nothing.**
A job is drawn on the day while its window still touches that day, so a job whose window shut in October is not on an April screen at all; drawing the stale day is what kept it standing open, and what made answering it file a diary entry for an act that did not happen.
The residual that fix left behind goes with it, which was that the completion picker offered no day the work could have happened on: the picker is unchanged and is simply no longer reachable for a job the day no longer carries.
`apps/app/src/screens/came-back-next-season-walkthrough.test.tsx` walks the return morning and `day/state.test.ts` holds the four future dates.

**The day says how long the gardener has been away, and it is the only surface that can.**
`scenario-coming-back.html` is the card, and the sentence has been published since the setting-up scenario was drawn without ever reaching a phone: it was drawn on the returning sign-in screen, which has read no garden, so it can name no bed and count no day.
The first surface after the session opens is the day, and `apps/app/src/day/away.ts` is the pure module that decides it from the garden, the last day the app was opened and today.
Three shapes, because "Nothing has gone wrong" is true or it is not: nothing ended, something ended, and the season turned.
Seven days before it is said at all and a whole season before the count of days gives way to naming a month, both the captain's figures of 24 August 2026; the season's length is the climate cell's own `growing_season_days`, which is the figure the season sheet already counts the growing left against.
It is a sixth `Notice`, so it is drawn by the band the quiet strip already draws, in the resting hue with the leaf mark that `scenario-coming-back.html` gives all three shapes including the one naming a dead plant.
It outranks the plan-moved line and both freshness bands, because a gardener who has been away a fortnight always has a stale forecast and ranking it under one would mean it was never drawn on the one morning it exists for; a refused answer and a failed save still outrank it, because both are about something the gardener has just done.
The plant it names is read off the garden rather than derived again: `endOfTheGrowingSeason` for the plant's own year, which is the same reading `endingsOf` in `diary/book.ts` takes, so the band and the book cannot disagree about the day the basil went.
**It is said once, on the first morning back**, which is the same one-value-moving-one-way shape the plan-moved line keeps: `AwayRecord.reported` names the morning it is for and the sentence is drawn only while that morning is today, so a gardener who opens the app twice before lunch reads it once and nothing has to be cleared.
`trellis.away.v1` is the device key and it is the gardener's, because the next person to sign in on this handset has never been away from this garden.

**A weekday names a date only where the gap is under a week, and the freshness bands were the surface that forgot.**
`nearDayName` in `apps/app/src/day/calendar.ts` writes the weekday inside the week either side of today and `dayAndShortMonth` past it.
Seven days ago is the same weekday as today, so that is exactly where a weekday stops naming one day: the stale-forecast band read `last Monday` about a recording ten months old, beside design-system specimens written as `yesterday morning`.
Three surfaces take it, all of them unbounded in a way their wording did not admit: both freshness bands, the next dated thing on a quiet day, and the day a diary entry was filed on.
`deadlineKicker` is deliberately not one of them, because it already stops naming a weekday at a fortnight and that ladder is the design system's own.

**The forecast is fetched again on the two events that clock reads on, and the plan is rebuilt with it.**
The captain settled it on 14 August 2026: the forecast used to be fetched once, at the end of onboarding, so after seven days the weather line emptied and the plan ran on for two more months against weather nobody had checked.
`season/use-forecast-refresh.ts` follows the same clock, so the day turning over and the app returning to the foreground are the only two triggers and there is no third to add.
`season/refresh.ts` holds the one rule on top of that, which is that a forecast under an hour old is left alone, because the fastest of the four models the app reads publishes hourly and the free service carries a non-commercial allowance.
`reforecastSeason` in `season/replan.ts` is the rebuild: the same replay adding a space runs, leaving the account of the last rebuild alone, because `planMovedLine` says "to fit your new space in" and a forecast arriving is not that.
A fetch that fails changes nothing at all and says nothing: the season keeps the forecast and the plan it had, and the day's own quiet strip is what states the weather is out of date.

**A blank weather line is never drawn on its own, and the strip is what stops it.**
`component-states.html` puts the answer under "Where there is none": the Tasks screen has no skeleton, and a stale forecast is said out loud on the status line instead.
So the day measures how far the recording reaches with `lastForecastDateBy`, which is the last row **at or before** the day being shown rather than the last row there is: reading the last row said the app knew about today for a recording that stops short of it, and the band stayed silent while the header drew a gap.
A season the app has no weather for at all is the third weather sentence on the strip, published by `scenario-add-space.html` on 30 August 2026 and drawn by `notice.ts` as the `neverKnown` band.
It names no day, because there is none to name, which is the whole reason neither band under it could be said: both of those name the day the app last knew something.
It takes the hue staleness takes and the mark being offline takes, so no two bands share both, and it is ranked above both of them.
That case is a garden the product has never had weather for and not a garden whose weather has run out: a season carrying rows that all sit behind today still has a day to name, so `lastForecastDateBy` answers with the last of them and the stale band is drawn.
It is the same band a refused rebuild leaves standing, which is why the rebuild says nothing of its own; see "A plan starts at the first day of the weather it was handed".

**The engine's serverless entry is bundled, and it is the only bundle Node ever runs.**
Every workspace package exports `./src/index.ts`, which is what lets Metro and `tsx` read the source and is why there is no build step; Vercel's Node builder does not compile TypeScript reached through `node_modules`, so the deployed function could not load its own imports.
`apps/engine/build.ts` is one esbuild invocation over `apps/engine/src/handler.ts` into `apps/engine/dist/inngest.js`, and `apps/engine/api/inngest.js` is two committed lines re-exporting it.
That last part is load bearing: Vercel matches `api/` against the tree it cloned, before any build command runs, so a generated entry there is a function the deployment never finds.
Nothing else grows a build step for it.
`apps/engine/README.md` holds the whole of it, including why `includeFiles` is empty, why `public/` exists and why `.vercelignore` does.

**An answer the whole app follows is one module-scope store, never a mount effect.**
The clock and the reachability watch are the same shape and share both halves of it: `apps/app/src/signals.ts` holds the listener bookkeeping that starts a source on the first subscriber and stops it on the last, and `device-signals.ts` holds the two platform calls they both refresh from, which are `AppState` and one timer.
`clock.ts` and `reachability.ts` are the pure rules over that, `use-clock.ts` and `use-reachability.ts` are the edges, and every screen reads through `useSyncExternalStore`.
A `useEffect` with an empty dependency list is the defect this shape exists to prevent: the offline line was decided once per process until 2026-08-13, so a gardener who opened the app in a dead spot carried "No signal here" on every tab for the rest of the session.
The retry is deliberately one-sided and `reachability.ts` says why.

**Never hand-edit a generated file.**
`packages/domain/src/generated/`, `apps/curator/src/generated/`, `tools/codegen/src/generated/` and `supabase/migrations/0001_enums.sql` all come from `data/enums/*.yaml`.
Change the YAML and run `pnpm enums:generate`.
`packages/design-tokens/src/generated/` comes from the design system instead; see "The design system".
`apps/app/src/generated/seeded-season.ts` comes from the curated data run through the engine; see "The season the app opens on".
`apps/app/assets/brand/` and its README come from `packages/app-mark`; run `pnpm brand:generate`, and never retouch a raster.
`tools/simulator-figures/src/generated/simulator-figures.ts` comes from the season simulator run over the arms this repository quotes; run `pnpm figures:generate`, and see "The figures the simulator is quoted for".
`tools/artefacts` is what all five generators write and check through, and `runArtefactCommand` is the command every one of them is: the same two words, the same formatting, and one implementation of the drift report.

**Reading the curated world is `@trellis/garden-loader`, and every tool reads through it.**
`tools/simulate`, `tools/simulate-season` and `tools/season-seed` all open the same three things before they can do anything, and each had grown its own copy with its own wording for the same failures.
The terrain guard lives inside `loadGuardedCell` for that reason: it has to run at every edge that plans against a cell, so doing it inside the read is what stops the next edge forgetting.
It reads files, so it is tool-side and reaches the loader half of `@trellis/crop-schema` rather than the `/pure` half the phone gets.

**A new task family needs a completion verb, or the build stops.**
`COMPLETION_VERB_BY_FAMILY` in `packages/task-engine/src/verbs.ts` is a `Record<TaskFamily, string>`, so adding a value to `data/enums/task_family.yaml` without a verb fails to typecheck.
It is in the engine rather than in the app because two surfaces say it and they have to say it identically: the app asks "Which day did you pot it on?" when a job is filed late, and the engine asks "Did you pot it on?" when a window closed with nothing said at all.
There is deliberately no flat fallback sentence.
Take the words from the family's own templates in `packages/task-engine/src/templates.ts`, and write the verb bare, because "did you" already carries the tense.

**The two unit settings live on the account, and the device holds a copy.**
`profiles.length_unit_system` and `profiles.temperature_unit` are the answer, `set_unit_preferences` in `0035_the_units_a_gardener_chose.sql` is the write path, and `apps/app/src/use-unit-preferences.ts` is the store around it.
They have to be there rather than on the phone: `apps/engine/src/read/reach.ts` and `apps/engine/src/read/space.ts` both read them, so every notification and every sentence `write/promote.ts` stores on a task is rendered from those two columns, and a push notification is the one surface that cannot be re-rendered on the device.
Until 22 August 2026 the rows wrote to the device alone and the columns had never been written by anything, so a gardener whose app read Fahrenheit was sent "Frost tonight, low of -1°C"; the sign-out that cleared the device key took the choice with it.
It is the exception to "store the figures and render on the device", and it is the only setting on the You tab that needs one: the theme is a handset fact by decision, and the daily message and its hour were already on the account.

**Null in either unit column means nobody has answered, and it is not the same as metric.**
The columns were `NOT NULL DEFAULT 'metric'`/`'celsius'`, which made a default indistinguishable from a choice, and that ambiguity is what stopped the seed being written exactly once.
`unitPreferencesOf(length, temperature)` in `packages/domain/src/units.ts` is the one place a null half is filled in, with the unit the figure is stored in, so an account nobody has answered for reads exactly as the product read before either column had a writer.
The seed is the phone's own `defaultUnitPreferences(country)` value, written up the first time the store reads an account that has said nothing, which is what `0009_unit_preferences.sql` asked for in writing.
No country rule is restated in SQL, because that rule has one home.

**Every project the app can reach holds the write path, and the launch probe that used to ask is retired.**
`0035` is what creates `set_unit_preferences`, and `pnpm db:drift` on 29 August 2026 reported both hosted projects level at all 45 migrations, so both held it; there is one database now and it holds it.
It could not be applied to development at all while `0033` failed there, which is `0001` being rewritten in place after the project had recorded it as applied; `00325_types_added_to_0001_after_it_was_applied.sql` is the catch-up that closed that, and `trellis-development-schema-behind-invisibly` is settled along with the reading that `0035` cannot be applied.
Production was 25 behind until the catch-up of the same day, which is what the whole of the branch below was built around.
So there is no condition here any more: the account is authoritative, the device holds a copy of its answer, and there is no second arrangement in which the copy is the answer instead.

**What it cost was a round trip and a log line on every launch, which is why it went.**
`accountCarriesUnits` in `apps/app/src/unit-preferences-account.ts` called the write path with a null half on every mount, which the function refuses before it reaches its UPDATE, so each launch cost a request ahead of the read and wrote one `P0001` into that project's logs.
With every project the app could reach holding `0035`, measured on 29 August 2026, the question has one answer, so the call, the third account answer it fed, and the path that settled a press onto the device because there was nobody to owe it to are all gone; `apps/app/src/unit-preferences-account.test.ts` holds the retirement by asserting what that module exports, because a launch round trip comes back the moment somebody exports a way to make one again.
**What defends a project that has not taken `0035` is `pnpm db:drift`, and that is a decision rather than an omission.**
Such a project is missing about thirty-five of this schema's functions, measured on production while it was behind, and only this one ever had a path around it: the other settings' own writes are functions of the same shape, and a project without one simply refuses that row.
So the probe never made the app safe on an un-migrated project; it made one write of thirty-five degrade quietly while the rest failed, which is an inconsistency rather than a defence, and it hid the fault from everybody instead of naming it.
What is left where the write path is missing is honest and visible: the write comes back `PGRST202`, which is the account answering, so the failure card is drawn once and the press stays owed.
**The read is the residual and it is stated rather than closed**: a project without `0035` still carries `0002`'s `metric` and `0009`'s `celsius` as NOT NULL defaults, and `accountUnitPreferencesFrom` reads them as a gardener's own answer, so an imperial gardener on such a project would be drawn metric.
That is a reason to run `pnpm db:drift` before a project is put in front of a build, which is exactly what the command is for, rather than a reason to ask every gardener's phone on every launch.
`trellis-units-probe-outlives-its-purpose` is closed by that reasoning and by the measurement above.

**Only the function's own answer may say the account judged a press, and that rule stays.**
`askingWasAnswered` is a positive test naming the two shapes that are the function answering, which are a call carrying no error and a 4xx refusal carrying a code, and everything else replied in front of the function.
It is the write path's own question and it is not the only one that module answers: `readWasAnswered` beside it asks the same wire whether the **database** answered, which is what a plain table read with no function in front of it needs, and `garden/read-failure.ts`'s own section above is where that split is set out.
Neither may be used for the other's callers, because the two disagree about exactly the statuses that matter: 401 and 403 are a door in front of a function and are the database itself for a table read.
It is positive rather than a list of replies to refuse because the refusals cannot be enumerated.
A dropped request comes back as a reply of its own at status 0 carrying an empty code, because the client is built without `throwOnError`, and reading the code alone would report the account refusing a press it never heard.
A garden is a place with no signal in it, so that is the ordinary case rather than a corner, and what it costs is a failure card about an account that said nothing at all.
A refused session is the half of that a code comparison gets wrong rather than misses: an expired token answers `PGRST301` at 401 and a forbidden one `42501` at 403, both of them real codes on replies that stopped at the door.
**A 5xx is not the function answering either, and it is the reason the test had to be inverted rather than lengthened**: `PGRST003` is a pooled connection timing out and `PGRST002` is the schema cache not loaded, both at 503 and both carrying a real code, so PostgREST's own connection layer says "I cannot see the schema" in the same shape the function would say "the schema does not hold this".
`unitWriteOutcomeFrom` is the one reader of it now, so a reply that stopped in front of the function leaves the press owed and says nothing; `apps/app/src/unit-preferences-account.test.ts` holds the edge over the shapes the client really answers with.

**A press made with no signal is kept and sent when signal comes back, and that is the one thing on this road that is not put back.**
The captain settled it on 23 August 2026, and what it answers is two rules that could not both be kept before it: a press is never dropped in silence, so the app refused rather than pretending, and the account is authoritative, so keeping a provisional value on the device was the split brain these settings exist to remove.
Offline was the one place both could not hold, and a garden is a place with no signal in it, so it is the ordinary case rather than a corner: the press could not reach the account, and the app rolled it back for an account that had never heard it.
`apps/app/src/use-unit-preferences.ts` keeps it instead, under `UNIT_PRESS_KEY`, which is a gardener key of its own beside the copy of the account's answer.
**The queue is one press and never a second source of truth**: `preferences` is `owed ?? shown`, so what the rows read is the press where there is one and what the account holds where there is not, the press is cleared the moment the account says it has it, and a press the account turns out to already hold is cleared without being sent.
It is offered again on the two triggers the app's own clock and reachability watch already publish, which are signal coming back and the app returning to the gardener's hand, and on nothing else; one answer is one attempt, or a press the account keeps refusing would be a request every render for the rest of the session.
**Only the account's own refusal is said out loud, and it is said once**: `writeUnitPreferences` answers `stored`, `refused` or `unreachable` through `unitWriteOutcomeFrom`, which is `askingWasAnswered`'s own rule rather than a second one, and a write that stopped in front of the function says nothing about the units, so it leaves the press owed and the screen exactly as the gardener left it.
A refusal draws the card and it stands while that press is still owed rather than being redrawn on every retry.
So the card's sentence can no longer say the press went back: `couldNotSaveUnitsSentence` says where the answer has got to and asks for no second press, and `docs/design-requests/2026-08-29-a-unit-press-waiting-for-signal.md` stages both that sentence and the two-failures split for the design system.
**Every press is queued and every press is owed to the account**, which it was not until 29 August 2026: a press on a project that positively answered "no write path" used to be settled straight onto the device instead, and that was the one place a press left the queue without the account hearing it.
It went with the launch probe that answered for it, because the one database holds `0035` and nothing asks that question any more; a press against a project that did not would now be refused out loud and stay owed, which is the paragraph above.
The queue state is boxed rather than held bare, because a press read at launch and cleared by the account's answer in the same batch begins and ends at null, and React bails out of a render that ends where it started, which would leave the press on the phone for ever.
A seed is not a press, so a refused seed says nothing and is queued against nothing: the gardener pressed no row, and the next launch asks again.
And a write that lands is recorded even when a later press has superseded it, so one row changed and changed straight back inside one round trip is corrected rather than leaving the account holding the discarded value for the next launch to draw.
**The device copy has one owner and follows that recording rather than the screen**, which is one effect keyed on what the account is known to hold: refreshing it inside the write's own handler skipped it on every landing a later press had disarmed, so two rows pressed inside one round trip left the account settled and this handset still holding the value it opened with.
The card carries no code, per `component-states.html`, so every failure path writes the reason to `apps/app/src/log.ts` on its way out: without it a gardener reads "I could not save that" and nobody, maintainer included, can tell a refused connection from a refused session from the schema.
Every one of those reasons is written by the boundary below, so `you/use-reach.ts` and `you/use-time-investment.ts` have it too and none of the three writes its own line.
**This queue and `apps/app/src/record/outbox.ts` are the same shape and share nothing today**, deliberately: that one keeps a log of answers about jobs and drains it one at a time, and this one keeps the single latest value of one setting, so there is no line to hold and the last press is the whole of what is owed.
Whether they should become one mechanism is a real question and is left open rather than answered in passing.

**Every account-setting write goes through `apps/app/src/account-writes.ts`, and one is in the air at a time.**
Three settings live on the account and there are exactly three write paths: `set_unit_preferences` behind `apps/app/src/use-unit-preferences.ts`, `set_notification_preferences` behind `apps/app/src/you/use-reach.ts`, and `set_time_investment` behind `apps/app/src/you/use-time-investment.ts`.
Each store used to send the moment its own value moved, so two presses inside one round trip put two requests in the air at once: the account settled on whichever the server applied last rather than on the answer the gardener chose last, and a later write could fail while an earlier one landed, which put the rows back past an answer the account really took and then walked the device copy onto it.
The boundary refuses an offer while a write is out rather than putting it in a line behind that write, and each store's own write effect offers again the moment the one in the air records what the account holds.
So a chain of presses costs one write per round trip, the account is given each answer in the order the gardener gave it, and the last answer they chose is the one it ends on.
**Dropping a refused offer is safe only because one setting's write carries the whole of that setting's answer**: all three functions take every column their setting owns, so a later value is the earlier one with the change after it already folded in and nothing is lost by sending only the latest.
A setting whose write carried a fragment could not use this boundary, and there is none.
**Two settings do not hold each other up**, because each store makes a writer of its own: they are three rows answering three questions against three functions, so ordering one against another would describe nothing a gardener could observe.
A writer belongs to one mounted store rather than to the module, because `account.tsx` mounts each of the three exactly once and two copies of one value would disagree whatever their writes did.
**What the account is known to hold is state in all three stores rather than a ref**, which is the one thing the two `you/` stores gave up for the ordering: a landing has to reach the write effect for the answer waiting behind it to go.
**The roll-back after a refusal is exact rather than approximate**, because only one write can have been in the air, so what the account holds is what the last landed write carried or what the read found.
The two unit rows are the one setting that no longer rolls back at all: the press is kept and stays owed, so `couldNotSaveUnitsSentence` in `apps/app/src/you/copy.ts` is the one of the three sentences that does not say _and nothing has changed_, and the paragraph above says why.
There was a launch probe outside all of it until 29 August 2026, which asked the schema a question and wrote nothing, so the boundary never saw it; it is retired, and "Every project the app can reach holds the write path" above says on what measurement.
The city a new bed is planned against is outside it too, because `you/change-city.ts` writes a device key rather than an account column; it joins the list on the day it gets one.
`apps/app/src/account-writes.test.ts` holds the boundary's own rules, and the half no pure module can hold, which is what two presses inside one tick do, is in `use-unit-preferences.test.tsx`, `you/use-reach.test.tsx` and `you/use-time-investment.test.tsx`.

**A gardener's time investment is the one input that changes how much work they get.**
`packages/domain/src/time-investment.ts` is the whole of it: an answer is an amount, a unit and a period, `minutesAWeekOf` normalises it to the one figure the planner reasons with, and `weeklyReleaseCap` reads `WEEKLY_RELEASE_CAP_CURVE` at that figure.
`rejectForVolume` in `packages/task-engine/src/validate.ts` is still the only gate that reads it, off `GenerationContext.minutesAWeek`.
It is counted per profile over a trailing week, because it is the gardener's time and a bed does not have any.
**Minutes a week is the canonical figure because the gate is a week**, and it is named rather than implied: nothing stores a period-shaped answer for the planner to interpret, so an hour a day, seven hours a week and thirty hours a month are one figure to it and three answers to the gardener.
Retuning the promise is retuning that one curve and nothing else.
**It was `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET` in `packages/domain/src/constants.ts` until 11 September 2026**, and the move is a migration rather than a retune, which is a property of the curve rather than a claim about it.
Its anchors are 10 minutes to 2 jobs, 30 to 5, 60 to 7, 120 to 9 and 150 to 10, with a floor of one job and never none.
The middle three are the captain's own decision of 5 September 2026 said in minutes; the last is derived rather than chosen, because the gradient of the last real segment is one job per thirty minutes, which carried on from two hours reaches ten at 150 and is flat from there.
That reproduces all five bands exactly, and `packages/task-engine/src/every-weekly-band-binds.test.ts` is what measures it.
**A band is still a way in and never a second vocabulary.**
Setting up's sheet offers five of them and both simulators take one on the command line, and `timeInvestmentForBand` and `minutesAWeekForBand` are the two doors from a band to the figure.
`bandOfInvestment` is the one door back and it answers null for a week no band names, which is what lets setting up hold the figure in `OnboardingAnswers.timeInvestment` and still draw a sheet of five.
So nothing downstream reads a band name to decide anything, and a band that needs a new place on the scale needs a figure rather than a number of jobs.

**The volume cap may not withhold a job whose absence costs the plant, and one table says which those are.**
`WITHHOLDING_COST_BY_FAMILY` in `packages/domain/src/constants.ts` is keyed on `TaskFamily`, so a value added to `data/enums/task_family.yaml` fails to typecheck until somebody has said what withholding it costs.
`the_plant` is a sowing and a hardening-off day; everything else answers `a_day` and stays capped.
`unwithholdableIn` in `packages/task-engine/src/validate.ts` reads it, and an acquisition inherits the answer of the job it funds through `fundsJob`, which is the same mechanism the release ordering already uses rather than a second one.
Exempt work is still counted once released, so it spends the day's room on the jobs after it; the promise the band makes is now about the work a gardener can choose to skip.
The captain settled it on 20 August 2026, after nine crops in one bed took eighty-six days over a fortnight of hardening off and left three plants under glass never sown.

**Ordering and withholding are two different questions and two different tables.**
`BASE_URGENCY_BY_FAMILY` decides which job a gardener is handed first; `WITHHOLDING_COST_BY_FAMILY` decides which jobs may be dropped at all.
A hardening-off day is low urgency and unwithholdable at the same time, and both are true for the same reason: it is a small job that has to happen today.

**`frost.protect` and `heat.protect` cost the plant and are capped anyway, and that is now a judgement rather than a blocker.**
It was written on 20 August 2026 about a grouping defect: nine plants under one sheet of polythene produced nine frost cards for one job, and exempting that took frost cards from 58 to 281 over a season while a nine-plant polytunnel that had picked from six plants picked from none.
`JOB_SUBJECT_BY_FAMILY` fixed the grouping on 21 August 2026, so one frosty night under one cover really is one card.
The flip was then re-measured on the new grouping and declined, on 21 August 2026: at thirty minutes a week `minneapolis-greenhouse` went frost 19 to 41 and watering 8 to 0, and `minneapolis-direct-sown` went frost 15 to 44 and picking 130 to 113, while uncapped nothing moved anywhere.
**The two halves of that pair are eight days apart now and are no longer one reading.**
The capped half was re-taken on 29 August 2026 and the greenhouse reads 18 frost cards rather than 19; the exempt half cannot be taken without flipping the table again, so it is still 21 August's, and the captain declined the re-stake on 29 August 2026 because the argument turns on a direction rather than on a figure.
They carry `the_plant_but_the_week_costs_more`, and its own note in `packages/domain/src/constants.ts` holds every figure, both dates and the whole of that reasoning.

**No feature is locked behind a plan while the MVP is being tested.**
The captain's direction of 18 August 2026: everything is on the trunk, every feature has to be reachable to be tested, and paid plans arrive after the MVP settles.
`MVP_ALLOWANCES` in `packages/domain/src/entitlements.ts` is what a garden is measured against, and nothing in it meters anything: the three counts, both feature meters and both figures of the photo diagnosis grant are null, and it borrows no figure from the free tier.
`PLANS_ARE_IN_FORCE` in `apps/app/src/entitlement/plan.ts` is the one word that puts the captain's own table back.
**The absence of a limit is written as an absence and never as a large number.** `Ceiling` already publishes null as "this plan does not meter this" and every reader already treats it as offer everything, so nothing had to learn a new state; a big number would leave a gardener counted against a total and one step from a paywall with no store behind it.
So no ceiling is stated, the counting panel's own increment is never shut, and `PlanHeldScreen` is unreachable but still built, still wired and still walked.
Nothing about the entitlement was deleted for this: read the two blocks below as the shape that comes back, not as behaviour a gardener meets today.
**Null means the opposite thing on a count and on a meter, so never carry one convention onto the other.**
A null `Ceiling` is no ceiling and every reader offers everything; a null `MeteredAllowance` is "this plan pays for none", which `payerForDiagnosis` answers by falling through to the photo diagnosis grant.
So a meter has no way to say unlimited, and the day a photo diagnosis or an AI review cycle is metered while the MVP runs, that gap is what has to be closed rather than a number written into `MVP_ALLOWANCES`.

**Every figure a check reads comes off the table it was handed, and a module constant read straight is the bug that keeps recurring.**
`LIFETIME_FREE_DIAGNOSES` and `FREE_HEALTHY_VERDICTS` were read in by `payerForDiagnosis` and `grantSurvives` until 20 August 2026, so `allowancesInForce` could not switch either off.
They are `PlanAllowances.diagnosisGrant` now, two `Ceiling` fields rather than a meter, because the grant counts what has been spent against a gift and that is what `Ceiling` already publishes null for.
Both constants stay and still carry the captain's reasoning; the plan rows read them, and the paid row repeats the free tier's figures because the grant belongs to the account and survives a trial.

**What a plan holds is configuration, and it is never schema.**
`packages/domain/src/entitlements.ts` is the whole of it: three spaces, three containers and ten plantings on the free tier, four AI review cycles per rolling 30 days, eight photo diagnoses a calendar month on the paid one, a 14-day trial, one lifetime free diagnosis and one free healthy verdict, settled by the captain on 10 August 2026 and the space figure raised on 17 August.
Every check takes the allowance table as an argument rather than looking it up, so moving a figure is moving that table and nothing else; `entitlements.test.ts` proves it by putting a different table through the same functions, and `packages/db/src/entitlements-are-not-schema.test.ts` proves the migrations have no name for a plan, a tier, a ceiling or a trial.
Adding one would be the moment to decide whether an entitlement has become a fact about a person.

**Taking the space ceiling out exposed the wall it was chosen to sit under.**
`FREE_GARDEN_SPACES` is three because that was the last count at which the app drew a way in to adding one: `garden/add-entry.ts` drew the "Add a space" card on the ladder's first two rungs alone, and from four spaces the tab opened on the index, which had no add control at all until 22 August 2026.
**That premise is gone and the figure is kept**, because the index gained a way in of its own that day and the captain's playtest of 11 September 2026 made the overview the shape every garden of two or more opens on, with the card that adds a space among the cards that open one.
So there is no count the way in ends at any more and the figure rests on the cost model alone; `packages/domain/src/entitlements.ts` carries the whole reading.
The overview is the one shape that carries the way in and every garden reaches it, so `garden/add-entry.ts` went the same day; `garden/screen.test.ts` asserts at 0, 1, 2, 3, 4, 5, 11, 12, 13 and 40 spaces that the tab always reaches that shape, and `screens/add-space-walkthrough.test.tsx` presses the real card on a garden of 1, 2, 4, 12 and 40.
`entitlement/caps.test.ts` holds the way in against every count up to the ceiling and one past it, and that walkthrough presses the card twice on one garden: once with nothing in force, which reaches the flow, and once with the free table mocked behind the route, which reaches the refusal.

**The count question is the counting panel, and it can express any number a gardener owns.**
It was four choice controls until 25 August 2026, one, two, three and `Four or more`, and the open-ended one was stored as the number it opens at, so a gardener with seven pots was planned for as having four.
`component-inputs.html` publishes the panel and calls it "the product's answer to every count a gardener owns", so `apps/app/src/ui/count-answer.tsx` is that one drawing and both surfaces read it: the second screen of setting up's first question and the count row on a container joining a bed.
`countWithin` and `countIsCapped` in `onboarding/questions.ts` are the whole of the arithmetic, and the ceiling they read is the plan's `FlowRoom` and nothing else, so the plus target is shut only where a plan says so and no plan says so today.
**The Next is what records it**, because a panel records without moving the flow on: a gardener who reads _1 container_ and presses on has answered, and recording only what the two targets moved left that gardener with no bed to describe.

**The entitlement and the drawing count different things, and they must not be collapsed.**
`gardenScale` counts plantings as records, because one sowing, one bed of radishes or one row is one planting whether it holds three seedlings or thirty; `plantCount` in `apps/app/src/garden/planting.ts` counts the plants, because drawing asks how crowded the picture is.
Containers are the case where both answers agree, deliberately: `containerCount` sums a record's `quantity` and lives in `@trellis/domain` so the ladder in `garden/scale.ts` and the ceiling read one definition, which is what the captain's reasoning for three rests on.

**A cap is enforced where a flow starts, never after the questions have been answered.**
`apps/app/src/entitlement/` is the app's half: `plan.ts` is the one place a tier is decided and it is free, because no store, no receipt and no column can put a gardener on another one; `caps.ts` turns a garden and an allowance into what may be added next; `copy.ts` is what the gardener is told.
`AddSpaceRoute` in `navigation.tsx` asks all three ceilings before it builds a flow, the count question offers only the answers the plan holds, and a tick past the planting ceiling does nothing.
None of the three fires today, because no plan sets a figure for any of them.
The design system writes no tier voice at all, so every sentence is an extension marked as one and staged in `docs/design-requests/2026-08-13-reaching-a-cap.md`, and `entitlement/copy.test.ts` holds them to the voice rules, including rule 7, which bans a price, a currency mark, a total and a shop.

**A garden space's purpose is a column nothing in the app fills or reads, and it is kept rather than dropped.**
`garden_spaces.purpose` is still there, `set_space_purpose` is still granted, `0022_changing_a_bed_and_its_plants.sql` is untouched and every row a gardener ever answered still holds what they said.
What went is both ends of it.
Setting up stopped asking on the captain's playtest of 5 September 2026 and passes a literal `trying_it`, and the last reader went on their playtest of 11 September 2026: "The 'What this bed is for' option should be removed, it is just an initial question asked to help set up the space in the beginning, but does not need to affect the garden after creation as the user can pick any plant they want to grow potentially".
`SHORTLIST_IS_NOT_NARROWED` in `apps/app/src/garden/add-planting.ts` is that decision on the record, in the shape `PLANS_ARE_IN_FORCE` already takes, and `shortlistForSpace` passes it for every bed.
**What that costs is stated rather than hidden**: a bed answered `flowers` before either cut is no longer narrowed towards flowers when its owner adds a plant, so it is offered the whole list every other bed is offered.
That is the captain's own reading of it, and the alternative was worse, because a bed described before 5 September went on being narrowed while the bed beside it was offered everything and no screen anywhere said why.
`shortlistFor` keeps its own purpose parameter, because the narrowing is the design system's published rule and nothing about that rule changed; what changed is that no caller in the app has an answer to give it.
`garden/a-stored-answer-no-longer-narrows-the-list.test.ts` is the measurement, over the real curated catalogue through the real `shortlistForSpace`, and it bites against the one mutation that would undo the cut.
`garden-space-settings.html` and `scenario-onboarding.html` both still draw the question, and `garden-plot.html` still publishes the older reason for it, that the answer "changes what is offered next and nothing else".
`docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md` stages the removal and asks the system whether the cards come off it or whether they keep it and the app is the one that has stopped asking.
The design system is still explicit that "Purpose changes what, time changes how many", and nothing in `packages/task-engine` ever read the column or should: every generator rule is gated on a crop record's own curated fields and the space's physical facts, none of which a stated purpose can honestly change.

**What a gardener calls a bed and what they call the thing in it are the two answers the naming card draws, and archiving is not one of them.**
`component-naming.html` states the whole surface, meaning the rows in the space's own block, the pushed screen, the 28-character cap it derives by measurement, and the strings, and it disclaims the rest by name: "It does not archive and it does not add. Removing a space or a container is a question about what happens to the plantings, the tasks and the diary entries behind it, and none of that is a naming question."
Nothing in the design system draws archiving, so nothing here builds it, and the You row now promises only what exists.
`apps/app/src/garden/naming.ts` decides the rows and the cap, `screens/naming-screen.tsx` draws them, and `0025_what_a_gardener_calls_a_bed.sql` is the pair of setters in the same idiom as `0022` to `0024`.
`garden_spaces.archived_at` already exists and every write function refuses an archived space, but the read in `restore.ts` skips one outright, so archiving today would take the season and the diary with it.
That is the question the card says is not a naming question.

**A field a gardener names something in stays on the glass, and the lift that keeps it there is one component every column holding a field is drawn in.**
`apps/app/src/ui/keyboard-clear.tsx` is that component, and 12 September 2026 is when it stopped being private to the typing step of the removal confirmation.
The premise it answers is the platform's rather than any one screen's: React Native 0.86.2 turns edge to edge on unconditionally where the app targets SDK 35 or later on Android 16 or later, and an edge-to-edge window is never resized for the keyboard however `adjustResize` is set, so a screen relying on the window resizing itself puts its field or the control pinned under it behind the keyboard.
`naming-screen.tsx` drew nothing to answer the keyboard from the day it was built on 19 August 2026, and recorded the opposite premise in its own docblock from 22 August 2026 until this correction.
It asks for nothing now, because the frame answers it: `PushedScreen` draws its page in `KeyboardClear`, which covers the naming screen and the catalogue search on the screen that adds a plant, and `OnboardingFrame` draws its bands in one, which covers both onboarding screens that take a typed answer and setting up's own catalogue search.
**The onboarding column stands inside the page rather than replacing it**, and that is arithmetic rather than taste: `KeyboardAvoidingView` composes its lift after the style it is given, so it overrides a `paddingBottom` the caller set even when the lift is nought, and a page swapped for one would have the strip it keeps for the phone wiped away every time the keyboard was down.
**The room given up is exactly the part of the column the keyboard stands over and never more**, which `apps/app/src/ui/keyboard-clear.test.tsx` measures on both frames, through React Native's own keyboard events and the real component, including that it returns to nought on hide and that the onboarding page's own strip survives either way.
`apps/app/src/ui/keyboard.test-helper.ts` is how those events are driven, lifted out of `screens/removal-screen.test.tsx` on the same day so the two suites cannot come to disagree about what a keyboard does.
**What no test here can answer is the phone**, because whether an edge-to-edge Android window really reports those events, and therefore whether the control is on the glass in a gardener's hand, only a real handset can confirm.
**`ui/garden/space-index.tsx` makes no such assumption and is deliberately not changed**: its find-a-bed field is the first row inside the Garden tab's own scroll with nothing pinned under it, so what the keyboard covers is the list below it, which scrolls, and lifting that page would shorten the list rather than keep anything on the glass.
No frozen picture moves, because with the keyboard down the lift is nought and both frames lay out exactly as they did.
The design system's matching claim is still the design system's to correct, and `docs/design-requests/2026-08-24-taking-something-out.md` holds it under "Two cards that are now wrong".

**A rename breaks the only way a garden written before the identities existed is recognised, so the older name travels with it.**
`link-space.ts` recognises a bed by its name, its exposure, its placement and its cell, on the premise that nothing in the app can change any of them; a rename moves the one of the four the gardener can move, and `catch-up.ts` would then mint the whole garden a second time.
So `identities.ts` keeps a `names` map beside the minted rows: `NamingRoute` writes what the account still calls the thing the moment before the device's own copy changes, every recognition path reads it through `accountNameFor`, and `publish-edit.ts` drops the record only once the send has landed.
It is recorded once and never moved, because the account's own name does not move for a rename that never arrived.
`catch-up.test.ts` holds both halves, including the duplicate garden that follows when the record is missing.

**A pushed screen that finds no answer draws the ruled card, and never returns `null`.**
`apps/app/src/missing-answer.ts` decides which of five absences it is, which hue it is ruled in, and what the maintainer's line says; `screens/missing-answer-screen.tsx` draws it on the frame every pushed screen already uses.
It is the pushed-screen half of the rule setting up's `MissingAnswer` states, and worse than the empty fragment that rule was written for: the bar goes with it, so there is no heading, no words and no drawn way off the screen at all.
Three routes in `navigation.tsx` did exactly that until 19 August 2026 and a walkthrough met the blank page four times.
The card carries no action, because the way back is already in the bar over it; `GardenOutOfReachScreen` states that rule the other way round.
Stepping the gardener out instead is not the fix and was rejected: a screen that closes itself is as silent as a blank one.

**The fifth absence is the Tasks stack's, and it is the one that is not a failure.**
The task detail view is pushed over the day, and the app's one clock rebuilds that day when the app comes back to the gardener's hand and when the phone's calendar turns over, either of which can leave the screen open on a job the day no longer carries with nothing answered and so nothing to close it.
It drew the same bare canvas until 23 August 2026, which is why the module moved out of `garden/`: two stacks have this shape and a near-copy in `day/` is how two readings of one rule come to disagree.
`timeline-task-detail.html` settles both halves of what is said, and `day/copy.ts` carries them transcribed.
It also settles the hue, and that is the reasoning worth keeping: the four garden absences are the app admitting it cannot show something, so they take the rust of a failure, while a day moving on is time passing rather than anything going wrong and takes the slate of the unconfirmed status.
So the ruled card has one hue axis defaulting to the rust rather than a second card, `hueForMissing` is where the case decides it, and `screens/task-detail-moved-on.test.tsx` moves the day the way a phone moves it rather than by handing the screen a prop.
The frame device storage takes is still the canvas, because nothing is known yet and a card saying the day has moved on would be a claim about a day nobody has read.
**The card makes a claim about the day, so the question behind it is a question about the day, and nothing narrower is available.**
Two readings settle it and the repository already owns both: `jobsOn` in `day/day.ts` is what a day is still asking for, ordered and uncapped and with both readings of the answer log already taken, and `jobKey` beside it is what tells one job from another across days.
`useDay` hands the first down beside the screen and the sheet, for the reason it already builds the sheet there, and the detail view reads it rather than assembling a second reading of one day.
Anything cheaper makes the sentence false while the day behind the screen is still handing the gardener the job: a candidate identifier is keyed on the day the engine generated it, so a watering job or a day of a hardening-off run re-issued tomorrow is the same work under a new identifier; the stage is only the first unanswered job, so a job behind a frost card is on the day and not on the stage; and the stack behind the stage is capped at `dayMaxCards`, so a fifth job is on the day and not even in it.
`docs/design-requests/2026-08-23-the-day-moving-on-from-a-job.md` records it, including what the bar over that card is titled and the two cases the settled sentence is still wrong about, which are a job withheld from today's own plan and a template flipping under one piece of work; all three are the system's to settle, and the second of the two was `jobKey` being imprecise across a template flip on every surface that reads it, which is closed by the work group below.

**Adding a space is the same screens setting up runs, pushed over the Garden tab from the add card.**
`AddSpaceScreen` in `screens/onboarding-screen.tsx` is `useOnboarding` on `another-space`, so where the gardener lives and how much time they have are carried over and never asked twice, and finishing re-plans from today across every space under the one shared weekly budget.
The card that opens it is a control at every count the row is drawn at, because the row is drawn from one space up; see the entry above.
`AddSpaceRoute` in `navigation.tsx` asks the plan before it builds a flow at all, so a ceiling is met on the screen the card opens rather than at question one, and with no plan in force the card opens the first question every time.

**Adding a plant to a space that already exists asks one question, and infers the other two.**
Captain's decision, 17 August 2026, on `scenario-add-planting.html`: only the crop is asked, because where the gardener grows, what is in the space and which way it faces were all answered when the space was described.
`apps/app/src/garden/add-planting.ts` is the pure half: `shortlistForSpace` narrows the catalogue against the space's own facts, `containerForCrop` ranks the containers the crop suits by fewest plants standing and then by largest volume, and `sourceForPick` reads seed or bought plant off how the crop was reached.
A crop taken from the shortlist is a seed, and one taken through `Grow it anyway` behind `Past its sowing window`, `Too late to start this year` or `Sown outdoors only` is a bought plant; `Runs past your season` leaves it a seed, because a season too short is a gardener choosing a short crop rather than one who came home with a tray.
A wrong inference is accepted, since asking would cost a question to settle a field the gardener can already see.
**A crop no container in the space suits is left out by `plantingsFor` rather than planted somewhere it does not fit, and it is named rather than dropped in silence.**
Every card of the catalogue carries `Grow it anyway`, and `containerNameFor` names the container in the very refusal such a crop's row draws, so a tick the bed has nowhere to put is a tick a gardener really can make.
**The answer is said before the press rather than after it**, which is `entitlement/caps.ts`'s own rule that a refusal at the door is honest and a refusal after the questions have been answered is not: `unplacedIn` asks while the gardener is still choosing, `endingControl` in `onboarding/ending.ts` decides the card that names each crop over the control, and the control is shut where the bed can hold none of what was chosen.
The count itself came off that control on 12 September 2026, because what the press will really plant is the list standing above it and a figure there was a second statement of something already on the screen.
So a partial run lands rather than the whole press failing, which is what the captain asked for when they reported it: three of five ticks placed plants the three and names the other two.
The card takes the slate of the resting hue rather than the rust of a failure, because a bed that cannot hold what was ticked is a standing fact about the garden rather than something that went wrong, and `PLANT_NONE_OF_THESE` is the shut control's own label, because `PLANT_NOTHING_YET` asks for one to be added and is untrue of a gardener who has already added several.
Until 11 September 2026 such a tick was dropped where it was made with no record of it anywhere, and where it was the only tick the screen said the gardener should try again when they had signal over a refusal read off the bed in front of them that never touched the network.
The zero-plantings guard in `garden/use-add-planting.ts` is unreachable from the screen now, because the control is shut at that count, and it is kept as defence in depth saying the bed's own sentence rather than the network's; the network catch beside it keeps `COULD_NOT_FINISH`, because that one really is a connection.
**It papers over nothing**, because what is really missing is the bed having a container that suits the crop and that is `trellis-containers-you-can-add` rather than this: what is settled here is that the path tells the truth whatever the state of the garden, and goes on telling it once containers land.
`docs/design-requests/2026-09-11-a-tick-this-bed-cannot-hold.md` stages every sentence, the hue and the label, because the design system publishes none of them.
**The bed a gardener can add a container to landed the same day**, which is the branch the sentence above names, so the answer about a tick this bed cannot hold now stands beside the door that lets them do something about it.
**A container the gardener chose is never refused**, so the flow opened from one leaves nothing out at all and every sentence above speaks for the bed's own flow alone, which is the one that chooses a container per crop and can find none.
They said where the plant goes before they said what it is, the list they chose from was narrowed to that one container, and a row it cannot hold still carries the control that says yes anyway, so refusing here would be the product overruling an answer it asked for, which is the rule `grow-anyway.ts` keeps at the other end of the season.
`placePicks` in `garden/add-planting.ts` is where that is decided, for `unplacedIn`'s reading before the press and for `plantingsFor`'s walk behind it alike, so the card drawn over the control and the plantings that follow it cannot disagree about a tick.
**It is one mechanism rather than two**: `unplacedIn` stays the one reading of why a tick came to nothing, and the container is a fact it reads rather than a second sentence explaining the same refusal.
**The message surface that landed the same day parts the two cards, and only one of them is a message.**
`FailureCard` is `Message`-wrapped since 11 September 2026, so a card drawn through it stands for its own time, goes under a finger, and is gone for good once it has left; `StandingFailure` is that same drawing with no shell around it.
A press that did not work is a message: it is about the moment the gardener has just made, the control under it is the retry, and their next act settles it either way.
A bed that cannot hold what was ticked is not one, because `unplacedIn` derives that sentence from the ticks rather than holding it anywhere, so a card that took itself away would leave a shut control, or a count shorter than the gardener's own ticks, with nothing on the screen saying why and nothing that could ever say it again.
`EndingProblem.standing` is that answer and `FlowFoot` is its one reader, and it is a field of its own rather than a second reading of the hue, because the rule a card is drawn in and whether it is let go of are two questions: they agree on both of the answers `onboarding/ending.ts` has today, and a third could part them, at which point reading one off the other would be wrong with nothing failing.
**A failed phase that outlived its own words is the other half of it**, because `problemFor` answers the failed arm before it reads the bed at all, so a message that left with the phase still standing would suppress the bed's own sentence for as long as those ticks stand.
`AddPlantingHandle.failureGone` clears it from `FailureCard`'s own `onGone`, which is what `ui/statements.tsx` prescribes for a caller holding failure state, and it reads the phase React is holding rather than the render it was drawn in, because a message leaves after its own departure animation and the gardener may have pressed again by then.
The two onboarding flows pass no `onFailureGone` at all, and that is a property rather than an omission: neither carries a `cannotPlace`, so a failed phase left standing there suppresses nothing anybody could see.
**So a gardener meets one explanation rather than three mechanisms arguing**: #369's wording is the one sentence that says which tick came to nothing, the container the flow chose is a fact that reading takes in rather than a second sentence about the same refusal, and the message surface decides only which of the two cards is let go of.

`garden/use-add-planting.ts` is the flow, `screens/add-planting-screen.tsx` draws it, and `AddPlantingRoute` in `navigation.tsx` asks the plan first, so a plan ceiling is met on the screen the control opens rather than after the question; no plan sets one today.
Finishing re-plans from today across every space under the one shared weekly budget, exactly as adding a space does, and the moved-jobs line takes a counted noun slot so it says the same sentence about a plant that it says about a space.

**That screen is three blocks in one reading order, and what is already growing is the first of them.**
The captain played it on 11 September 2026: "The UI is cramped and hard to navigate", "The UX of this page is aweful, it needs a full refactor and rethink, keeping intact the design style", and of the roll call under the line, "Highlight the section more with what is currently growing more, right now it is hard to read and even recognize it is what is currently growing. Also make the items clickable and have them bring you to the correct plant view."
So `ShortlistBody` in `crops.tsx` is what is here, what I suggest, and everything else, at the step `space-view.tsx` already puts between the blocks of a screen, and every ad-hoc `marginTop` those blocks replace comes off.
Nothing was invented for the first block: the Garden tab already draws what is growing in a bed as a heading with a rule and one card per plant, so that drawing is `apps/app/src/ui/garden/plants-list.tsx` and both surfaces read it, `apps/app/src/garden/growing-here.ts` is the one place a bed's plant groups become those cards, and `AddPlantingScreenProps.onOpenPlant` is the press, wired in `AddPlantingRoute` because `AddPlanting` and `Plant` are both on the Garden stack.
It was one `GardenRow` per plant until later the same day, when the captain asked for the list to be cards: "Make them cards instead with basic information on the plant. And show that the card is clickable, because currently it is hard to tell that if it is a CTA or just text on the screen with the current UI and UX."
`PlantCard` in `ui/garden/plant-card.tsx` is that drawing, both readers moved together, and the badge beside the name is the departure it makes; see "The plant list is cards" in that day's design request.
**Neither trailing slot is filled there**, which is a fact about the screen rather than a figure that was unavailable: a gardener on the Garden tab is deciding where to walk and a gardener here is choosing what else to plant, so `growing-here.ts` leaves both null and the card draws nothing on the right for that pair.
`ui/garden/group-chips.tsx` drew the last chip row in the product and is deleted with it, along with `PlantingSiteIcon`, which had no other reader.
`docs/design-requests/2026-09-11-an-add-plant-view-that-reads.md` stages every departure and names the cards that still draw the chips.

**The shortlist and the whole catalogue are one narrowing drawn two ways, and both flows read it.**
`ShortlistBody` and `PlantsBody` in `screens/onboarding/crops.tsx` take a `NarrowingProps` and hold every rule; `ShortlistScreen` and `PlantsScreen` are thin adapters over `useNarrowing`, which is the one place the onboarding flow is named, and `screens/add-planting-screen.tsx` hands the same props from its own hook.
So setting up's own list and the space screen cannot come to offer two different lists of the same catalogue.
**What differs between the two bodies is the whole drawing rather than an ordering**, since 11 September 2026: the shortlist is a few named rows, each carrying the same condition marks the catalogue draws and a control of its own that takes the crop off the list, and the catalogue is every plant there is, searched, filtered, coded by status and ticked and crossed against this garden, which is the condition matrix above.
The roll call of what already grows here stays on the shortlist and is drawn nowhere else, on the captain's own reading that a screen repeating the screen before it is redundant.

**How many plants a container holds is derived, and `plantCountFor` in `packages/task-engine/src/plant-count.ts` is the one derivation.**
It was the constant 1 on both flows that create a planting until 24 August 2026, so a raised bed with room for a hundred radishes was handed a seed card reading "Enough for 1 plant"; the captain settled it that day, in the list of what a garden space carries: "It is computed from the container's own dimensions and the crop's published spacing. Nothing here is typed in by hand."
The area is `bedGrowingAreaCm2` in `@trellis/domain`, which divides the volume onboarding wrote for a bed by the depth it wrote it from and is therefore exact rather than an estimate, since that volume _is_ the length by the width by the depth; it sits beside `bedVolumeLitres`, which is the same relation the other way, so the two halves cannot drift.
The spacing is `sowing.spacing_in_row_cm` read at `.max`, which is not a choice made there: `.max` is already the one spacing figure this product ever states, on the sowing card, the thinning card and the planting-out card alike, so a count derived from any other end would hand out seed for a density the product then tells the gardener not to sow at.
A plant standing that far from its neighbour occupies a square of that side, which supersedes the note of 18 August 2026 that accepted silence here because a footprint needs a curated gap between rows as well as along one: a home raised bed is not a row-cropped field, and the published figure is the gap to the next plant in whichever direction the next plant is.
`suitability.container_volume_min_l` is still not the second figure: it is the smallest container a crop grows in, so reading it as an occupancy would let a gardener put a hundred lettuces in one raised bed.
**A container holding more than one crop is shared equally between them**, because onboarding puts every pick into the one container it just described and nothing either record states says which crop should have more of the bed; a bed of three crops is three thirds rather than three beds.
**Where nothing can be read the answer is the container's own `quantity`**: a pot is round and a bag slumps, so neither states a volume a box divides out of, and three grow bags hold three tomatoes.
That is still read off the record rather than typed in, and it is never fewer than the constant it replaced.
One plant is the floor and it bites honestly: squash and watermelon stand 152.4 cm apart, which is more ground than a 1.13 square metre bed has.
`containerForCrop` in `garden/add-planting.ts` still ranks on plants standing rather than on free ground, deliberately, and still states no figure to anybody: ranking on free ground would silently prefer the bed with the roomier crop in it, which is a product decision rather than a correction.

**What a container can hold of a crop is one judgement, and it is `capacityFor` in `packages/task-engine/src/capacity.ts`.**
The captain asked for it on 11 September 2026: a plant goes into a container rather than into the bed at large, and how many of them fit has to rest on what the container is, how much room is left in it, and the crop's own planting guide.
So four conditions are answered and each one answers its own question: the **material**, which is whether the crop's record names this kind of container at all; the **depth**, which is whether the container is deep enough to root in; the **room**, which is the count `plantCountFor` already derived; and the **fill**, which is whether what the gardener said is in it suits the crop.
The first two are gates, so a crop either goes in the container or does not, and `holdsTheCrop` is the only place the two are composed.
The other two never refuse a crop: a container with no ground left for one more plant is full rather than wrong, and a fill that fights the crop is the gardener's to overrule, which is "The gardener decides" said about a bed.
**No condition is read through another**, so a bed too shallow for a carrot still reports the room and the fill it really has, and `count` is always the arithmetic rather than being zeroed by a gate above it.
That is what makes a condition matrix worth drawing at all, and it is why no figure this product already ships moved when the judgement was gathered into one place.
**Three verdicts rather than two**, because a record that publishes no rooting depth and a container nobody has stated the fill of are both the product having nothing to say rather than a refusal; `not_known` refuses nothing.
The words are the container spec card's own, which are `Material`, `Fill` and `Spacing`, rather than three coined here; `room` is that third question asked of one container rather than of a crop.
It is in the task engine rather than in a component because `apps/app/src/onboarding/shortlist.ts`, `garden/move.ts` and `garden/add-planting.ts` all read it today, and because the catalogue's own condition matrix in `onboarding/conditions.ts` reads two of its parts, `depthSuffices` and `containerSuitsCrop`, rather than a second opinion about the same bed.
`plantCountFor` is `capacityFor(...).count` floored at one, so there is one derivation rather than two, and `packages/task-engine/src/capacity.test.ts` measures every condition against the real curated catalogue and the real seeded fixture.

**A room figure names the fact it was counted from, and there are two facts rather than two figures.**
`CAPACITY_BASES` in the same file is that closed vocabulary and `Capacity.basis` carries it: `the_ground_at_its_spacing` is a bed's measured ground divided by the square one plant stands in, and `one_for_each_container` is a pot or a grow bag answering with its own `quantity`, because neither states ground for a spacing to divide.
The captain asked on 11 September 2026 that a gardener "know how many they can plant based on the container restrictions and the plant guide", which reads as two figures with the smaller binding, and there are not two: `roomFor` is one division, and the basis is the name of which two things it divided.
There is deliberately no third basis reading `suitability.container_volume_min_l` as an occupancy, for the reason `plantCountFor` already gives: that field is the smallest container a crop grows in, so reading it as how much of a bed one plant takes would put a hundred lettuces in one raised bed.
A bare number says how many and never why, so a gardener who reads three cannot tell a bed with ground for three from three grow bags holding one each, and the basis is the half they cannot work out for themselves.

**The row that adds a plant to a container states that figure before the press, and it is a statement rather than a refusal.**
`roomForPicks` in `apps/app/src/garden/add-planting.ts` counts one reading per shortlist row, `roomOnTheRowLine` in `garden/copy.ts` writes it as a finished sentence, one wording per basis over a total `Record`, and `use-add-planting.ts` composes the two so the screen and `CropPick` never see a `CropRoom`.
The share is counted the way `plantingFor` counts it, which is the crops already standing in that container plus the others arriving in this press plus the crop itself, so the figure a row states before it is added equals the figure it states after and equals what the press really writes.
**So this row and the plant view's `Add more` form cannot disagree about one container, and that is arithmetic rather than care.**
`sharingOf` in `apps/app/src/garden/add-more.ts` divides a container between the plantings standing in it, which is the same count `plantingsFor` makes, and a press here writes a new planting rather than moving a number, so the denominator this row states before the press is the denominator that form reads off the garden after it.
**They say it in one voice as well, and the landed side is the one that moved.**
Both surfaces read one vocabulary, which is `ROOM_BY_BASIS` and `NO_ROOM_BY_BASIS` in `apps/app/src/garden/copy.ts`: one wording per basis over a total `Record`, so a third basis is a compile failure rather than a sentence one of them forgot to write.
`roomHereLine` and its neighbours landed on `main` in #380 stating no basis at all, and the form had `capacity.basis` in hand and dropped it, so the form is where the vocabulary is now read from and `roomNote` in `apps/app/src/garden/add-more.ts` carries the basis through.
The reason is the paragraph above rather than which side landed first: a bare number says how many and never why, and naming the fact a figure was counted from is the captain's own ask of 11 September 2026.
**The form keeps the half only a form can say**, which is `That would make N.`: a form asks about a figure the gardener typed, and this row carries no typed number at all because `plantCountFor` derives what the press really plants.
**One promise sentence covers both acts**, which is `PLANT_HERE_ANYWAY`; it read `You can add more anyway` until 12 September 2026, when this row began stating a room figure of its own and that wording stopped being true of a row planting for the first time.
Every row the space can place carries a figure and a row it cannot place carries none, because there is no container for a figure to be about and `unplacedIn` is what says so at the foot of the screen.
**A row a container will not hold carries none either**, which is `capacityFor`'s own rule about its count read on this surface: `roomForPicks` asks `holdsTheCrop` and states nothing where it is false, because the arithmetic answers for a container of any area and stating it would say how many of something fit somewhere the crop will not grow.
The row is where this parts from the form: the condition marks already on this row name the unmet gate and name it about the crop, and the form draws no marks, so it keeps its own two gate sentences instead.
`CropRoom.count` is the honest room and is not floored at one, unlike `plantCountFor`, so a full bed says it is full; the control beside it still adds the crop, because the app may say a container is tight and must still let the gardener plant in it, which is the rule `grow-anyway.ts` keeps at the other end of the season.
It is drawn on the flow that adds a plant alone, because only there is a real `Container` in hand: setting up holds `ContainerFacts`, which carries the kind, the depth and the medium and no measured ground at all, which is the captain's own wording as well, since they asked for it "when we add a plant to a container".
Every sentence it can say is an extension and is staged in `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md`.

**Whether a container is already filled is a fact on the container, not a constant.**
`containers.already_filled`, added by `0036_whether_a_container_is_already_filled.sql` and written only through `set_container_already_filled`; the captain settled it on 24 August 2026 in the same list.
It is a different question from `growing_medium`, which says _what_ is in the container and which the container spec card draws: a gardener knows perfectly well whether the bed is full and very often could not name the mix, so asking for the value to learn the fact would be asking the harder question to answer the easier one.
`fillVolume` in `packages/task-engine/src/acquire.ts` reads both, and a container answering either is one the fill job is not raised for.
**Null is nobody having said and is not false**, which is what every container written before the column carries and what a document that does not mention the field writes; it raises the job exactly as those gardens already did, so nothing about an existing garden changed.
Nothing in the app asks the question yet: the surfaces belong to the space settings work and are drawn separately, and the write path, the read back and the edit that carries a correction are all here waiting for them.

**Never invent a number.**
Every figure a task states comes from a curated crop record with three citations behind it.
Nothing averages two sources, and nothing substitutes a constant for a value that exists in the data.
**Absent is not zero either, and a slot left out is the way to say so.**
The direct sowing card wrote `soil ?? 0`, and `renderedSlots` hands every measurement slot to the clause writer as text a sentence may state, so an approved sowing job could have told a gardener the soil was at freezing.
Where a figure is genuinely absent the template that would state it is not the template to use: `sow.direct.open_window_unread` is the same job with the germination minimum and the half-sentence that states it removed, the way `greenhouse.condition.hold_band_unread` is the same job in a house with no thermometer.

**A template is how a job is written and a work group is the job itself, and the catalogue states which templates are one job.**
`WorkGroup` in `packages/task-engine/src/templates.ts` is that statement and `work_group` is a required field on every template, so a template split in two cannot get a group of its own by omission.
Four families re-issue one piece of work under a second template while the gardener goes on holding it: an acquisition takes `acquire.seed.sowing_open` the morning its sowing arrives, a hardening-off run walks `first_day`, `sheltered`, `open_sun` and `overnight` over a fortnight, an outdoor watering flips to `keep_it_even` the day the plant reaches a stage its record names a consistency fault at, and the finished question walks three wordings as the trigger behind it changes.
**`familyOf` is too coarse to stand in for it**, because `acquire.seed` and `acquire.growing_medium` are one family about one planting on one morning and are two trips to the garden centre, so the group is finer than the family and every group belongs to exactly one family; `one-job-written-two-ways.test.ts` refuses one that does not.
It is a field a person fills in rather than a name a machine parses, because the split between `harvest.pick` and `harvest.cut` is one job and the split between `acquire.seed` and `acquire.support` is two, and no rule over the identifier can tell those apart.

**Two readers ask it and there is deliberately no third spelling of the question.**
`isTheSameJob` in `packages/task-engine/src/subject.ts` reads it, which is what `rejectForDuplicate` and both weather judgements already call, and `jobKey` in `apps/app/src/day/day.ts` reads it, which is what the season sheet, the counted line under the day, the plan-moved line, the removal count and the task detail view all fold on.
`rejectForDuplicate` had spelled the comparison out as a template match of its own until 30 August 2026, which was the one rule written twice; it composes `isTheSameJob` now.
What that cost while the key was the template: the sheet drew a fortnight of hardening off as four rows, the counted line under the day reported the run as work still held back while the gardener was looking at that very card, the plan-moved line reported a card as moved when only its template had flipped under it, the removal screen said taking one plant out would cost four jobs when it costs one, and the task detail view drew "the day I am holding now does not carry it" over a day that was handing the gardener exactly that run.
`apps/app/src/day/a-template-that-flips-under-one-job.test.ts` measures each of those five surfaces and every case of it fails on the old definition.

**The app folds on the plant and the engine folds on the family's own subject grain, and that difference is stated rather than closed.**
`jobSubjectKey` reads `JOB_SUBJECT_BY_FAMILY`, so the engine pairs a frost card on the container and a watering card on the crop in the container; `jobKey` pairs on the planting, because every reader of it holds a candidate and no space, and a space is what the grain is read out of.
Moving the app onto the grain would change what the sheet, the counted line and the removal count each say about a bed, so it is a product question rather than a correction.

**A job's template identifier may not depend on anything that varies day to day, because that is what its identity is keyed on.**
`rejectForDuplicate` in `packages/task-engine/src/validate.ts` refuses a candidate only where an open task is the same job over the same subject in an overlapping window, and what a template is read for is the work group it belongs to.
So a template chosen from the forecast makes one job look like two: the card already open stops matching, and the gardener gets a second identical card for the same planting.
`sow.direct` is `weather_dependent: false`, so revalidation never stands either of them down and the extra one spends a slot of the weekly cap for the rest of its window.
`sowDirectCopy` in `generate.ts` is where that invariant is written down: it reads the crop record and nothing else, and it returns the template and its slots together so the two cannot drift into a candidate whose required slots it does not fill.
That is why the sowing card states the crop's own `soil_temp_germination_min_c` and never the day's soil reading: the reading is what varies, Open-Meteo serves it as null whenever it likes, and a week of forecast cannot cover a season of plan.
The soil gate is untouched and still reads the day, and a day with no reading still stands aside rather than refusing, which is what lets a plan reach past the forecast horizon at all.
Most fields resolve against a pool the existing records already cite: Utah State's per-crop pages and its water table, Clemson HGIC 1256's planting chart, NC State handbook chapters 16 and 18, Colorado State GardenNotes 720 for the hardiness classes and frost-relative sowing windows, and UC's germination temperature and days-to-emergence tables.
Read the emergence table at the two ends of the crop's own optimum band and carry both cells rather than interpolating between them.
Where no source names the crop, say so in a `conflicts` note and mark the field low rather than borrowing a figure from the crop next to it.

**A field marked low confidence blocks every task built from it.**
`validateCandidates` in `packages/task-engine` refuses a candidate that cites a path the record marked `field_confidence: low`, so marking a figure low is a decision to stay silent about it rather than a note in the margin.
Sweet pea has no late sowing for that reason: the one source that publishes a days-to-bloom figure for it writes for the Arizona low desert, where the seed goes in in autumn and carries a whole cool season a temperate spring sowing does not have.
**The way out of a low mark is curation, never a suppression**, and 20 August 2026 is the worked example.
Bush bean and sweet corn were silent on every day of every year, because both closed the sowing window by reading a calendar date off the source's own state; Georgia's Vegetable Garden Calendar publishes the interval to a second planting instead, which is a count of weeks and carries to any latitude.
Spring onion was silent from the day its curated band shut, because its days to maturity was one open-ended Utah State figure; Minnesota's midsummer table closes it at 60 to 70 days.
`packages/task-engine/src/curated-sowing.test.ts` ties each of those three to the sowing the engine really releases, and it is where the next one belongs.

**So anything that offers a crop has to ask the same question before it does, and ask it of the engine.**
`sowingOutlookFor(crop, climate, at, exposure)` in `packages/task-engine/src/sowing-outlook.ts` is that one question, and it composes the three things a sowing rests on rather than restating any of them.
`silencingField` in `confidence.ts` is the confidence gate, which `validateCandidates` refuses on; `sowing-confidence.ts` holds the fields each sowing rule cites, so the generator and the check cannot drift; `dates.ts` dates every window a sowing is offered from, indoors and out.
It answers one of four things about a crop in a space on a day, and `apps/app/src/onboarding/shortlist.ts` draws each differently.
`available` is a row like any other, and it carries two dates: `opens` is the day the earliest sowing still ahead opens, or null where one is open today, and `closes` is the last day a sowing of the crop is taken here at all this year.
`sowingWindowFor` in the shortlist turns the pair into a row's second sentence, "I will not sow it until 14 August, and I will take no sowing after 4 September", and a row with nothing to wait for keeps the one sentence it always had.
Both dates are `SowWindow`'s own, which is what `sowDirectHold` and `sowingIsOverReason` write into the held reasons the same gardener reads on the Tasks screen, so no two of them can name different days; deriving one anywhere else is the defect this seam exists to prevent.
**The two dates come off two different ways and that is what makes the pair a claim about the year.**
`closes` is the last of every way still ahead to shut rather than the far end of the way `opens` names, because basil in Minneapolis on 2 January opens under cover on 22 March and is still sown outdoors until 3 July: reading one way for both would say 5 April of a crop with three more months in it.
**The far end is on the row because a window is not always a season.**
It named the near end alone until 21 August 2026, on the reading that a window is a fortnight or more wide, and cantaloupe and watermelon in Minneapolis have three days: both are `very_tender`, so the safety anchor holds their opening to the ninth-in-ten frost on 3 May, their curated band of nought to two weeks after the average frost closes on 5 May, and `late_sowing_habit: none` means nothing follows it.
That is finding 3 of MVP walkthrough 8, and the other half of it is that the sentence was written onto shortlist rows alone: both melons sit on the long list, where the courgette covers their category, and `leftOffReason` said nothing about the calendar at all.
**No row a crop is chosen from says the two dates any more, and that is the named loss of 12 September 2026.**
The shortlist row said it and the `Already ticked` group beside it said it word for word, and the captain's playtest of 11 September 2026 took the description off the row and put the condition list in its place, so the sentence went with the description and the heading went with the group.
What stands in its place is the sowing-time condition on that same row, which says whether the timing is met and never which days it is met between; `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md` records the loss, and putting the days back is a row on the condition list rather than a sentence returning.
`sowingWindowFor` is still the one function that writes the pair, and no surface draws the string it writes it into: `PlantCard` in `screens/onboarding/crops.tsx` is the one drawing of a row's own reason, its one caller is `GrowingBody`, and `growingList` in `garden/already-growing.ts` writes that list's reasons from `maturityOf` rather than from a window.
**The sentence itself still reaches a gardener on the plant's own screen, word for word, and nowhere else**: `HELD_SENTENCE.sowing_opens` in `held/spoken.ts` calls the same `notSownUntilLine`, `garden/sowing-opens.ts` reads the engine's own held reason for it, and `screens/plant-screen.tsx` draws it.
So the two days are reachable after a crop has been added and not while one is being chosen, which is the whole of what the loss above costs.
The catalogue draws no sentence at all since 11 September 2026, because a card there carries the conditions themselves; see "The catalogue is every plant there is" above.
The fitting group had it for a day: the change of 21 August 2026 put it on every row of the long list and finding 2 of MVP walkthrough 9 took it back off the next day, because a row there carried no tick and neither melon is offered on any shortlist those answers produce, so the product was naming a plan nothing could take up.
The captain gave that group a control of its own later the same day, which left half that argument standing on nothing, and settled the rest on 24 August 2026: a row a crop can be taken from is a row a choice is made on, so it carried the same two days the shortlist row carried.
`sowingWindowFor` was the one function that wrote it, so `reasonsFor` built one wording rather than two and a crop on both lists read alike on both.
Saying instead that the window would probably not open is still refused: it would need the day a Minneapolis cell reaches 18.3 C, which no curated figure anywhere states, so it would be the product inventing a number.
A fitting row can never carry a day that has gone, because `struggleFor` reads the same outlook one step earlier and moves a crop whose every window has shut onto the struggling list, where the row names the day it shut and keeps its "Grow it anyway".
Neither date is a promise that a job will be released, because the soil gate can hold a sowing inside its own window, which is exactly what happens to those two: the archived soil sits near 10 C on all three days against the 18.3 C both records publish.
Refusing them instead would refuse a crop that can finish, because a 3 May sowing of either matures more than seven weeks before the frost, and the cell publishes one soil date only, the day it reaches 10 C.
`apps/app/src/onboarding/narrow-window.test.ts` is where a claim about a row's two dates belongs.
`silenced` is off the three narrowed lists, which `speakableIn` does: not offered, not on what fits, not on what struggles.
The catalogue lists it all the same, with its sowing row crossed and its status saying the product has no plan it could build; see "The catalogue is every plant there is" above.
`shut` is a row among the struggles carrying the date the last real sowing closed, which `sowingIsShutFor` turns into "Past its sowing window" where the record's own `late_sowing_habit` says there is no second sowing and leaves to the countback where it does not.
`needs_outdoors` is a row among the struggles too, and it is the only one of the four that reads the same on every day of every year.
Five things follow and each is load bearing.
**Every way and not any way**, because sunflower marks its outdoor offset low and the same record raises it under cover on figures nothing objects to.
**Every way includes the one under cover**, which the shortlist modelled not at all until 20 August 2026: kale is only ever raised under cover, so a check that read the outdoor window alone offered it on every day of the Minneapolis year and it can never be sown there after 17 February.
**Only the ways this space could take**, because `ruleSowDirect` refuses a direct sowing where the seed would not be going into its final position.
Fourteen of the thirty-five curated records state no other way of starting, so a windowsill can be offered nothing for any of them.
**A day and not a year**, because only a sowing counted back from the frost cites `late_sowing_habit`, `succession_habit` and `days_to_maturity`, so a record marking any of them low is real in spring and silent in August.
**Silence and the calendar are two different answers**, because "no second sowing" said of a crop whose record claims one would be the product contradicting the data it is built from.
In a space that can hold no final position neither calendar sentence is true, so `underCoverWindowShutLine` is the third and it is the only one that branch may return.
All three faults were the same gap and all three looked identical to the gardener: the crop is picked, no sowing job is ever offered for it, and there is no Done to press.
The fourth MVP walkthrough measured three crops chosen and one plant growing on each of three live gardens.
`apps/app/src/onboarding/silenced-sowing.test.ts` and `space-exposure-shortlist.test.ts` are where a claim about this list is tied to what the engine really releases, and every new claim belongs there rather than against the list alone.
**The seeded garden is outdoors, so the visual harness can see none of this.**

**A bed under glass is a final position, and a tray on a bench is not.**
`direct_sow` used to read "seed goes straight into its final position outdoors", so a greenhouse could never be direct sown and a greenhouse gardener in Minneapolis was offered nothing at all from June: every window under cover in this climate has shut by 19 April.
The enumeration was what was wrong, and `data/enums/propagation_method.yaml` now says a final position is a bed, a pot, a plastic container or a grow bag the crop is grown to harvest in, under the open sky or under glass alike.
The line is two halves and both are in `packages/domain/src/garden.ts` beside `MEDIA_BY_CONTAINER_KIND`, because both are properties of the place rather than of the crop.
`canHoldAFinalPosition(exposure)` refuses a dwelling, which has no ground in it and whose crops answer `suitability.indoor_viable` for themselves.
`isFinalPosition(kind)` refuses a windowsill tray, which `data/enums/container_kind.yaml` says nothing roots in, so a seed sown into one is `sow_indoor_transplant` and not this whatever the roof over the bench is.
`wantsDirectSowing` in the engine asks both, `waysHere` in `sowing-outlook.ts` asks the exposure half, and the shortlist reads the same function rather than restating it.
A greenhouse takes the cell's own frost-anchored window with no interior offset, because plan section 6.1 forbids guessing one.
`packages/task-engine/src/final-position.test.ts` is where the four cases are pinned.

**Where a plant is planted out is the place; whether it is hardened off first is the roof.**
The two questions were one gate until 20 August 2026, when both `ruleTransplant` and `ruleHardenOff` read `exposure === 'outdoor'`, so a plant raised under glass was sown, germinated and then stood still for the rest of the season.
`standsInAFinalPosition` in `generate.ts` answers the first and is the same line above, read off the container the planting already names: the gardener said where the plant was going when they made the planting, so nothing chooses it.
`hardensOffHere` answers the second and is `outdoor` alone, because hardening off is acclimatising a soft plant to full sun, to wind and to the night, and a plant moving from the bench into the bed under the same glass meets none of them.
Both halves have to move together: no day of the run is offered under glass, so `hardening_off_days_done` never leaves zero, and a planting-out rule that still demanded the run would refuse the plant every morning until the season ended.
That is why `transplantHold` reads `hardensOffHere` too, and why the greenhouse takes `transplant.plant_out_greenhouse`, which drops the `sowing.hardening_off_days` citation because the rule never read the field.
The frost date is unchanged under glass, per plan sections 6.1 and 6.6.
`packages/task-engine/src/planting-out.test.ts` pins the greenhouse, the dwelling, the tray and the open bed.

**A crop record states two spacings and they are not interchangeable.**
`sowing.sow_spacing_cm` is the gap between one seed and the next at sowing time, which the design system's task detail card labels "How far apart".
`sowing.spacing_in_row_cm` is what the plants stand at, which the same card labels "Thin to" and the container spec card labels "Spacing".
For radish the second is four times the first, so reusing one for the other loses most of the row.
Many extension sources publish a seeding rate rather than a distance, such as four to five seeds per foot; a rate is not this field, and the sowing figure is absent on the two records no source gives a distance for.

**A record that publishes `direct_sow` has to publish `spacing_in_row_cm`, and `propagation-completeness` in `packages/crop-schema/src/lint.ts` refuses one that does not.**
`spacing` is a required slot on both direct sowing templates and both state it twice, in the card body and again in the instruction, so a record omitting the figure produced a candidate `rejectForMissingSlots` dropped: the crop was chosen, no sowing card was ever offered for it, and there was no Done to press.
Nothing surfaces a validator rejection to a gardener, so it was silent in both directions.
**This is the case where the record is refused rather than given a template of its own, and the germination minimum beside it is the case where it is not.**
A crop publishing no `soil_temp_germination_min_c` takes `sow.direct.open_window_unread`, which is the same job with the figure and the half-sentence stating it removed, because that absence is real: eight of the thirty-five records publish no minimum, no consulted source states one for those crops, and a sowing still stands honestly on the calendar without it.
A standing spacing is not that. All thirty-five records publish it, it is the one spacing figure this product ever states to anybody, and it is what `plantCountFor` derives a container's plant count from and what `ruleThin` has nothing to ask for without.
A direct sowing with no standing spacing is a row of seed the product cannot say what to thin to, so the honest answer is that the record may not exist rather than that the card goes quiet about it.
`packages/task-engine/src/spacing-a-direct-sowing-rests-on.test.ts` measures the silence against what the engine really releases and ties it to the linter that now makes it unreachable.

**A citation is a claim, and one low-confidence field silences the whole task.**
`packages/task-engine/src/validate.ts` rejects a candidate outright when any field it cites is marked `low`, so a rule cites the fields it actually used rather than a bibliography.
`ruleHarvest` cited `harvest.harvest_window_days`, which every record marks `low` because no consulted extension source publishes a picking period in days for a home garden, and the product therefore told nobody to pick anything.
Where a figure only sets a window bound, fall back to the family's own bound in `WINDOW_BOUNDS_BY_FAMILY` and drop the citation, rather than citing a number the record does not stand behind.

**A job's own window is never allowed to outlive the calendar band it was read from.**
`WINDOW_BOUNDS_BY_FAMILY` puts a floor under a window so a job is never offered with an impossibly short one to plan around, and that floor is blind to the season: a sowing offered two days before its window shut used to get a whole week, which put a due date on a sowing the product had already decided was too late.
`windowWithinBand` in `packages/task-engine/src/generate.ts` is the one place that clamps it, and the four families whose timing comes from such a band all go through it: `sow.direct` on either of a crop's two outdoor windows, `sow.indoor`, `sow.succession` and `acquire`.
A band closes at the end of its own last day rather than at the midnight that starts it, because that last day is a day the rules' own hold gates still offer the job on.
`frost.protect` is a fifth family a band outside it closes and it claims the same waiver, by its own route rather than through this function; see "The window ends with the frosty day and never at a time of day".
`transplant` is not one of them and neither is any other family: `plantOutDate` returns the first day the plants may go out and nothing closes it, and every remaining family asks for a fixed run of days from today.
Where the band leaves less time than the family floor asks for, the clamp wins and the shorter job is offered rather than withheld; `MIN_BAND_CLAMPED_WINDOW_HOURS` is that decision and says why.
The waiver is a claim rather than a hole in the floor: a candidate carries `window_clamped_to_band`, and the validator relaxes the floor only for one that does.

**One species is one record, and every record says what kind of flower it opens.**
The linter refuses two records sharing a `scientific_name`, so courgette holds Cucurbita pepo and the winter types are a separate species in `squash.yaml`.
`flower_sexes` is answered by every crop: `[perfect]` where one flower carries both halves, and `[male, female]` in the order they open where the sexes are separate.
A crop that carries both must also carry a curated problem covering the `flowering` stage, because its opening flush is male and drops and a beginner reads that as failure.
That pairing is the `flower-sex-path` rule in `packages/crop-schema/src/lint.ts`, and it is why a cucurbit record cannot ship silent about it.

**How a crop is drawn is curated in three uncited fields, and colour is what stops two crops being one drawing.**
`appearance` carries `archetype`, `leaf` and `crop_part`, and none of the three carries sources, for the reason `crop_family` and `flower_sexes` do not: no extension service publishes what a plant looks like from above, so a citation would be a fabricated one.
Eleven shapes are what a 44dp glyph can tell apart in sunlight and forty would not be, so the design system reuses a silhouette on one condition it states outright: a beetroot and a radish are the same shape in different colours.
`leaf` is a step of the earth palette's own ramp, closed by `leaf_tone` in `data/enums/`, so a crop chooses a green the design system already publishes and never invents one.
`crop_part` is the colour of the thing that is lifted, picked or cut, and it is a hex on the record because no palette of seventeen tones can carry it for forty crops.
Three gates hold it up: `appearance-category` checks the shape against the crop category, `shared-silhouette` refuses two crops that would be one drawing, and `packages/domain/src/leaf-tone.test.ts` refuses a catalogue that no longer matches the palette.
**Nothing in the app reads either colour since 3 September 2026.**
`apps/app/src/garden/glyph-palette.ts` turned the two into the tones a plant glyph filled, and it went with the drawing the captain's playtest took off the Garden tab, so what a plant looks like is curated, gated, and drawn by `garden-plant-glyphs.html` alone.
The three gates stay all the same, because the fields are the design system's own vocabulary rather than the app's: a record that stops matching the palette is a record that card cannot draw.
Five of the eleven silhouettes paint nothing from `crop_part`, so on the rosette, the herb, the allium, the brassica and the micro the leaf tone does all the work in that card's own drawing and the curated hex is stored and never shown.
The allium and the brassica do draw the part that is harvested, in a palette tone rather than the record's; the other three draw only leaf.
The vine was a sixth until the design system drew a fruit for it, and the tuber and the tree carried one from the day they were drawn: each hangs its harvest clear of the foliage, because a harvest laid over a leaf off the same green ramp reads as more leaf.

**The interrupt path handles both ends of the temperature range.**
`frost.protect` fires on one forecast night, because one night is what kills.
`heat.protect` fires on a run of days, because heat is cumulative and one hot afternoon is not the event; `HEAT_RUN_DAYS` in `packages/domain/src/constants.ts` says where the run length comes from.
Both read the same forecast, the same urgency ladder and the same interrupt level at the top of it, and neither adds a notification channel.
A heat task exists only where the crop record carries a `heat` group, and only at a stage that group names, so a crop that cannot bolt is never told it will.
The group is absent rather than zeroed where no source publishes a temperature, which is why basil generates nothing.

**A weather job's window ends on the weather, and the card names no night at all.**
`pushFrostProtect` runs the window from the pass to the end of the night the frost falls on, so the event is the window's own final day and the closing hatch sits on it; that is what `timeline-window-bar.html` draws and what `apps/app/src/day/window.ts` already read.
Measured from the pass instead, which is what it did until 22 August 2026, the window was 18 hours whatever night the frost was on, and the frost can be up to three nights out under `FROST_BAND_LOOKAHEAD_DAYS`: the hatch was drawn on today, the weekday shape of the kicker was arithmetically unreachable, and the headline told the gardener to cover the plants tonight about a frost on Thursday.
**Naming the night on the card was the first answer to that, and the captain reversed it on 23 August 2026.**
A slot is filled at generation and `synthesise` freezes the sentence into `tasks.headline` at promotion, so a phrase on a stored card is read on whatever later day the card is still standing.
The design system settles it rather than leaving it to taste: released task content never changes, which `component-states.html` states twice and `timeline-task-card.html` states again, so the system draws no variant for a card whose night was never recorded and its own urgency-5 frost specimen names no night in either its headline or its body.
So `frost_night` is out of `required_slots` and out of every sentence on both frost templates, the headline is `Cover the {plant_name}`, and the body carries no time claim at all; `before dusk` went with it off the body alone.
Both templates' instructions and both diary notes still say it, and both success criteria still say `at dusk`, all of them deliberately, so it is a rule about the body rather than about the product having no time of day anywhere.
When the job has to be done is carried by the window bar and the status kicker, which are read from the window rather than written into the sentence.
**Taking the night off the card is also what dissolved a crash rather than repairing one.**
A required slot added to a shipped template makes every candidate already on a phone unrenderable: `fill` throws on a slot with no value, `synthesise` is called unguarded from five places, and there is no error boundary anywhere under `apps/app/src`.
`packages/task-engine/src/synthesise.test.ts` renders both frost templates from the slot set a device stored before that day, so the next required slot fails there rather than on a handset.
`frostNightPhrase` in `packages/task-engine/src/frost-night.ts` still names a night for the push alone, as `tonight` for the night of the pass and `on Thursday night` for every night past it, and only the first shape is reachable while `INTERRUPT_ON_THE_NIGHT` sends on the frosty night; a push is composed and sent in the same pass, so it can name a night truthfully where a stored card cannot.
A `tomorrow night` shape shipped for a day while the card still named one, and was the multi-night window's first casualty: `rejectForDuplicate` refuses the fresh `tonight` candidate as overlapping and `coversDay` keeps the earlier card, so the gardener read `Cover the tomato tomorrow night` on the night of the frost.
One card per frost follows from the same change, because `rejectForDuplicate` keys on an overlapping window and three 18-hour windows on three days never overlapped.
It also follows for a second card raised later on the frosty day itself, and that needs no guard of its own: every window on one night ends at that night's own end whatever instant the pass ran at, so the morning card and any later candidate always overlap.

**A frost card whose night has gone is spent, and reading that off an instant was wrong from UTC+5 east.**
`frostNightHasGone` in `packages/task-engine/src/weather-supersession.ts` is the one definition, and it compares two calendar dates on the garden's own calendar: the card's night, which is `lastUsableDate`, against `GenerationContext.today`.
Neither is an instant, which is the whole of why the answer is the same in every timezone.
Comparing the window's end against the pass instant is what it replaces: a frost window ends at the UTC end of the frosty day and the daily cron plans at five where the garden is, so west of UTC+5 that instant is already past the window's end and the spent card fell out of the open set on its own, while at UTC+5 and east it had not and the card for a night that was over sat there claiming to be live.
Three readers take it and each wants the same fact for a different reason.
`revalidate` must not retire such a card down either of its two paths, because the gardener may have covered the plants and a retirement takes the record of that and the confirmation question with it.
`rejectForDuplicate` must not let it refuse a card about a later night, because the overlap between the two is that same UTC bookkeeping rather than two warnings about one night; the card stays in `openTasks` rather than being removed from it, so `maxOpenPerSpace` still counts what the gardener is really holding.
And `unsettledIn` in the replay reads it so the device and the account cannot come apart: its own arithmetic agreed only because a walk steps at UTC midnight, which is exactly the assumption the scheduled pass does not keep.
The card is left released either way, so the expiry sweep still reaches it and `observe.confirm` still asks about a night nobody answered.
`packages/task-engine/src/frost-night-already-gone.test.ts` and the sweep in `apps/engine/src/pipeline/revalidate.test.ts` prove all three at UTC-8, UTC-7, UTC+0, UTC+5, UTC+9 and UTC+14, and neither reads the machine's own zone.

**The window ends with the frosty day and never at a time of day.**
`frostWindow` in `packages/task-engine/src/generate.ts` names the frosty day's own UTC end, which is the one instant `lastUsableDate` reads back as that day and the gardener's own midnight where `instantWithinDay` draws it.
It ended at an hour until 23 August 2026 and the hour was share 0.75, which is six in the evening in every timezone: roughly two hours before dark and six before the night the card is about, so the room to act ran out early everywhere rather than in one place.
There is no local-dusk instant to reach for instead, because nothing in the product holds a time of day and neither reader could survive one.
The family's ceiling in `WINDOW_BOUNDS_BY_FAMILY` is sized off `FROST_BAND_LOOKAHEAD_DAYS` plus `FROST_WINDOW_SLACK_DAYS`, which is the frosty day itself and the whole day a garden's calendar can differ from the UTC day the window is measured in; it is a bound the generator is held to and never a length it asks for, so nothing trims a window to fit.
**The window opens on the pass's own day and never on the pass's own instant**, which is `passDay(context)`; see "Every window rule reads the same frame" below, where the whole decision is written down.
So a frost tonight carries the whole of tonight however late in the day the pass runs, and the window can never be shorter than a day: `clamped` is false on every frost card the generator writes now, and the field is still filled in rather than dropped, because the `window_clamped_to_band` waiver belongs to the window and not to the family.
`NO_FROST_WINDOW_LEFT` is kept and names one thing only, which is a forecast row for a night behind the day the pass is standing on, so it guards a total function rather than a live path.
It was a live path until 29 August 2026, when the window opened on the instant: the latest instant `calendarDayIn` answers day D for a Minneapolis garden is `D+1 05:00Z`, which is past that day's own end, so an evening `trellis/forecast.changed` pass for a frost that same night asked for a window that ended before it began and every garden west of UTC was told nothing at all.
Flooring the window is not the answer and never was, because the floor is six hours and the card's own closing day would then fall after the night it names, which is the defect the change of 23 August 2026 removed.

**A weather card is the one job a fresher candidate replaces rather than repeats, and `supersededWeatherTasks` is the whole of that judgement.**
`packages/task-engine/src/weather-supersession.ts`, read by `revalidate` in the scheduled pass and by `runDay` in the replay, so the account and the device reach the same garden.
A card is superseded where today's generator still proposes the same job and names a different event or a different band, which are `lastUsableDate` and `urgency`: the event is read off the window, which is the only thing that can be read for one now a frost card states no night, and is the right thing to read anyway because a phrase frozen onto a stored card names whatever event it meant on the day it was written, and the urgency is the band's faithful image under `FROST_URGENCY_BY_BAND` and under the heat rule's own two figures.
**It is both weather interrupts as of 29 August 2026 and was `frost.protect` alone before it.**
A frost card is about one night, so the event is that night.
A heat card is about a whole spell, so the event is the day the shade is asked to stand until, and the run length the card states in its own sentence moves with it; until then the gardener read the first shape a spell ever had for the whole of it, however far the spell then moved.
The two are not the same shape of thing and the difference is worth knowing: a frost night is a real event, and a heat card's last day is the last hot day the **forecast can see**, capped by the horizon, so it slides forward a day on each morning of a long spell and the card the gardener is holding really is wrong about when the cloth can come off.
That is why the heat family reaches a supersession on a fixed recording where the frost family never does, and it is what the figures below are counting.
**The same job is `isTheSameJob` in `packages/task-engine/src/subject.ts`, which is the one call `rejectForDuplicate` makes too.**
Pairing on the planting instead is what the frost family cannot survive: it groups on `the_container`, and the plant a frost card names is the least frost-tolerant one in that bed read at the stage it is standing on, so the card moves to its neighbour as stages advance.
The device then left the stale card standing and the duplicate rule refused its replacement, and the engine filed a cancellation saying the work was no longer needed in the same pass that promoted a live warning about the same bed; `stillProposed` in `apps/engine/src/pipeline/revalidate.ts` had the second half of that fault and reads the same call now.
The stale card is retired through `set_task_status` and the fresh one promoted through `promote_candidate` in the same pass, so there is no new grant and no new write path, and the pass validates against the open set the cancellations left rather than the one it opened with or `rejectForDuplicate` would refuse the replacement against the very card it replaces.
**The invariant both writers hold is that the gardener never has two cards about one night, and never fewer than one**, and each half of that is a rule of its own.
`revalidate` proposes and files nothing: `cancellationsToFile` writes a retirement only once the replacement it answers for is really promoted, and a replacement that did not survive leaves the stale card standing, because a card naming the wrong night is worth more than no card at all on the night the plants die.
`unwithholdableIn` is the other half, because the volume cap could otherwise withhold the very replacement the retirement was decided on; a replacement is a correction to a card the gardener already holds rather than new work competing for their week, so it is exempt and still counted once it is out.
`runDay` reads the same two rules through `supersessionsHonoured`, so the device and the account cannot come apart.
**A job the gardener has answered is never replaced, and that is the phone's problem alone.**
The scheduled pass cannot reach it because `readOpenTasks` filters on `status = 'released'`, and the season simulator cannot because it drops a card from its own open set the moment it is answered; the phone deliberately holds one until its window shuts, because that is what stops a job just done being asked for again tomorrow morning.
So `DayInput.answered` takes the settled jobs off what a supersession may replace and says nothing about suppression or about the caps, which still read the whole open set: excluding an answered card there instead asked a radish bed to thin the same batch six times.
That leaves one night the supersession can no longer reach, and `frostNightIsAfter` beside `frostNightHasGone` is what closes it: a card answered for Saturday's frost is out of what may be replaced and still in `openTasks`, so it went on refusing tonight's card as a duplicate and the gardener was told nothing about the frost that killed the plants.
It is the second carve-out `rejectForDuplicate` makes and it reads the same two calendar dates the first one does, it is one-directional because an open card about a nearer night costs a day of notice rather than the warning, and the card stays in `openTasks` so `maxOpenPerSpace` still counts what the gardener is really holding.
It reaches the replay as `SeasonInput.answered`, off `settledTasks` in the answer log through `useSettledJobs`, and `withoutTheCardsTakenBack` in `apps/app/src/season/replan.ts` refuses to drop an answered card as well, which is a second guard on the same rule at the point the plan is written.
Both, because the failure is silent and cannot be undone: the diary is written from the cards on the days behind today, so dropping one takes an entry for work the gardener really did off the book for good.
`supersededLines` in `apps/engine/src/copy.ts` is what the book says, and both halves of it are load bearing: a supersession is not a cancellation, so the entry says the warning was replaced and says outright that the plants still need covering.
**It is the two weather interrupts and `rejectForDuplicate` is untouched.**
An ordinary job's subject stands still while its card is open, so repeating it is right; a weather card's subject keeps moving under it, because one card spans a whole warning and cannot be reworded.
Whether some other family should be reissued when its own figures move is a separate question with a separate answer.
What keeps a card whose event has already gone out of it is `unsettledIn` in `packages/task-engine/src/replay.ts`, which drops a task with no window left where `openIn` deliberately keeps one, because a walk steps at UTC midnight and that is exactly where a weather window ends.
`ReplayedSeason.withdrawn` is how the phone is told which cards to move off its own history, and it carries both judgements: a supersession and a withdrawal are two reasons for one act, which is taking the card off the plan.

**A weather card the day no longer proposes is taken back, and `unjustifiedWeatherTasks` is the whole of that judgement.**
`packages/task-engine/src/withdrawal.ts`, read by `revalidate` in the scheduled pass and by `runDay` in the replay, so the account and the device reach the same garden.
It is the other half of what a fresh generator run says about a card the gardener is already holding: the supersession above answers a job that still holds and a card that has gone stale about the event, and this answers a job that does not hold at all, because the frost walked back out of the forecast, the heat run broke, the rain covered the watering, or the day stopped being sunny enough to vent a greenhouse.
**Nothing in it re-implements a rule**: the generator is a pure function of the assembled context and reads nothing about which tasks are open, so running it against today's forecast asks exactly "would this job be proposed now" and a task cannot suppress its own re-proposal.
**It was `apps/engine` alone until 29 August 2026**, as three lines inside `revalidate`, so the phone never made the judgement at all: a card released on Tuesday for a frost on Thursday survived the thaw and was drawn on Thursday night stating a probability and a low off a forecast row that no longer existed, displacing real work under the four-card day cap and spending a slot of the gardener's week for the whole of its window.
Five conditions have to hold, and each closes a different door.
The rebuild really planned the day being judged, which is `theDayCanBeJudged`: a plan reaches the autumn frost and a forecast reaches about a week, so on most days of a plan every weather rule holds for want of a row and reading that silence as "no longer needed" would take back every weather card the gardener holds the moment the plan walked past its own forecast.
The task is `weather_dependent`, which is plan section 5.4's own table and a fact the candidate carries rather than a list held here.
No candidate the generator proposed today is `isTheSameJob`, read against the generator's own candidates and never against what the validator released, because `WITHHOLDING_COST_BY_FAMILY` gives both interrupts `the_plant_but_the_week_costs_more` and `rejectForVolume` really can withhold a fresh weather candidate: reading the released list would take a card back because the gardener's week was full, which is the opposite of what the cap is for.
The gardener has not settled it, which the scheduled pass gets for nothing from `status = 'released'` and the phone has to say out loud, because it holds a released card until its window shuts; three of the five weather-dependent families make that trap concrete, since answering the card writes the very fact that then holds the rule, which is `shade_up_until`, `last_watered_on` and `hardening_off_days_done`.
And `frostNightHasGone` is false.
**A withdrawal is filed unconditionally where a supersession is not**, because there is no replacement to wait for: `supersessionsHonoured` keeps a stale card standing rather than leaving the gardener with nothing, and a job that is not needed has nothing to stand in for it.

**A sixth condition is not in the request and is `aDayIsLeftAfterToday`.**
A card is never taken back on its own last day, whatever the pass now thinks of the weather, because a withdrawal on the last day is the one mistake on this road the gardener cannot recover from: there is no later pass to put the card back before the window shuts.
It is what keeps a heat card alive through the spell it warns about, and that is measured rather than reasoned about.
`firstHeatRun` reads the forecast from the pass's own day forward and reports a run only once `HEAT_RUN_DAYS` of it are in front of it, so on the last hot day of any spell one hot day is left, the rule reports nothing, and the card about the spell the gardener is standing in looks exactly like a card whose weather went away: without it the whole-season replay withdrew every `heat.protect` card it ever released, on every fixture.
The frost family loses almost nothing to it, because a thaw reaching the forecast on any day before the frosty night still withdraws the card, and only a thaw first seen on the morning of the night itself leaves the warning standing, at a cost of one covering nobody needed.

**A card that was taken back goes on spending the week it was released into.**
`SeededDay.withdrawn` carries it and it is a third list beside `released` and `held` rather than a deletion, because the three readers of a day want three different things.
`openIn` leaves a withdrawn card out of the open set, so it suppresses nothing, refuses no duplicate and counts against no per-space cap; `releasedInTheWeekBefore` and `carriedTasks` go on counting it, because the card really went out, was on the gardener's screen and spent a slot of that week, and rebuilding a plan is not a way to get the week back.
That is the same argument the ledger makes one layer up, and it is why `withoutTheCardsTakenBack` in `apps/app/src/season/replan.ts` moves a card between the two lists rather than dropping it: `withoutWorkForWhatIsGone` beside it really does drop, because a bed that has gone is a card about nothing, and a card the weather changed under is a record of work the product asked for.

**The cost of adding the heat family is measured and is a real one.**
Over the 2027 Minneapolis season under `realistic` and `hour_plus`, measured on 29 August 2026: `minneapolis-raised-bed` released 307 jobs where it released 308, of which 37 were `heat.protect` where 7 were and 28 were supersessions, and the corrections displaced 6 harvest, 18 outdoor watering, 2 observation and 3 pinching cards.
`minneapolis-raised-bed` and `minneapolis-greenhouse` walked together released 366 either way, of which 24 were `heat.protect` where 12 were and 19 were supersessions, and the corrections displaced 2 harvest and 7 observation cards while returning 5 waterings.
Both arms moved on 12 September 2026, when the two sowing rules stopped both claiming one planting: the bed now releases 288 of which 32 are `heat.protect` and 23 are supersessions, and the two together release 343 of which 36 are `heat.protect` and 28 are supersessions.
The deltas above are the heat family's own and were not re-measured, because the run they are a comparison against is a build with no heat family in it.
Every one of the extra releases is a card the gardener already held being corrected rather than new work, and each one still spends a slot of the week, which is `unwithholdableIn` exempting a replacement from the cap and the ledger counting it once it is out.
Nothing moved on any of the ten other runs measured either side of the change, because a diligent gardener answers a card the morning it arrives and an answered card is out of what may be replaced.

**The nights are counted on the garden's own calendar, and `GenerationContext.today` is what holds it.**
A forecast day is keyed on the date where the bed is standing, so counting from the UTC date of the pass instant is a different date for half the world at five in the morning: a Seoul pass runs at 20:00 UTC the day before, and a frost that night counted as a night away.
`context.today` is supplied by the edge that already knows the timezone, because `Intl` is what turns an instant into a garden's own day and Hermes does not ship it everywhere; `apps/engine/src/pipeline/assemble.ts` reads it off `calendarDayIn` and every replay hands over the date it is walking.
`todaysForecast`, the frost night count, the shade-already-up check and both of a heat run's own dates all read it, and `apps/engine/src/notify/interrupt.ts` counts the same nights the same way, which is what stops the card and the push naming two different nights for one frost.
**The heat readers count the same way as of 29 August 2026, and `daysAhead` in that file is the one reading all four take.**
`offerHeatProtect`, `shadeDays` and `pushHeatProtect` counted off `context.at` until then, so a pass west of UTC read a day short: on a Chicago pass at five the instant is 10:00 UTC, a run two days out measured as one, and the card took the imminent band that wakes a gardener where the approaching one is right.
The lookahead turned a day early behind it, so a run four days out went out rather than being held, and `shadeDays` lost the closing day of the spell the cloth is asked to stand for.
`nightsUntil` delegates to that same function rather than restating it, because three copies of one calendar reading is three places for them to disagree about the same morning.
**No committed figure moved, and that is a property of the replay rather than a lucky result.**
Every walk in this repository steps at UTC midnight and hands that same day over as `today`, so `context.at` and `parseIsoDate(context.today)` are one instant in `replaySeason`, in `tools/simulate-season` and in `tools/simulate` alike, and only `apps/engine`, which runs at a real time of day, could ever read the two apart.
Measured on 29 August 2026 over the committed 2027 Minneapolis recording with a diligent gardener, on `minneapolis-greenhouse`, `minneapolis-nine-crop-greenhouse`, `minneapolis-direct-sown` and `minneapolis-raised-bed`, uncapped and at `thirty_minutes`: every report is byte-identical either side of the change.
`packages/task-engine/src/heat-run-day-on-the-garden-calendar.test.ts` is what holds it instead, because a season recording cannot: it puts the same forecast to a pass at five in the morning at six offsets from UTC-8 to UTC+14, and twelve of its twenty-four claims fail on the old reading.
**Every window rule reads the same frame as of 29 August 2026, and `passDay` in `packages/task-engine/src/context.ts` is that reading.**
The heat readers above were one instance of it and the sowing and hardening comparisons under `lastDayHasPassed` were another, and both were recorded as residuals rather than fixed, because each was moved on its own.
It is one decision instead now: `passDay(context)` is `parseIsoDate(context.today)`, and every rule in the generator that dates a window, counts a day or asks whether one has gone takes it in place of `context.at`.
The argument is that the engine's dates are labels rather than instants.
A forecast row, a frost band, a sowing window, a planting date and both ends of every task window are all a calendar day placed at its own UTC midnight, and `lastUsableDate` reads them back the same way, so the pass's own position has to be a label too or the comparison is between two different kinds of thing.
**It closed a production defect nobody had written down**, which is that `windowFor` opened every window in `apps/engine` at the pass instant: a window opened at five in the morning ended at five in the morning, so `lastUsableDate` named the day before the one the replay names for the same job, on every family with a window, in every garden.
Two readers of `context.at` are deliberately left and each says why where it is made.
`candidateId` stays on the UTC date of the instant, because that one is an identity rather than a reading of the calendar and re-keying it would mint a fresh candidate for every job in every live garden.
The greenhouse thermometer's own age stays on the instant too, in `readingIsDue` and `readingAgeHours`, because that is the gap between two real timestamps rather than a question about which day it is.
**Nothing that ships moved**, for the same reason the heat readers moved nothing, which is the paragraph above.
Re-measured on 29 August 2026 over the committed 2027 Minneapolis recording with a diligent gardener, on `minneapolis-greenhouse`, `minneapolis-nine-crop-greenhouse`, `minneapolis-direct-sown` and `minneapolis-raised-bed`, uncapped and at `thirty_minutes`: all eight reports are byte-identical either side of the change, every figure this file states still reads as stated, and `pnpm seed:check` reports no drift.
`packages/task-engine/src/window-day-on-the-garden-calendar.test.ts` is what holds it, at six offsets from UTC-8 to UTC+14 and without reading the machine's own zone: it asks for the evening frost card the defect swallowed, it asserts that every window a pass writes opens and closes on a day boundary whatever hour the pass ran at, and it walks a sowing window through its own closing day.
Twenty-nine of its forty-two claims fail on the old reading.

**The frost interrupt speaks on the night of the frost, and on no other night.**
`task_notifications` is keyed on the task and the channel, so `record_notification` grants one task's claim on this channel exactly once, and a frost task now spans every night of the warning rather than one: sending on the pass that raised it left the frost night itself silent, which is what `deliver.ts` exempts the channel from quiet hours for.
`INTERRUPT_ON_THE_NIGHT` in `apps/engine/src/notify/interrupt.ts` is that gate, and the early notice is not lost with it, because the card is on the day screen from the morning the task is raised.
**Whether it breaks through is a question about tonight's weather**, so `bandBreaksThrough` asks the forecast the pass planned against rather than reading the urgency frozen onto the card at mint time: a cold snap first seen at the elevated band and sharpening to high would otherwise have a forecast three days old decide whether the gardener is woken on the night the plants die.
It composes `frostUrgencyForBand` with `NOTIFICATION_POLICY.interruptUrgency`, which are the same two figures the generator reads, so which band earns the channel has one definition rather than a second threshold beside it.

**Which night that is has one reading, and it is the card's own window.**
`frostWindow` runs a frost window to the end of the frosty day, so the window's final day is the night, and `lastUsableDate` reads it back: `weather-supersession.ts` already decided what a fresher warning replaces by reading it, and since 29 August 2026 the push names its night by reading it too.
The push walked the forecast for its first protective row until then, with no lookahead and no window test in front of it, and that row is a fact about the weather rather than a statement about any card.
Where the two came apart the push named one night, stated that night's low over a headline about another, and spent that card's one claim doing it, so the night the card really was about went by in silence; a stale card standing beside a fresher protective row is exactly what a pass leaves behind when a supersession's replacement fails to land, which is what `supersessionsHonoured` chooses over filing nothing.
So the message claims only the cards about the night it names, where it claimed every open frost job in the space before.
**Whether the gardener can still act on that night is the same two calendar dates**, through `frostNightHasGone`, and it replaces a reading taken off `taskWindowState`: a frost window ends at the UTC end of the frosty day and a `trellis/forecast.changed` pass fires whenever the forecast moves, so west of UTC the garden's own frosty evening was already past that instant, every open frost card read as closed, and the one breakthrough this product has went unspent on the night the plants died.
`apps/engine/src/notify/one-night-for-the-card-and-the-push.test.ts` puts one forecast to an evening pass at six offsets from UTC-8 to UTC+14 and reads no machine zone; fourteen of its eighteen cases fail on the old reading.
Nothing the generator releases moved, because the generator was already on this reading: re-measured on 29 August 2026 over the committed 2027 Minneapolis recording, `minneapolis-greenhouse` at thirty minutes still reads 18 frost cards and 8 waterings, `minneapolis-direct-sown` still reads 15 frost cards and 130 pickings, and the two shared-week beds under `hour_plus` still read 366.
That last arm reads 343 since 12 September 2026, when the two sowing rules stopped both claiming one planting.

`docs/design-requests/2026-08-22-a-word-for-a-weather-job-past-its-window.md` holds the measurements, the seventh status the design system now publishes for a weather job past its window, and the six files the app changes once firstmate pushes the cards.

**A weather job keeps its word on the last day, reads inclusively before it, and a late card on the day always closed today.**
`deadlineKicker` tests the weather before either last-day shape, so a frost or heat card at nought slack says `Frost, last day for it` or `Heat, last day for it` rather than `Today is the last day`: the two last-day shapes carry no weather at all, and `component-status-line.html` is emphatic that a glyph may never be left carrying the difference between frost and heat.
While a day remains it says `Frost, up to Saturday`, which is an extension marked as one on the function that writes it and staged in `docs/design-requests/2026-08-22-a-weather-deadline-that-reads-inclusively.md`.
The system's own `{Weather} before {weekday}` names `lastUsableDate`, which is the last day the job can still be done and on a frost card is the night of the frost, so `Frost before Saturday` sat over a headline that then read `Cover the tomato on Saturday night`; the fact is right and the word `before` was wrong, because naming a later day than the frost is the worse of the two errors by a long way.
`daysPastSentence` answers `Still open, closed today` at nought days and counts days only from one.
That nought is the only case the day screen can reach, because `coversDay` keeps a card only while its window still touches the day being drawn, so a job whose window closed yesterday is gone by this morning; the counted shape is kept for a list of cards, which the app does not draw yet.
All three shapes were read off a replica of the card's own box on the pinned Roboto as well as counted, and the figures are in `apps/app/src/day/copy.ts` beside each one.

**A job whose act is one act over a bed speaks for a crop in a container, and never for one plant.**
`JOB_SUBJECT_BY_FAMILY` in `packages/domain/src/constants.ts` is the table and `packages/task-engine/src/subject.ts` is the rule, read forward by `generateCandidates` to group the plantings and backward by `validateCandidates` to decide whether a card is already open.
Four families answer `the_crop_in_the_container`: the heat interrupt, because the cloth is one sheet, and the three watering families, because the card states a depth of water over the container and the instruction under it says "give the bed about 1/2 in of water".
So nine sowings of one crop in one bed are one job, and two watering cards for one bed are not one card twice but a request for twice the water the record says the crop wants.
The crop is half the key and that is a fact about the curated data: radish bolts at 26.7 C, courgette sets no fruit at 32.2 C and bush bean drops its flowers at 35 C, and the watering depth comes off each crop's own `water_mm_per_week` at the stage it is standing on, so one card for a mixed bed would have to state figures no record stands behind.

**The frost interrupt is one grain coarser than any of them: `the_container`, whatever crop is standing in it.**
The sheet of fleece does not ask what is under it, and neither does the card: its four slots are the crop's name, the container's label, the night's frost probability and the night's low, so unlike heat and watering it states nothing curated about the crop at all.
The record is the trigger rather than the sentence, through `frost_tolerance_at_stage`.
So the card goes to the least frost-tolerant plant in the container that needs covering that night, read at the stage each is standing on, and it is that crop's own existing card rather than a merged one; a tie falls to the space's own planting order.
**The container and not the structure over it**, because a greenhouse is not a cover: plan section 6.6 says a greenhouse never suppresses a frost warning and `frost.protect.cover_greenhouse` tells the gardener the glass counts for very little on the night it matters.
A polytunnel over three beds is three sheets and three cards, and it is also the only boundary `container_label` can be filled from honestly.
Measured over the 2027 Minneapolis season with a diligent gardener on 21 August 2026: `minneapolis-greenhouse` went from 82 frost cards to 41, `minneapolis-nine-crop-greenhouse` from 120 to 40 and `minneapolis-direct-sown` from 108 to 41, all uncapped, and `minneapolis-raised-bed` did not move at all.
Every one of those four still reads the same on 25 August 2026, re-taken when the ledger learned to hear a retired card, and again on 29 August 2026, when the heat readers moved onto the garden's own day.
`WITHHOLDING_COST_BY_FAMILY` still says `the_plant_but_the_week_costs_more` for both interrupts, and the third answer in that type holds the re-measurement that kept it there.
Its capped arm was re-taken on 25 August 2026 and again on 29 August: at thirty minutes `minneapolis-direct-sown` still reads 15 frost cards and 130 pickings, and `minneapolis-greenhouse` still reads 8 waterings and now reads 18 frost cards where it read 19.
**That one figure moved and the heat readers are not what moved it**, because both arms of that change read 18 over the same recording: the run releases one `pot_on` card, which is the family that landed on 29 August, and taking potting on back out puts the nineteenth frost card back in its place at the same total of 165.
`minneapolis-nine-crop-greenhouse` moved on the same arm from 30 waterings to 16 with its 11 frost cards unchanged, and both steps are attributed.
The 30 is the 21 August baseline rather than a 25 August reading, because that fixture was not in the 25 August re-take.
`c86f16a` took it to 18, by giving the kale its insisted sowing: kale's window under cover shuts on 17 February and the fixture chooses it on 1 March, so before that commit its sowing was held on all 245 days of the run, and after it the plant grows and its 20 harvest cards displace 12 waterings under the five-a-week cap.
`6a41582` took it to 16, which is the two `pot_on` cards the same commit put into `minneapolis-greenhouse`.
Neither restates the paired measurement in `packages/domain/src/constants.ts`, because the exempt arm of it cannot be re-taken without flipping the table it settled.

**Frost needs no durable fact, and that is a property of its window rather than an oversight.**
`shade_up_until` exists because a heat card stands for a whole spell and the rule fires again inside it, so something has to outlive the answer on the two replay paths where an answered card stops suppressing at once.
A frost card's window is the one night it is about, so there is nothing to remember past the morning it was answered, which is also why `PUTS_SHADE_UP_BY_FAMILY` answers false for it.
Measured on the season simulator, which counts a card open only while it is unanswered: every committed garden gets exactly one frost card a morning and none beyond, on each of the budgets it was taken over.
There were three budgets on the day it was taken, and there are five since 5 September 2026, so it is a reading of three arms rather than of five.

**What decides whether a family groups is what its own card claims, not how alike two cards look.**
A card whose body names the container as the thing the act is done to is one job over that container; a card that names the container as an address for a plant is not.
That is why watering groups and harvesting does not, though both name a bed: `water.outdoor.dry_spell` says "about 1/2 in of water over the one raised bed" and `harvest.pick` says "the bush bean in the one raised bed is ready".
A harvest answer can also end a plant, and "that was the last of it" is a claim about one sowing, so a grouped harvest card would end a sowing the gardener never mentioned.
Two identical "Harvest the bush bean" cards on one morning are therefore left standing, and the fix for those is the succession chain rather than this table.

**Which plant a grouped job's answer is written to, and which plants read it back, are two different questions.**
The answer is written to the one plant the card named, and the engine reads it back across the whole group: `shadeStandingUntil` takes the furthest day and `lastWateredAcross` takes the most recent, both in `packages/task-engine`.
That is what lets a batch sown into the same bed a week later be covered by the cloth already up and wet from the watering already done, with nothing having had to reach forward and write to it.
Reading the named plant alone is what turned two identical watering cards on one morning into a watering card every morning the moment either half was grouped without the other.

**Frost is per night and heat is per spell, and the two windows say so.**
Fleece comes off at dawn, so a frost card is raised again for the next frosty night.
Shade cloth goes up before a hot run and stays up until the heat breaks, so one heat card stands for the whole spell: `HeatRun.lastHotDay` in `packages/task-engine/src/heat-run.ts` is where the spell ends, a cool day inside it does not end it, and the window runs to it under a ceiling of `FORECAST_HORIZON_DAYS` so it can never outlive the forecast behind it.

**What the shade is standing until is a fact on the garden, because the three replay paths disagree about what open means.**
`plantings.shade_up_until` is an until rather than an on, taken from the answered card's own last usable day, so nothing has to guess how long a cloth stays out.
The app keeps a released card open until its window shuts whether or not it was answered, but `tools/simulate-season` counts a card open only while it is unanswered and `apps/engine` reads tasks still at `released`, so on both of those an answered card stops suppressing the moment it is answered.
Measured on `minneapolis-raised-bed` on 21 August 2026: a diligent season asked for cover 78 times without the fact and 14 with it, the grouping and the window alone accounting for none of that difference.
The 14 still reads 14 on 25 August 2026 and again on 29 August; the 78 is the arm with the fact taken out and cannot be re-taken without removing it again, and neither the ledger change of the first day nor the heat readers' move onto the garden's own day on the second moved any reading anywhere, so the difference stands.
`packages/task-engine/src/shade.ts` is the fact and `apps/app/src/season/shaded.ts` is the phone's bridge to it.
Its database home is `plantings.shade_up_until`, written only through `set_planting_shade_up`; see "The database".

**Which crops face the night and which face the day are two different gates.**
`facesTheNight` in `packages/task-engine/src/generate.ts` is frost's, and `standsInTheForecast` is heat's and the outdoor watering rule's.
They differ over a greenhouse on purpose.
By day a closed house is hotter than outside by an amount nothing here can know, so no heat figure taken from the outdoor forecast can be stated about its interior, and `greenhouse.vent` speaks instead.
By dawn an unheated house sits close to outside, so a frost warning is as true under glass as it is over a bed, and a greenhouse never suppresses one.
Only a thermostatic set point above the forecast night silences it, which is the gardener's own claim about their own equipment rather than an inference from the structure.

**The greenhouse ceiling is derived from one published sentence, and the thermometer picks which end of it applies.**
Extension publishes a single band for how far a greenhouse runs above outside on a hot day, measured on a ventilated house; a closed one is strictly hotter, so both ends of that band are lower bounds and neither is an invented figure.
`VENTED_GREENHOUSE_MINIMUM_RISE_C` and `UNREAD_GREENHOUSE_MINIMUM_RISE_C` in `packages/domain/src/constants.ts` carry the citation.
A house with a thermometer takes the cautious end because the gardener can correct the engine; a house with nothing to read takes the other, which is how the product speaks earlier where it knows less without a second invented number.
`GREENHOUSE_SUNNY_DAY_FRACTION` is the one judgement rather than a citation, and it says so: it is the figure `pnpm simulate:season` exists to tune.
`sunshine_fraction` on a forecast day is what feeds it, derived at the edge from Open-Meteo's own `sunshine_duration` and `daylight_duration`, and it is nullable because a source that publishes neither must make the rule hold rather than guess.
A forecast that does not say how much sun is coming holds the task and says so; it never assumes a bright day.

**The units layer has no interval unit, so never render a temperature difference through it.**
`formatMeasurement` converts an absolute temperature, so handing it a rise of 5.6 C prints 42°F.
Nothing in the product needs to state a difference today: where one nearly appeared, in a held reason about a greenhouse, the fix was to state both absolute figures and leave the gain as a bound in words, which is what the honest-phrasing rules want anyway.
Adding an interval unit is the alternative, and it is a change to `packages/domain/src/units.ts` rather than a cast at a call site.

**A crop has two outdoor sowing windows, and only the first of them is curated.**
`outdoorSowWindows` in `packages/task-engine/src/dates.ts` is the whole rule, and `nextSowWindow` is what every caller asks.
The spring band is `sow_outdoor_weeks_relative_to_last_frost` exactly as curated, and the late window always ends on the last day a sowing still reaches picking before the cell's own first autumn frost.
**Where it opens is `sowing.succession_habit`, and that is the one thing about a sowing window this repository derives from a second curated field.**
`interval` opens it on the day the curated band shuts, so the season runs unbroken from the first sowing to the frost cutoff; `single_sowing` runs it back `WINDOW_BOUNDS_BY_FAMILY['sow.direct']` from that last day, which is the longest run the product ever offers one sowing over.
Until 20 August 2026 every crop took the second shape, and it left a dead stretch on every direct-sown crop between the two windows: 67 days for radish in Minneapolis and 54 for bush bean, on days the bean's own sources say to keep sowing.
The category error was reading a task-window bound as a season bound; `pushSowDirect` already clamps every sowing card to that same ceiling, so it was being applied twice and the second time it decided which days of the year a crop could be sown.
Neither shape may open before the curated band shuts, because that opening is the end of the field the sources do publish, and `late-sowing.test.ts` asserts the floor over the whole catalogue.
The reason the curated close does not refuse a late sowing is written on the records themselves: of the thirteen conflict notes on that field, eight call the closing the curator's own bound or a derivation, and the two that are published figures after #196, bush bean and sweet corn, both end by saying that what this field never states is when the season closes.
Radish adds that the soil temperature gate in the same group is the check that actually protects a summer sowing.
Read as a refusal it left a garden started in August with nothing to sow at all, which the captain settled on 13 August 2026.
`packages/task-engine/src/late-sowing.test.ts` pins every date in it.

**A plan reaches as far as the words on it, which is the season and not the forecast.**
`planningDays` in `packages/task-engine/src/replay.ts` walks from the first day of the forecast to the median first autumn frost, and never stops short of the forecast.
That last day is not a choice: `growing_season_days` is counted between the two median frost dates, so the sheet's "nine more growing weeks" and the last day a plan reaches are two readings of one pair of numbers.
Inside the forecast horizon nothing changed: each day still takes the slice a forecast issued that morning would have held, and `forecastFrom` hands a day past the recording an empty forecast rather than stale weather, so a rule that needs weather holds and a rule that needs only the calendar goes ahead.
Those later days are estimates and they move; the design system has not drawn a mark for where the estimate begins, and `docs/design-requests/2026-08-13-a-first-season-out-of-season.md` stages it.

**A plan starts at the first day of the weather it was handed, so a rebuild the weather cannot carry is refused rather than carried out.**
`planningDays` reaches forward from that first row and answers with nothing at all where there is no row, which is honest about a forecast and useless as a plan: a rebuild asked for on a day every stored row is behind replaces the gardener's whole season with one that reaches nothing, and the day screen goes on drawing cards carried forward from earlier days by `coversDay`, so the surface looks ordinary while the plan behind it has gone.
Measured on the committed season on 29 August 2026: 58 planned days became 9, and none of the 9 was at or after the day of the rebuild.
`forecastCarriesARebuild` in `apps/app/src/season/replan.ts` is the one asking and `rebuiltSeason` is where it is asked, so the refusal is a property of the rebuild rather than a rule every door has to remember: ten of the callers in `use-season.tsx` already asked `forecastStillReaches` first and three fetch weather of their own, and `forecastStillReaches` now reads that same function instead of spelling the comparison a second time.
It is two calendar days compared as the labels they are, so it reads no clock and answers alike on a phone standing anywhere.
**A refused rebuild keeps the garden and keeps the plan.**
What the gardener stated is a fact about their garden and survives whatever else is true, so the bed they described, the plant they chose and the crop records the garden now names are all written; the plan is the half that cannot be rebuilt, so it stands exactly as it was and the next fresh forecast rebuilds around it, which is the sentence `withStocked`, `withRemoved` and `rebuiltAround` each already say in their own words.
The forecast is left alone too, because the stored one is what dates the stale-weather band and replacing it with weather further behind would make that band say something less true.
**Nothing new is said about it**, and that is the point rather than a gap: the season keeps the weather it had, so `lastForecastDateBy` still names a day and the quiet strip already writes "I have not been able to check your weather since", which is the design system's own sentence for exactly this state.
A second one from the rebuild would be the product explaining itself twice, which is what `useForecastRefresh` already says about a fetch that failed.
`apps/app/src/season/rebuild-past-the-forecast.test.ts` holds all of it, including the two zones.

**The crop shortlist offers only what can still be sown this year, says when each row can next be sown, and the bar agrees with both.**
`sowingWindowMet` in `apps/app/src/onboarding/conditions.ts` is the last condition `struggleFor` reads, deliberately: every condition above it is a fact about the place and stays true tomorrow, and this one is a fact about today.
A row still ahead of its window is not narrowed out, per the captain's decision of 20 August 2026 against finding 5 of the fifth walkthrough: hiding it would take away a crop somebody may want to plan for and would make the shortlist quieter the later in the year a gardener joins, so the row says the day instead.
`shortlistOpensOn` and `seasonSpanFor` in `apps/app/src/onboarding/span.ts` both take the day rather than the year, so the month the sentence names and the place each bar sits are the same answer.
A shortlist emptied by the calendar says a different sentence from one emptied by the catalogue: `offeredNothingBecause` is what tells them apart, and both sentences are extensions staged in the design request above.

**A crop has two sowing windows and the catalogue decides whether it has the second.**
The curated band opens on the offset every extension service publishes and closes on a bound eight of the thirteen conflict notes on that field call the curator's own or a derivation, so a garden set up in August had nothing to sow.
`sowing.late_sowing_habit` is the answer to that, on every record: `counted_back_from_frost` on the twenty crops a source dates against the autumn frost, `none` on the nine that either are never sown outdoors or were left out of all three fall gardening publications, and `not_curated` on six ornamental annuals, where `outdoorSowWindows` in `packages/task-engine/src/dates.ts` still derives one and says so.
The derivation goes the day the last of those six is curated.

**The flower publications that enumerate a fall sowing enumerate the wrong sowing, and that is why six records are still uncurated.**
Iowa State's cool season annuals, the marked entries on Clemson's annuals sheet and Georgia's Bulletin 954 all list a fall sowing of hardy and half hardy annuals that overwinters or holds the shoulder season, which is the opposite of the pre-frost sowing this field holds.
So calendula, nasturtium and sweet pea are named by those lists and still cannot be answered, and cosmos, marigold and zinnia are absent from lists that never covered a tender annual in the first place.
Sunflower is the one that came out, on Missouri's staggered sowings and Mississippi State's "Count backward 60 days from the first frost date".
Each of the six records carries the full reading in its own `late_sowing_habit` conflict note; do not re-run that search without reading them first.
The late window's own dating is the rule Iowa State publishes, which is the record's `days_to_maturity` counted back from the first autumn frost the crop's frost tolerance selects, so no figure is restated that can be read.
Its opening is floored at the day the curated band shut, and `late-sowing.test.ts` asserts that over the whole catalogue.
A late sowing cites `sowing.late_sowing_habit`, `sowing.succession_habit` and `sowing.days_to_maturity` in its justification and the curated band cites none of them, so a record that marks any one of them low is silent about a late sowing and keeps its spring one.
`apps/app/src/onboarding/shortlist.ts` reads the same windows through `sowingOutlookFor`, because a crop the shortlist offers has to be a crop a sowing task would be built for.

**Succession follows the confirmations, and stops before the frost.**
Every crop record answers `sowing.succession_habit`, and `single_sowing` is a curated claim rather than a field left blank.
The chain is counted from the day the gardener actually sowed, read off the plantings, so a late sowing moves every sowing after it and an unconfirmed one is never followed.
**Answering the card sows the batch**, which is `spaceAfterSuccessionSowing` in `packages/task-engine/src/batch.ts`: a second planting in the same container, carrying the row it follows because no curated record can say how many plants a gardener sowed, and named after the day the card fell due so reading the answer twice sows one batch.
It moves the anchor, which is the whole point; until 20 August 2026 nothing was written and the card's own figure climbed to a hundred and twenty-nine days.
Its batch is on the device and the account is not told about it, because `publishPlantings` is reached from the add-a-plant screen and from nowhere else.
It stops at the earlier of the last day the record lets the crop be sown outdoors at all and the last sowing that still matures before the first autumn frost, taken from `context.climate`, which is the cell the terrain guard has already moved.
The first of those two is `lastOutdoorSowingDay`, so a chain reads the same windows a first sowing does; bounding it on the curated band instead stopped every chain in the catalogue months early, which is the other half of what 20 August 2026 fixed.
`sow.succession` sits at urgency 2 and runs last in the rule list, so the volume cap drops it before anything with a deadline.

**When a crop may be sown late is the record's claim, and each claim is dated from a different figure.**
`sowing.late_sowing_habit` carries it, `lastLateSowing` in `packages/task-engine/src/dates.ts` is the one place it becomes a date, and `SowWindow.dating` is what every other reader branches on.
`counted_back_from_frost` is a sowing meant to be picked in the year it goes in, so it is dated by the record's days to maturity counted back from the first autumn frost.
`overwinters_from_autumn_sowing` is a sowing meant to stand through the winter, so what it races is emergence rather than maturity and it is dated by the record's germination period instead; sweet pea is the first record to answer it.
`none` states there is no late sowing and `not_curated` keeps the derivation visible.
A rule cites the fields it used, so the two habits cite different paths in `packages/task-engine/src/sowing-confidence.ts`, which is why a record marking one figure low silences one late window and not the other.

**A crop can begin at a seed or at a bought plant, and the beginning is a property of the planting.**
`plantings.source` says which, and `seedling` means somebody else raised it: no sowing task at either end, an `acquire` task for the plants themselves, and a stage spine that starts at `seedling`.
`isUnderCover` in `packages/task-engine/src/generate.ts` is the single reader of "not planted out yet", derived from the record's own spine rather than from the stage name, and three weather rules consult it: rain does not land on a tray indoors and a frost does not reach one.
`wasRaisedUnderCover` is the half without the spine in it, and it lives in `stage.ts` because three rules ask it: `isUnderCover` asks it second, `ruleHardenOff` asks it alone, because a run of daily cards is for a plant that has been raised somewhere sheltered whatever its record says about planting out, and `standingOn` asks it to choose which of a stage's two entry conditions this plant is waiting on.
`transplant` is what moves a planting into the ground, and it waits for the hardening-off run as well as for the frost date.

**How a crop is started is a recommendation the product makes and the gardener settles.**
The captain settled it on 25 August 2026, section 11 of `data/trellis-captain-decisions/2026-08-24-mvp-scope-and-garden-spaces.md`.
Three routes and there is no fourth: `under_cover` is a tray on a bench, `where_it_grows` is the seed going straight into its final position, and `bought_plants` is a young plant somebody else raised.
`packages/task-engine/src/starting.ts` is the judgement and it holds no words: `startingRoutesFor` answers an offer per route carrying the day it opens, the day it shuts and whether the ground is warm enough today, then names one of them and says why.
It reads the crop's own curated record, the guarded climate cell and the day, and nothing else.
Both sowing routes are dated by `sowingWaysFor`, which is what the shortlist and the sowing rules already read, and the bought plant is dated by the two figures `canBeBoughtAsPlants` already requires, so no window is derived twice.
A route the product cannot date is refused by name rather than offered with a guess, and `plannableRouteCount` is what decides whether there is a question worth asking at all.

**Before it, the product decided the route and never said so.**
`sourceForPick` read how the crop was reached on the plant list, so a crop taken off the shortlist was a seed and one taken through "Grow it anyway" behind a closed window was a bought plant.
`raisedUnderCoverFor` then read the crop record, which settles it for nineteen of the thirty-five records and cannot for the other sixteen, and those sixteen were written with `plantings.raised_under_cover` absent and settled months later by whichever of the two sowing jobs the gardener happened to answer first.

**It needed no migration and no new column, because the three routes are exactly two columns that already exist.**
`BEGINNING_BY_ROUTE` in `apps/app/src/onboarding/route.ts` is a total `Record<StartingRoute, PlantingBeginning>` over `plantings.source` and `plantings.raised_under_cover`, so a fourth route fails to compile rather than falling through.
`sourceForPick` and `raisedUnderCoverFor` each take the answer and fall back to exactly what they did before where none was given, which is what keeps a garden written before this readable.
The answer travels by the paths those two columns already take: `create_garden` and `add_planting` for a garden being described, and `set_planting_raised_under_cover` for a correction.

**The reason is four kinds, and the forecast is deliberately not one of them.**
`it_starts_sooner` names both days, `fewer_steps` settles a tie, `it_is_how_this_crop_is_sown` is a crop with one sowing, and `no_sowing_left` names the day the last one shut.
Measured over all thirty-five records and every day of 2027 in Minneapolis: the two seed routes are never both open on one day, because the window under cover is counted back from the last spring frost and the window outdoors is counted forward from it, so a recommendation that turned on today's soil could never fire.
The forecast is read all the same and states itself as `RouteOffer.warmEnoughToday`, which the screen says out loud over the answers, because a gardener choosing the bed on a cold morning has to hear that the seed will wait before they choose rather than finding a card that never arrives.
That is why the soil sentence is drawn whichever route is recommended, and why setting up never draws it: there is no forecast until the garden exists.

**The question is asked inside the shortlist's own step and never as a step of its own.**
`'Route'` sits in that row of `STEPS`, beside `Plants` and `Shortlist`, so `totalSteps` does not move and no kicker on any screen renumbers; adding a step instead would change the number a gardener was promised on the first screen according to what they later ticked.
It is drawn once per crop the product could plan more than one way, and a garden of radish and lettuce skips it whole.
`routesAfterPicks` in `apps/app/src/onboarding/route.ts` recomputes the set on every tick and carries a standing answer across, so unticking a crop takes its question away and re-ticking it asks again.
`flow.ts` stays pure over the answers: the routes live in `OnboardingAnswers`, the reducer computes them with the day riding on the action, and the flow reads only how many there are.
Adding a plant to a bed that already exists asks the same question through the same module, after the shortlist and before the write.

**The last route question is the one screen in either flow whose choices mark without moving on.**
A choice is its own way forward everywhere else in setting up, and on the flow's last screen there is nowhere forward to go, so the mark is the whole of the press and `RouteFoot` in `apps/app/src/screens/onboarding-screen.tsx` carries the control that plants the garden.
That is the rule `QuestionFoot` already states about the counting panel, said about a different screen for the same reason.
`docs/design-requests/2026-08-25-how-a-crop-is-started.md` stages every string and both shape decisions, because the design system draws none of this.

**Potting on is carried now, and it names no container size because no curated field publishes one.**
`pot_on` had been a declared task family with no template at all, so `generateCandidates` could never produce one card for it: a gardener raising a cherry tomato under cover was told to sow it, asked what it looked like, told to harden it off and told to plant it out, and never once told to move it out of the tray it had outgrown.
`pot_on.into_a_bigger_pot` is that template and `rulePotOn` in `packages/task-engine/src/generate.ts` raises it, dated from the stage's own `actions`, which is the same curated signal `thin` and `support` are dated from; thirteen records ask for it.
The one container figure a record publishes is `suitability.container_volume_min_l`, which is the smallest container the crop is grown to harvest in rather than the pot a seedling steps through on the way there, so the card states no size and the instruction states the test a gardener can apply instead, which is the root ball.
It is `once_per_planting` in `REPEAT_BY_FAMILY`, so answering it stops it coming back, and it is `true` in `MOVES_THE_PLANT_BY_FAMILY`, so the gardener chooses the destination from their own containers through the control that family already draws.

**Two answers make a planting `active`, one per beginning, and both happen on the device.**
`planting_status` has two halves: `planned` is a crop chosen with nothing in the ground, which is the state a `sow.direct` or `sow.indoor` job is generated for, and `active` is growing, which is the state the other fourteen rules are generated for.
`apps/app/src/season/sown.ts` is the join, `season/use-sown.ts` is the wiring, and `SownPlantings` in `app.tsx` is where it is mounted, inside the season and below the answer log because it reads both.
It is derived from the answer log rather than accumulated, so replaying the log reaches the same garden and nothing has to remember that it ran.
The stage a sowing enters is read off the crop record's own `entry_condition` and never moved by arithmetic; `stageEnteredByCompleting` in the engine's stage machine is the shared reader for that, so the bridge and the walk cannot disagree about what a completed job means.
The move itself is `plantingAfterSowing` in that same file, because the season simulator folds the same answer into the same garden and two folds would be two answers to what sowing means.
It reaches the account through `set_planting_sown` in `0023_a_seed_in_the_ground.sql`, carried by the garden edits publisher rather than by the answer outbox; see "A completion cannot travel as a task status" above.

**Getting the plants is the other one, because a bought plant is offered no sowing job at all.**
Both sowing rules are gated on `planting.source === 'seed'`, so nothing the sowing bridge does can reach a plant somebody else raised: before 22 August 2026 a bought courgette was handed its acquisition card, the gardener answered it, and the plant sat `planned` for 223 days with no card, no held reason and no rejection anywhere to say why.
The family's own dates already said the answer: `plantNeeds` in `acquire.ts` dates the job so the plants are home by the day the hardening-off run opens, and `FAMILIES_FUNDED_BY_SUPPLY` says a bought plant pays for `harden_off` and `transplant`, both of which are gated on `active`.
So `plantingAfterAcquiring` in `packages/task-engine/src/supply.ts` is the move and `season/stocked.ts` is the device's fold, in the same pass that writes the supply mark, because one answer is one fold and one rebuild.
The stage is left exactly where `startingStageFor` parked it and only the status and the two dates cross, because sowing and germination have already happened to a bought plant.
`stillToSay` in that fold is why a mark that already stands does not shut the route: a garden carrying the mark with the plant still chosen is one an older build wrote, and refusing it would leave that gardener holding plants the product never mentions again.
`tools/simulate-season/src/a-bought-plant.test.ts` and `apps/app/src/season/bought.test.ts` are the two walks, one per fold.

**A planting can end, and three different authors write the ending.**
`packages/task-engine/src/end.ts` holds all three and `settledSpace` is the one seam every day-walker goes through: the plan in `replaySeason`, the season simulator, and the phone's own `season/grown.ts`.
**The crop record ends the plants one picking takes**, read off `harvest.harvest_method` through `harvestTakesTheWholePlant`, which is the whole of that decision: `single_cut`, `lift_whole` and `dig` finish the plant and the other two do not, and there is no list of crop slugs anywhere in the product.
**The gardener ends the rest**, through "That was the last of it" beside Done on a harvest card; `apps/app/src/day/last-of-it.ts` decides which cards carry it and it is a flag on the completion rather than a fifth kind of answer, so one path files both.
**The first autumn frost ends a tender crop standing where the night reaches it**, at `endOfTheGrowingSeason`, which is the median rather than the tenth percentile `dateOfFirstAutumnFrost` takes: planning ahead of a frost and recording that one arrived are different questions, and `replaySeason` walks its plan to the same day.
A plant that reached its harvest stage ends `harvested` and one that never produced ends `failed`; `removed` is granted by `0029_a_planting_can_end.sql` and written by nothing, because the harvest card is the only place a plant can be ended from and a gardener standing at one has harvested rather than pulled.
Every ending guards on `status === 'active'`, so replaying a whole answer log ends nothing twice.
**The frost that ends a plant is the one of its own season, read off `started_on` and never off the day being asked about.**
`seasonYearOf` in `end.ts` is that reading, and the whole product depends on it because nothing stores an ending: `withGrowth` in `apps/app/src/season/grown.ts` recomputes it on every device day.
Taking the year from the day asked about instead brought a dead plant back to life every 1 January, measured on 22 August 2026: a basil harvested on 2027-11-05 was `active` again on 2028-06-15, so a gardener coming back in the spring met a plant the app believed was standing at its harvest stage and was asked to water it, pick it and pinch it out.
The dead zone ran from 1 January to that year's first autumn frost, which is the whole of the spring anybody comes back in, and it was invisible in daily use because a plant ended in October is only ever asked about later in the same year.
Frost dates are a day of the year in the northern hemisphere, which `packages/climate` states outright, so a season and a calendar year are one span here.

**An ending is a fact about a day, so it is read at the frost day and never at the day being asked about.**
A plant killed by the first autumn frost died at the stage it had reached that night, and walking it on past its own death to decide what it died as is incoherent.
`plantingAfterAutumn` therefore walks the plant to the frost day and reads everything the ending turns on there: the frost tolerance at that stage, whether it was still under cover, and which of the two terminal statuses is written.
`settledSpace` asks the ending first and grows only what survived it, because `standingOn` walks forward alone and a plant already walked to the day being asked about can never be walked back; that is also why the per-space fold `advancedSpace` is gone, since walking every plant in a space to one day is the assumption an ending removes.
Until 25 August 2026 the two halves were wrong in opposite directions and each showed on a different plant: `settledSpace` walked the plant to the day being asked about and read the ending off a stage it reached after it was dead, and `plantingAfterAutumn` on its own walked it nowhere at all and read the ending off whatever stage the caller was storing.
So on 14 November 2027 one basil was `failed` at `vegetative` to the rule and `harvested` at `harvest` to the fold around it, and a second basil was the same pair the other way about.
`endingsOf` in `apps/app/src/diary/book.ts` files its "nothing came of it" entry off that status and nothing stores an ending, so an entry a gardener read in October was silently gone by the spring, and a record that appears and disappears depending on when it is opened is not a record.

**Basil is the only curated record whose picking stage is entered by time alone**, so it is the only crop whose ending can change status after the plant is dead: every other harvest stage waits on somebody looking or on a job being answered, and nobody answers anything for a plant the frost has taken.
The stage such a plant is recorded at moves on 25 of the 35 records, which is the wider half and is what the Garden tab draws.
Two records do vary their frost tolerance by stage, `broccoli.yaml` and `cabbage.yaml`, and both go from `half_hardy` to `hardy`, so no record in the catalogue crosses the boundary `KILLED_BY_THE_FIRST_AUTUMN_FROST` is drawn at.
Reading the tolerance at the frost day therefore cannot yet change whether a plant ends at all, only what it ends as and where it is left standing; the day a record is curated that crosses that boundary, it will.

**The season simulator never had that fault, and which walker jumps is what decides.**
It folds its garden forward a day at a time from before the frost, so it always met that day in its proper place; the phone opened after a winter away and the plan rebuilt on the morning the gardener came back are the two readings that jump.
A plan is the second of those rather than the first: `replaySeason` walks to the end of its own growing season, so an ordinary season stops on the frost day itself, and it meets a plant whose season has already stopped only on a rebuild.
Nothing a plan emits distinguishes the two endings, because both are terminal and no rule reads a terminal planting, so what the walkers are held to is the garden they reach rather than the days they release; `tools/simulate-season/src/an-ending-is-a-fact-about-a-day.test.ts` measures the walk against the jump over a whole recorded season.

**A fourth author asks, because a crop picked again and again has no ending anything can work out.**
`packages/task-engine/src/finished.ts` is that judgement, `voice-is-it-finished.html` is the card and the captain settled it on 24 August 2026.
It exists because two radish sowings from April 2027 were still `active` in April 2028, still being handed watering, ready-check and heat cards every morning of both seasons: a radish is `lift_whole`, so its ending is an answer nobody gave, and it is `hardy` at every stage, so the frost that ends a tomato never reaches it.
`finished.test.ts` walks that garden.
**Two triggers and either one is enough**: a run of three picking jobs answered _I did not_, which is `EMPTY_HANDED_PICKINGS_BEFORE_ASKING` and is the captain's own number counted by answers rather than by elapsed time, and the crop's published picking period running out.
The second fires on bush bean, pea and sweetcorn alone, because thirty-two of the thirty-five curated records mark `harvest.harvest_window_days` low and a date derived from a low figure is exactly what the confidence gate refuses; every other crop reaches the question through the run.
The plant has to be standing where its own record says there is something to pick, so a seedling that never came up is never asked about: that plant failed, and the frost and the diary's second voice already have it.
**The answer is a status and never a removal.** A gardener who leaves a bolted crop standing for the seed says yes to _is it finished_ and no to _shall I take it out_, and both answers are right, so `plantingAfterFinished` writes `harvested` or `failed` and taking the plant out is the confirmation surface's own act afterwards.
`apps/app/src/day/finished.ts` is the two things a screen has to know, and `screens/is-it-finished-walkthrough.test.tsx` walks the morning.
**A crop that carries over between seasons is asked nothing and ended by nothing.**
`CARRIES_OVER_BY_LIFECYCLE` is exhaustive over `Lifecycle` and is the one reader of that field in the engine; it gates both this question and the first autumn frost, because two readings of one fact would let the product end a rhubarb in October and ask whether it was finished in the same breath.
Nothing in the catalogue carries over today, so the spring _Did it come back?_ the card draws is dormant and must not be inferred.

**Two columns carry it, and the settled figure travels rather than the press.**
`plantings.empty_handed_pickings` and `plantings.still_picking_said_on`, added by `0038_when_a_crop_is_finished.sql` and written through `set_planting_empty_handed_pickings` and `set_planting_still_picking`.
The run is a count the device folds out of the whole answer log rather than an increment, for the reason the hardening-off count is one: `useNewAnswers` re-reads the log on every new log object, so an increment would double.
The day is one date moving one way and it clears the run in the same statement, because a gardener who has said a crop is still going has answered the calendar.
`apps/app/src/season/picking.ts` is the fold, `use-picking.ts` the wiring, `PickingAnswered` in `app.tsx` where it is mounted, and `repickedSeason` the rebuild; both fields reach the account as ordinary garden edits.

**The spine is walked by `packages/task-engine/src/stage.ts`, and it advances on what is known rather than on what is likely.**
`standingOn(crop, planting, on)` walks a crop's `stages` from where the planting stands, and `advancedPlanting` is the same answer as a planting.
Three of the six entry-condition kinds are used by the catalogue: `task_completed`, `elapsed_days` and `user_observation`.
Only `elapsed_days` needs nobody, so only it moves a planting inside `standingOn`; the other two are named by `waitingOn` rather than filled in, and each has a reader of its own that takes the gardener's answer as an argument.
`plantingAfterObservation` in `observe.ts` is the reader for a look and `plantingAfterCompletedTask` in `stage.ts` is the reader for a finished job, and both guard on the plant's own position so a whole answer log can be replayed without moving anything twice.
`typical_duration_days` sits on every stage and would make a plausible substitute, and using it would be the product claiming a plant had germinated because the average one would have.
The three kinds no record uses are answered `no_reader` for the same reason: arithmetic written against no real spine could not be checked against one.

**A stage may carry two conditions, and which one a plant is waiting on is a fact about the planting.**
`entry_condition_direct_sown` beside `entry_condition` is what enters a stage for a plant sown where it will grow, and `wasRaisedUnderCover` in `stage.ts` is what chooses between them.
Basil, broccoli, cabbage and cauliflower are the only four records that need it and the linter's `direct-sown-route` rule is why: a record that publishes `direct_sow` and gates a stage on a completed `transplant` has to carry the second condition, because a plant standing where it was sown is never offered that job and would stand at the stage before it for the whole season.
It is a second condition rather than a second spine because one stage of five differs, and the durations, the water, the frost tolerance and the actions are facts about the plant rather than about how it was started.
The same rule refuses a second condition on a crop that cannot be sown in place, and one that is itself a `transplant`.
No migration goes with it: `crop_stages` carries no entry condition at all, so the whole of a spine reaches the database inside `crops.document`.

Two callers apply it and they apply it to different things.
`replaySeason` grows each planting as it walks the days, so a plan reaches the work a later stage asks for instead of freezing every plant at the stage it held on the first morning.
`apps/app/src/season/grown.ts`, wired by `season/use-growth.ts` and mounted as `GrowingPlants` in `app.tsx`, moves the stored planting as real days pass, which is what the Garden tab draws and where the next rebuild starts counting from.
The device half deliberately does not rebuild the plan, because the engine already planned the advance.

**A `user_observation` gate is asked as a job, and answering it is the only thing that moves a plant past its first stage.**
Every one of the 35 records gates its second stage on one, and all 36 of the catalogue's `elapsed_days` gates sit at position three or later, so until 20 August 2026 no planting could reach any stage past its first and sixteen of the nineteen rules never fired.
`voice-confirmation.html` rules its own card out for the asking: a question that needs the gardener to walk outside and look "is a task with a window like any other task, and it is scheduled rather than asked".
So it is a job in the `observe.confirm` family rather than a prompt, decided in `packages/task-engine/src/observe.ts` and bridged back by `apps/app/src/season/observed.ts`, wired by `season/use-observed.ts` and mounted as `ObservedPlantings` in `app.tsx`.
`docs/design-requests/2026-08-20-asking-what-the-plant-looks-like.md` is the analysis behind it.

**A `task_completed` gate on a plant that is already growing is read by `apps/app/src/season/worked.ts`.**
Which family may move a stage is the crop record's own business and there is no list of movers anywhere: a stage carrying `entry_condition: { kind: task_completed, family: X }` is the record saying that finishing a job of family X enters it.
Nine of the thirty-five records name `transplant` there, so aubergine, basil, broccoli, cabbage, cauliflower, celosia, cherry tomato, kale and sweet pepper had the planting-out job released every morning of its window, answered every morning, and stood at `seedling` until the season ended.
The same fold counts a day of the hardening-off run, because both are a finished job changing the plant rather than the ledger; `season/use-worked.ts` is the wiring and `WorkedPlantings` in `app.tsx` is where it is mounted.
It guards on `status === 'active'`, which is exactly the set `season/sown.ts` does not touch, so the sowing bridge and this cannot both fire on one answer.
Nothing follows a confirmation's `subject_task_id`: answering a confirmation Done means the job underneath it did **not** happen, and reading it as a finished job would invert the answer.
Neither field reaches the account yet; see "Hardening off" below and `packages/db/src/garden.ts` for the two columns that are missing.

**The question is the crop record's own, and nothing writes a second one.**
`waitingOn` carries the curated prompt with it and the template's `card_body` is `{observation}` whole, because only 6 of the 125 prompts fit the 48 character headline cap and the median is 66.
The headline is one short imperative per stage, in `STAGE_OBSERVATION_HEADLINES` in `packages/task-engine/src/templates.ts`, because every other card in the catalogue heads itself with the job and the job here is to go and look.
One question per space per morning, longest wait first: a bed of four crops germinating in one week would otherwise fill the whole four-card day with looking.
It sits at urgency 3 rather than the family's own 2, and `OBSERVATION_URGENCY` in `generate.ts` carries the measurement that settled it: at 2 it lost the per-space daily cap to a watering job on every day of the seeded season and was never released once.

**"Not yet" is a fourth answer, not a deferral and not a refusal.**
`declined` says the job will not happen and `not-today` is scoped to one day, and neither is true of a gardener who looked carefully and the shoots are simply not up.
`not-yet` in `apps/app/src/record/answers.ts` settles the card without closing the question: it files nothing in the diary, writes nothing to the account, leaves the plant where it was, and the engine asks again when the window runs out.
Two degrees rather than the three the design system allows, because the middle one has nowhere to be filed: a planting stands on one stage and cannot stand on two.
The stage an answer moves a plant to is read off the template that asked, through `stageObservedBy`, never off the answer.

**`planting_stage_events` is the plant's history: one row for each stage it reached, saying which stage it came from, which it reached, who said so and on what day it happened.**
`0026_what_a_plant_looks_like.sql` decides that, which `0022` and `0023` both deliberately refused to do, and three refusals follow from it and are written into the file.
It is a log of arrivals and never of observations, so a "not yet" writes no row at all.
It records the day the gardener looked and not the moment we heard, because every `elapsed_days` gate after that stage counts from there.
It carries no evidence, so `evidence` stays null until there is somewhere to keep a photograph.
`advance_planting_stage` is the only write path, forward-only by the ordered `stage_key` enum, which refuses a perennial's second year and says so; the comparison becomes `crop_stages.ordinal` within `year_index` when perennials arrive after v1.
The table is still unreadable by `authenticated`, because the reader that would need it is the diary's first-of-the-year badge and that does not exist yet.

**Where a seed went is a fact about the planting, and `plantings.raised_under_cover` is where it is kept.**
`isUnderCover` reads the planting's own `raised_under_cover` on every stage up to and including the one a plant waits at, falling back to `plantings.source` and then to `sowing.propagation_methods` where nothing has said: a plant somebody else raised came from under cover whatever its record says about sowing it.
The waiting stage was exempt from that until 20 August 2026 and answered true whatever the planting said, which was this function's whole definition before the field existed.
That is what offered hardening off and planting out to a basil that had been growing where it stood since May, and what stopped the rain landing on it and the frost reaching it.
Absent is a genuine third answer and means nobody has said: every row written before `0024_how_a_planting_was_started.sql` carries it, and the fallback is exactly the reading each of them had.
Both flows that create a planting fill it in from the gardener's own answer, and fall back to `raisedUnderCoverFor` in `apps/app/src/onboarding/space.ts` where none was given; see "How a crop is started" above.
**Sixteen records name both routes and the record settles none of them**, which is four more than the four this line named until 25 August 2026: twelve joined on 21 August 2026, when finding 1 of MVP walkthrough 7 gave every record that raises a plant under cover a stage entered by a completed planting-out job, and each of those twelve publishes a direct sowing beside the tray.
`space.test.ts` derives that list from the catalogue rather than restating it, so a curated record that gains or loses a method fails there.
Until 25 August 2026 the sixteen were left unanswered at creation and settled months later by whichever of the two sowing jobs was answered first, in `apps/app/src/season/sown.ts`; that fold is still there and still settles a garden written before the question existed.
Basil, broccoli, cabbage and cauliflower are the reason `entry_condition_direct_sown` exists: until 20 August 2026 their spines described the raised route only, so a plant sown in place stood at `seedling` all season, watered at the seedling rate, never protected and never picked.
It reaches the account through `set_planting_raised_under_cover` and the garden edits outbox, so a reinstall does not put the tray back out in the frost.

**The seeded fixture is a bad witness for anything about the planting lifecycle.**
Three of its four plantings are hand-written `active`, which is why two reviews passed over a defect that emptied every real gardener's Garden tab.
Prove a lifecycle claim on a garden built the way onboarding builds one, where every planting starts `planned`; `chosenGarden()` in `apps/app/src/season/season.test-helper.ts` is that garden.
It is a bad witness for planting out for a second reason: it opens in the middle of August on plants already at `fruiting` and `vegetative`, so it offers no planting-out job and no day of a hardening-off run at all.
`raisedGarden(daysDone)` beside it is the same garden with its two transplanted crops standing where a plant raised under cover stands.

**Hardening off is a run of daily cards, derived and counted from what the gardener confirmed.**
The length is the crop record's own `sowing.hardening_off_days`; the shape is derived in `packages/task-engine/src/hardening.ts` from five figures in `packages/domain/src/constants.ts`, each read off published extension guidance and cited there.
On the fourteen days every transplanted record states it is one hour on day one climbing an hour a day, the plants out of shelter and into open sun on days 10 to 12, and out overnight on days 13 and 14.
The run is counted backwards from the frost-guarded planting-out date, so in mountain terrain it moves with the widened margin; `tools/simulate/src/frost-guarded-scheduling.test.ts` is where that composition is proved, because it is the only place that depends on both packages.
A missed day is never skipped: `hardening_off_days_done` on the planting is the count, the window is exactly one day, and the card states the projected planting-out date, so three days lost move the plants three days later and no more.
Nothing wrote that count until 20 August 2026, so day one was offered every morning of the window and the planting-out job behind it was held all summer; `plantingAfterHardeningDay` in the engine is the write and `apps/app/src/season/worked.ts` is what calls it, onto every plant in the group rather than onto the one the card names.
It counts one day per day and only forward, so a replayed log lands where a morning at a time lands.
Neither `hardening_off_days_done` nor `last_hardened_off_on` has a column, which `packages/db/src/garden.ts` says in full, so a run restarts after a reinstall.
One card per crop per space, spoken for by the least advanced planting, and `harden_off` sits at urgency 2 so a fortnight of small daily jobs never displaces a frost or a closing window.

**A plant raised under cover has to reach the ground, and the record is what says so.**
`sow_indoor_transplant` is the tray and the move together, so every record that publishes it must gate a stage on `{ kind: task_completed, family: transplant }` and ask for `harden_off` at some stage before it.
`planting-out-route` in `packages/crop-schema/src/lint.ts` refuses a record that does neither, and `direct-sown-route` beside it is the mirror: a record that also publishes `direct_sow` carries `entry_condition_direct_sown` on that stage, and `wasRaisedUnderCover` chooses between the two.
Without the gate `stageBeforePlantingOut` finds nothing, `isUnderCover` is false for every planting, and the plant is picked from while the record still says it is in a tray; without the hardening action no day of the run can be earned and the planting out that waits on it is held all season.
Eleven records were in the first state and one in the second until 21 August 2026, which is finding 1 of MVP walkthrough 7.

**A sowing under cover is a promise to plant out, and the product does not make one it cannot keep.**
`reachesTheGround(crop, exposure)` in `packages/task-engine/src/planting-out.ts` is the one judgement, and it holds the citation lists the planting-out job rests on, exactly as `sowing-confidence.ts` does for the sowing at the other end.
A record marking `sowing.hardening_off_days` low can be raised and planted out under glass, where no day of the run is asked for, and cannot be raised in an open bed at all: `ruleSowIndoor` withholds the sowing and `sowingOutlookFor` answers `never_reaches_the_ground`, which the catalogue draws as a refusal with a sentence in place of the control rather than as silence.
Four records are in that state; three publish a direct sowing beside the tray and keep it, and sweet pepper does not and is refused an open bed outright.

**A planting-out card is offered from the plant's own position as well as from the frost date.**
`notYetGrownHold` in `generate.ts`.
The two are anchored to different things, so the frost date really can arrive while the plant is still short of the stage its record says a plant waits at, and answering the card then asks the stage machine to move a plant that is waiting on a look: the answer moves nothing, the card is spent, and the plant stands still for the rest of the season.

**What a fruiting crop needs is curated per crop, never inferred from the fact that it fruits.**
Four fields carry it, and each one is paired with the stages that use it by its own linter rule, the way the flower sexes are.
`training` is a cited group, null on every crop that is never staked or pinched: `growth_habit` says whether the plant ever stops and `pinch_style` says what gets pinched out, so a tomato loses its side shoots and basil loses its growing tip from the same rule.
`suitability.support_required` dates a stake through the `acquire` family, so it arrives before the plant leans rather than after.
`harvest.ripeness_cues` is what a ready one looks like on that crop, and it goes in the instruction and never on the card, because colour alone is wrong on several crops and the sentence that is right does not fit `cardBodyMaxChars`.
`water.consistency_faults` names the disorders uneven watering causes there, each one checked against a curated problem on the same record, and the watering task names them only once the planting reaches a stage that fault reaches.
`packages/task-engine/src/crop-copy.ts` is the one place curated prose becomes a slot value, so the copy-length gate measures the same text the generator produces.

**A climate cell records what was measured; the terrain guard decides what to plan against.**
The derived frost dates are correct at every lowland location tested and 52 days too long at Flagstaff, because a 9 km reanalysis grid cannot see nocturnal cooling in mountain terrain.
`packages/climate/src/frost-confidence.ts` detects that from the cell's own two hardiness figures and pulls the planting window in at both ends.
It runs where a cell is read, not where it is derived, so `data/climate` stays a measurement; apply it at every edge that plans against a cell.
`docs/climate-validation.md` holds the evidence and the figures.
**The margin reaches every gardener and the warning beside it reaches none of them today**, since the captain's playtest of 3 September 2026 took the city screen back to the city and its zone: `climateWarning` is still carried on the season and on the account's city and is still printed by `pnpm simulate`, and no surface in the app draws it until the design system says where one goes.

**A container and its fill are two questions.**
`containers.kind` says what the thing is and `containers.growing_medium` says what is in it, and the second is the one that kills plants.
Which fills a kind of container may hold is one table, `MEDIA_BY_CONTAINER_KIND` in `packages/domain/src/garden.ts`, because it is a property of the container and identical for every crop.
The crop record's `medium` group names only the media that crop grows in, and the linter refuses a record whose fill would leave one of its own container kinds empty.
Feeding and composting are deliberately not in that group: they are things a gardener does on a schedule rather than facts about a crop, and they are unscoped.

**The frost dates and the hardiness zone are checked against the published sources.**
`docs/climate-validation.md` is the comparison against the NOAA 1991-2020 freeze normals and the USDA 2023 hardiness map, and `packages/climate/src/validation.test.ts` reproduces it offline for seven locations.
It agrees at every lowland location and fails in mountain terrain, so a derived cell in complex terrain is not trustworthy.
Changing a frost constant fails that test: read the comparison before deciding the new value is the right one.

**The weather line is a closed set of five shapes, and the first one that fits is the whole line.**
`component-surfaces.html` settled it on 17 August 2026 and extended it on 18 August, and `weatherLine` in `apps/app/src/day/copy.ts` is the only place it is written: a freezing day is the frost sentence and nothing else, a day reaching 1 mm names the rain, a day whose strongest sustained wind stayed at or below 11 km/h names the wind, a day carrying a published sunshine share names the sky, and a day carrying none is the temperature alone.
There is one second half and never two, so each shape replaces the one under it rather than competing with it.
11 km/h is the top of Beaufort force 2 rather than a figure chosen here, it is the day's **maximum** and never its mean, and a **missing** wind reading falls straight past the row to the sky, because silence is not calm and every recording made before 18 August carries none.
The sky is three words and not four, `bright`, `cloudy` and `overcast`, because the forecast row holds a share of daylight with direct sun and nothing that counts cloud: a share can say the sun was out and cannot say the sky was empty, which is why `clear` has no threshold at any figure.
`bright` reads the ventilation rule's own `GREENHOUSE_SUNNY_DAY_FRACTION` off the same field, so the header and that rule cannot call one day two things.
`damp` and `dry` stay retired and the card publishes no threshold for either, so neither may be added.
The card's counts are reproduced in `copy.test.ts` against `data/fixtures/weather/seasons/44.98_-93.26_2027-03-01.json`: 34 of its 245 days meet the wind figure, a frost speaks for two and rain for four, so `still` is drawn on 28, and all 28 read `bright` without it.

**The day bar takes a second row when the date and the weather will not share one.**
The same card, and `weatherTakesItsOwnRow` in `apps/app/src/day/day-bar.ts` is the arithmetic: the date, the weather and the 36dp season control with an 8dp gap each side of the weather, against the block's width.
Every word is kept, nothing is shortened and nothing is dropped, and the control never moves.
**It is decided by measuring the two strings, never by a width breakpoint**, because both change length with the gardener's units and with the date itself; `ui/date-header.tsx` measures them in a hidden pair of boxes that draw exactly what the bar draws, glyph included.
It is ordinary behaviour rather than an edge case: the frost sentence takes the second row on 78 per cent of the date strings the product can write at the 360dp floor, and on 8 per cent at the widest the bar is ever drawn.

**The forecast row carries wind and reference evapotranspiration; the wind has a reader and the evapotranspiration has none.**
The captain asked for both on 17 August 2026 so the retired words `still` and `damp` could come back on measurements rather than on a guess, and `still` came back on 18 August as row 3 of the weather line above.
`wind_speed_max_kmh` is the day's strongest sustained ten metre wind, and `reference_evapotranspiration_mm` is the FAO-56 depth of water a reference grass surface would lose that day.
Evapotranspiration rather than humidity because relative humidity is a ratio against temperature, so it climbs on every cold clear night by arithmetic, while evapotranspiration is a quantity of water that already carries the humidity term inside it along with wind and sun.
Both are nullable and both default to null, so a recording made before they existed still parses; `packages/domain/src/weather.ts` carries the whole reason on each field.
On the archive path ERA5-Land publishes neither, so both come from ERA5 through the mapper's own first-model fallback, which means a replayed wind figure is a 25 km grid mean and a 25 km grid mean is not a garden.
The thresholds are the design system's to set from the recordings, and `clear` and `dry` do not come back at any threshold.

**Never state a folk measure.**
Design system amendment A5: every dimension the product states to a gardener is a number with a unit, because a coin, a mug and a hand span are different sizes in different countries.
Where the product must ask for a dimension, offer banded choices or a photograph and state the precise number back, and never ask for one it can infer.
The vocabulary is `packages/crop-schema/src/folk-measures.json`, and two gates read it: a `no-restricted-syntax` rule over the TypeScript files that write gardener prose, and `gardenerProse()` in the crop schema, which covers the observation prompt and the problem symptoms because that prose lives in YAML ESLint never reads.
The file list in `eslint.config.mjs` is the whole set of those TypeScript files. Add to it the moment the product speaks from a new one.
Curator-facing prose, such as a conflict note or a bounds hint, is deliberately not gated: it explains the record rather than instructing a gardener.

**Never write a unit into a string.**
Design system amendment A6: length and temperature are two independent account settings, defaulting to imperial and Fahrenheit in the United States and Canada, because a Canadian gardener routinely reads feet and Celsius together.
`packages/domain/src/units.ts` is the conversion layer, and `formatMeasurement({ value, unit }, preferences)` is the only place in the product where a number and a unit are joined.
A template declares which of its slots are measurements and writes prose with no unit in it; `synthesise` renders them, so a task stores the source's own figures and re-renders when a setting changes rather than storing a sentence.
Curated prose cannot carry a slot, so a measurement inside it is written `{{21.1 C}}` and rendered on the way out.
Every curated number stays metric and Celsius; the conversion belongs to display.
Three rules settle a figure: state the source's own number when the source is already in the system being read, so "at least 12 inches" reads `12 in` and never `30.5 cm`; never round finer than the source's precision, because `30.48 cm` is worse than the original; and never round so coarse that a length that is there reads as zero.
The vocabulary is `packages/crop-schema/src/unit-tokens.json`, read by the same two gates the folk measures use.
Storage keeps `profiles.length_unit_system` and `profiles.temperature_unit`, and the app writes them; see "The two unit settings live on the account".

**A released task carries the words it was promoted with, and what a gardener is told is written again from its figures.**
`promote_candidate` copies the six copy fields onto `tasks`, so a row holds six finished English sentences, and amendment A6 says the opposite of that: a task stores the source's own figures and re-renders.
The app has always obeyed it, because it carries candidates and calls `synthesise` on every draw.
The engine did not, and the engine is the half that cannot be taken back, because a push notification is the one thing this product sends.
`retell(task, units)` in `packages/task-engine/src/synthesise.ts` is the read-time door, and it costs no schema change and no second read: `promote_candidate` already copies `task_candidates.slot_values` across, and `TASK_COLUMNS` already selects `template_id` beside it, so a stored task holds the figures its own sentences were made from.
The captain settled it on 29 August 2026, against the alternative of a rule that a stored sentence may hold no relative word: that rule has to be remembered every time the catalogue gains a phrase, it fails quietly, and it fails as a wrong sentence in front of a gardener.

**Two things move under a frozen sentence and neither leaves a mark on the row.**
The first is a unit setting, which the gardener answers on the You tab whenever they like.
The second is a correction to the catalogue, and the frost family is the worked example: both frost templates were corrected on 23 August 2026 to name no night, and every frost card already in `tasks` went on carrying `tonight` in the headline the push read.

**`synthesise` and `retell` are one function underneath**, which is `writeCopy`, so the two doors into the catalogue cannot come to disagree about the same figures.
**`retell` is total and falls back whole**, to the words the gardener already saw, where the template has been retired or has gained a required slot the task cannot fill.
Throwing would take down a pass that had already promoted this morning's work, over a sentence, and a retelling that filled in the fields it could would put a corrected headline over a stale body.
Three callers today: the frost interrupt's body, and the daily message's title and body.
`readDigestSubscribers` has carried the gardener's two units since 22 August 2026 and nothing consumed them until this, so `functions/daily-digest.ts` passes them to `composeDigest` now.

**A diary entry quotes the stored headline rather than retelling it, and that is the boundary rather than an oversight.**
Everything the engine says to a gardener is written again at the moment it says it; a diary entry is a record of what was said on the day it was said, so retelling there would put sentences the gardener never read into their own past.
`cancelledLines`, `supersededLines` and `assumedNotDoneLines` in `apps/engine/src/copy.ts` are the three, and `linesFor` in `pipeline/pass.ts` is what calls them.
That is only safe while a headline carries no figure, which is measured rather than assumed: `packages/task-engine/src/a-quoted-headline-carries-no-figure.test.ts` fails the day a template writes a measurement slot into a `headline` or a `diary_headline`, and it names the files that then have to answer for it.
**`readRecentTasks` in `apps/engine/src/read/recent.ts` is deliberately not retold**, because it is model-facing rather than gardener-facing and a change to the review path makes the committed conformance stale, which is `SUITE_VERSION` and a probe run that costs money.

**The sweep is the other half of the work, and it says what the retelling cannot reach.**
A relative word inside a template is the catalogue's own claim on every day the card is ever read, so writing the sentence again does not make it true; only rewriting it does.
Twenty-two of them across five copy fields, and one is reachable.
`greenhouse.vent.excursion_likely` heads itself `Open the greenhouse this morning`, its window is six to twelve hours and its urgency is exactly the digest floor of 3, so a card raised yesterday and never answered is still released this morning and the daily message names the job with the nearest window end.
The hardening-off family is the only other one whose copy names a day and it is safe by two properties rather than by care: a window of exactly twenty-four hours, and urgency 2, one below the floor.
Every other hit is relative to the job or to the plant's state rather than to a calendar day.
`docs/design-requests/2026-08-29-a-headline-that-names-a-morning.md` stages the one finding, because the words a gardener reads are the design system's.

**Where the figures actually are is measured too, and it is the second sweep.**
Twenty of the forty-eight templates declare a measurement slot at all, and it is the same twenty that state one in a card body, in the instructions and in a diary note.
Counted as slot occurrences rather than as templates: nought in a headline, thirty-one in a card body, thirty-nine in the instructions, nought in a diary headline, twenty-seven in a diary note, nought in a success criterion.
Curated prose carries its own by the other door, as `{{2.5 cm}}`, and fifteen crop records write a prompt or a cue that way.
**Which of them a daily message can send is narrower than it looks**: `notificationMaxChars` covers a title and a body together, and of the ninety-six renderings of the catalogue in the two unit systems only fourteen fit, which is the six stage questions and one ending question.
`end_of_life` sits at urgency 1, so the six `observe.confirm` cards are the whole of what the digest can send a body for, and their body is the curated prompt, which is where a figure it renders comes from.

**Never write a calendar date into a sentence, and `dayAndShortMonth` is the one form.**
`YYYY-MM-DD` is the day key the engine reasons in, because every window is placed on a UTC day boundary; `19 Apr` is what a gardener writes.
`dayAndShortMonth` in `packages/domain/src/clock.ts` is the single definition, held there rather than in the app for the reason `WEEKDAY_NAMES` is: the engine fills a task card's date slots from it and `apps/app/src/day/calendar.ts` re-exports it for every screen, so the date on a card and the date on the row beside it cannot be two forms.
The engine composes it with `formatIsoDate`, which keeps the UTC reading visible at the point a slot is filled.
Three slots carry a date onto a card, `needed_by`, `planting_out_date` and `closed_on`, and twenty-five template lines state one; all three stated the raw key until 24 August 2026, which was four families of card and fourteen hardening-off mornings each reading "Planting out on about 2027-05-10".
`packages/task-engine/src/dates-a-gardener-reads.test.ts` is the gate and it has two halves that do not cover each other: the catalogue sweep renders every template from the fixture slot values, which catches the next template line to state a date, and the walk runs the real generator over a spring, which proves the fixture is honest about what the generator writes.
A slot value is never parsed back, so this is a form and not a contract: only `WEATHER_CLAUSE_SLOT` is read by name anywhere.
**One date is deliberately still written as a key.**
`window_closes_on` in `apps/engine/src/read/recent.ts` is model-facing rather than gardener-facing, so no gardener ever reads it.
The city screen's provenance line was the second of them and it went on 3 September 2026, with every other sentence in the app whose subject was where a figure came from.

**A comparison made in one unit and stated in another has to allow for both roundings, and `depthSuffices` is the only one this product makes.**
`depthSuffices` in `packages/task-engine/src/capacity.ts`, read by the shortlist's refusal and by the one judgement about what a container holds, so no two surfaces can disagree about the same bed.
It was `apps/app/src/onboarding/depth.ts` until 11 September 2026 and moved with neither figure nor comparison changed, because a gate belongs beside the judgement that reads it; see "What a container can hold of a crop is one judgement" above.
The read-back line under the size questions was the third reader until the captain's playtest of 5 September 2026 took the read-back out of setting up.
Every `container_depth_min_cm` is a whole inch from an extension source held in centimetres to one decimal, so twelve inches is 30.5 and not 30.48, and `depthBands` restates those same boundaries again as whole inches in one table and whole centimetres in the other.
Comparing the two figures as written refused a bed for being exactly the depth it was asked for, in both unit systems, and the sentence then read "it wants 12 in of soil and this one is 12 in".
Equal has always passed and still does; `DEPTH_ROUNDING_CM` is what the rounding costs and says where it comes from.
It is one centimetre rather than half of one because the metric table restates twenty-four inches as sixty against the record's 61, and `depth.test.ts` holds the claim that widening it moves exactly that one comparison across every band figure and every curated record.
The other half of that fault is the sentence: `barelyTooShallowLine` in `onboarding/copy.ts` states the requirement once where both figures would be written the same, because a container depth is stated to the whole inch and two depths that really differ can read alike.
`onboarding/depth.test.ts` holds both halves, and its last case walks every depth band against every curated record so a refusal onboarding can produce never states two figures that read the same.

**A depth band boundary is a figure the curated catalogue decides something at, and the deepest band carries the deepest of them.**
`DEPTH_BANDS` in `apps/app/src/onboarding/bands.ts` runs to twenty-four inches, which is the 61 cm the cantaloupe and the watermelon each state, so a gardener with a two-foot bed can say so.
It stopped at twelve until 21 August 2026, so the deepest bed anybody could describe was planned as exactly twelve inches and both crops were refused in every band a gardener could pick.
Adding a crop that roots deeper than the top boundary is the same job again: give the table the boundary, in both unit systems, and let `depthSuffices` carry whatever rounding the metric restatement costs.

**An open band is planned at its floor and read back in the words the gardener pressed.**
`figureOf` understates on purpose, because a bed reported shallower than it is costs a crop off the shortlist and one reported deeper costs a crop that does not fit.
That makes the planning figure and the answer two different things on an open band alone, and `depthAnswer` in `onboarding/read-back.ts` was where that difference was said, as "Deeper than 24 in" rather than a flat 24 in with the planning figure marked out inside it.
The read-back went on 5 September 2026 and that sentence went with it, so nothing in the product states an open band back to the gardener today and the understatement is a planning figure alone.
The rule it recorded is kept here because the next surface to state a band has to keep it: a band with two ends states its middle figure bare, which is the card's own rule and its own reason, since showing the figure is what lets a gardener catch a band they misjudged, and an open band cannot state its floor as though it were the answer.

**Frost is named in words, and every figure below freezing is marked.**
Captain's decision, 9 August 2026, and it is both halves rather than either.
A night at minus two reads `-2°C` to one gardener and `28°F` to another, and every bit of the alarm is in the minus sign, so the number can never carry the warning on its own.
`isFreezing(measurement)` in `packages/domain/src/units.ts` is the test, and it is made against the stored value in the unit its source stored it in, against `FROST_THRESHOLD_C` and the Fahrenheit figure derived from it: reading the rendered string would stop marking anything the moment a setting changed.
At or below, because that is what `shareBelowFreezing` in the weather package already counts as frost.
`apps/app/src/day/frost.ts` decides which figures on a task are freezing and where they sit in its prose, and `apps/app/src/ui/frost.tsx` draws them: the figure in `status.cold.ink`, and the frost glyph beside the word on the design system's cold statusline.
The glyph is `FrostIcon` in `ui/icons.tsx`, the icon set's own `frost`, and it never appears without its word.
Three surfaces state a temperature and all three are marked: the header's weather line, the task card body, and the diary note.
The seeded season has no frost in it, so none of this is visible in the app today; it is the live forecast that will show it.

**A task carries four copy fields outside the diary, and two of them are capped.**
`headline` and `card_body` are the task card, held to `renderRule.taskHeadlineMaxChars` and `renderRule.cardBodyMaxChars`; `instructions` is the full instruction the design system puts behind a disclosure or in the task detail view, and it is not capped because the detail is the product.
`success_criterion` is what the gardener will see in their own bed if the job went right, it is required on every template, and it is uncapped for the same reason the instructions are.
Never shorten an instruction to fit a card: write the short line instead, which is what `card_body` is for.
The gate is `packages/task-engine/src/copy-length.test.ts`, a test rather than a lint rule because a template is a sentence with slots and its length is known only once it is rendered in the gardener's own units.
It reads both caps from `@trellis/design-tokens`, so moving one in the design system moves the gate with it.
No headline carries a slot the gardener typed, such as a container label, because free text has no length a cap can hold it to; the card body carries it instead.

**A container label may be plural, so no template makes it the subject of a verb.**
Onboarding builds the label out of the gardener's own answer: `spaceLabelFor` takes the plural noun above one and `containerPhrase` puts the count word in front of it, so a gardener who answered three grow bags has a container labelled exactly `three grow bags`.
A template that wrote `The {container_label} needs about {water_depth}` therefore read "The three grow bags needs about 3/4 in of water" on the day's card, which is what the walkthrough of 2026-08-17 found.
Every template now writes the label inside a prepositional phrase instead, such as `Sow thinly in the {container_label}` or `About {water_depth} over the {container_label}`, which reads the same however many containers there are.
`packages/task-engine/src/container-plurality.test.ts` is the gate: it renders every template against a singular and a plural label and refuses a number-inflected verb where the label heads a clause.

**A figure and the noun after it agree, and the template writes both.**
`{plant_count}` writes the number and `{plant_count:plant|plants}` writes the word that agrees with it; the pattern is in `packages/task-engine/src/synthesise.ts` and nowhere else.
Two shapes rather than one token carrying both, because one count is followed by a different word in different sentences of the same template.
Agreement is read off the figure the gardener will see rather than off the number behind it, so a slot rendered through the conversion layer never matches and cannot be inflected by accident.
`packages/task-engine/src/count-agreement.test.ts` is the gate: it renders every template at one and at three and fails on any count whose noun disagrees, which is what stops the next counted sentence written getting it wrong.
A measurement slot is held out of that sweep, because a temperature is not a count.
Where agreement alone cannot rescue a sentence, such as "each of the 1 plant", rephrase it, which is the same cure `container-plurality.test.ts` states for a label the gardener may have typed in the plural.
It shares `candidateForTemplate` with the copy-length gate, so a template that gains a slot fails both on the same day.
Pronoun reference is deliberately outside it, because telling an "it" that means the container from one that means anything else needs a parser.

**The status kicker's cap is derived from the container floor, and it is 27.**
The kicker over a task card on the day is written by `apps/app/src/day/copy.ts`, not by the engine, so `copy-length.test.ts` never sees it.
`apps/app/src/day/kicker-cap.test-helper.ts` derives the cap and `kicker-length.test.ts` is the gate that sweeps every shape at every slot it takes.
The derivation is two figures and the captain settled it on 18 August 2026: `layout.containerMin` less what the task card and the status line spend across the width leaves the words 235.00dp, and the densest sentence the product writes runs 8.6617dp a character, so 27 characters fit and 28 do not.
The longest sentence the product writes is 27 characters and measures 218.28dp, which is 16.72dp inside that box, so the cap is the copy rather than a margin over it.
`renderRule.kickerMaxChars` published 31 until token version 4.0.1 on 31 August 2026, which was more than the box holds, and it publishes 27 now, derived in the real face at the narrowest width a container is drawn at rather than fitted at the 412dp reference phone.
So the token and the derivation agree, and the gate still reads the token as a ceiling to sit under rather than the figure to meet, because the derivation is the half that moves first if the container floor or the face changes.
Measure a new shape rather than counting it, against the Roboto file the visual harness pins: a count is the cheap test and the rendered card is the real one.
`deadlineKicker` used to write "Before {weekday}" where weather closes the window, and it now names the weather, because frost and heat share one hue and a glyph cannot carry the difference between them.
`WEATHER_TAGS` holds both words and `statusKicker` passes the word rather than a boolean, so a new weather family is a word in that record and nothing else.

**A status is one decision, and the hue, the glyph and the words are all read from it.**
`CardStatus` in `apps/app/src/day/card.ts` is the design system's six: late, frost, heat, closing, routine and unconfirmed.
`component-status-line.html` states the rule they exist to keep, which is that the glyph names the status and never the subject: a drop on a watering job or a seed on a sowing one has the same place on the card answering two questions.
Five hues carry the six, because frost and heat are one kind of pressure and two different events, so the glyph is the only thing that tells them apart and `ui/icons.tsx` draws the flame as the flake's pair.
**The cold hue is those two events and not every job that reads a forecast.**
Watering is read off the rain and hardening off is read off the temperature, and the card says outright that the six are everything the generator can put on a card, so `cardStatus` reads the weather family rather than `weather_dependent`; the same narrowing is why a garden row no longer says "Weather" over a job whose window closes on a nameable day.
The mark is `icon.size.sm`, which the card says this line is the case that step was written for, and it carries the 15 the app used to draw as evidence rather than as an option.

**A task that says "get this" is dated backwards from the job that needs it.**
`packages/task-engine/src/acquire.ts` is the `acquire` family, and it is the one rule that reasons over the whole space rather than over a single planting, so it runs after the others in `SPACE_RULES`.
The lead time is derived and never picked: the item has to be here by the day the sowing task is first offered, which is `SOWING_LOOKAHEAD_DAYS`, and the task opens one acquisition window before that, so it appears four weeks ahead of the job.
It groups the way the design system's container readiness card does, one job per crop's seed and one per container's fill, and never one card per plant.
**No price, no shop and no link, ever.** Design system amendment A10, gated by a test over the whole template catalogue.
The have-or-need mark lives on the planting in `packages/domain/src/garden.ts`; see "What the gardener has said about having a thing".

**What one acquisition job covers is stated once, in `packages/task-engine/src/supply.ts`, and read from both ends.**
The rule raises one job per crop for a seed, a plant or a support, and one per container for a fill, so the answer to it has to reach every plant that job spoke for: two radishes in one bed share one packet, and marking the named one alone would leave the plant beside it keeping the job alive.
`supplyGroupKey`, `wantsSupply` and `plantingsCoveredBy` are that statement, and `acquire.ts` builds the jobs from them while the app closes them with them.
Which supply a released job asked for is read back through `supplyAcquiredBy`, off a lookup table built from `acquireRuleId` rather than by parsing the rule identifier, because a string that is parsed is a string that stops parsing the day it changes shape.

**Answering an acquisition job Done writes the mark the engine reads, through the third bridge.**
`apps/app/src/season/stocked.ts` is the rule and `use-stocked.ts` is the wiring, beside `sown.ts` and `observed.ts` and running off the same `useNewAnswers`.
It is what makes the job close: a candidate is keyed on the day it was generated, so an answer settles that morning's card and the plan goes on releasing a fresh one until the garden itself says the thing is here.
Idempotence is derived from the garden rather than from a record of what has been acted on: only plants the season still holds without the mark are folded, so a log replayed from the beginning reaches the same garden.
The fold rebuilds the plan, because the acquisition rule reads the mark and a mark that reached the garden but not the plan would leave the card standing; `restockedSeason` in `season/replan.ts` is that rebuild, and it is quiet because the plan-moved sentence has no noun for it.
The Garden tab's own tap does not rebuild, because the only supply it marks is `container` and no rule reads that one.

**A sowing window has two ends, and an acquisition reads both.**
`sowingOpensFor` matched on the day a window opens until 20 August 2026, so a chance already under way counted as gone.
A gardener who set their garden up mid-season had every acquisition date behind them on their first morning: the sowing stood on their list and the seed job that funds it never spoke, for 173 days on a Minneapolis radish.
So the seed is dated against the soonest chance whose window has not shut, and `acquisitionDates` answers with the deadline that chance still has.
While the job is ahead that is `IN_HAND_LEAD_DAYS` before it, which is the day the sowing first appears and is what the family was built on.
Once the job stands on the list the lead-time promise is spent by the calendar rather than by the gardener, so the deadline becomes the day the sowing window shuts, which is the day the seed stops buying anything this year.
`acquire.seed.sowing_open` and `acquire.growing_medium.sowing_open` are the words for the second case, because every sentence of the first two is a claim about lead time.

**A job that pays for another job is released ahead of it, and that is stated rather than left to rule order.**
`FAMILIES_FUNDED_BY_SUPPLY` and `fundsJob` in `packages/task-engine/src/supply.ts` say which work each supply pays for, and `orderForRelease` in `validate.ts` puts each funder immediately before the earliest job it funds.
The caps cut that list at a prefix, so a funded job is reached only once its funder was, which makes "no sowing goes out on a day that refused the seed for it" a property rather than a hope.
Before it, a sowing and its seed job both sat at urgency 3 and the per-planting rules ran first, so a garden set up mid-season put three sowings in front of a daily cap of three and every shopping trip behind it; because an acquisition only speaks for a plant still `planned`, the morning the gardener acted was the morning the seed job stopped existing.
Fix an ordering fault of this shape here and never by raising `TASK_VOLUME_CAPS`, which is a promise about how much the product asks of somebody.
Only an acquisition funds anything and nothing funds an acquisition, which is what keeps the ordering a line rather than a knot.
Support and bought plants keep the first deadline for their whole lives: each is dated against one day rather than a window, so there is no far end to read.

**The day's temperature is the median of four national models, never Open-Meteo's own pick.**
Passing no `models` parameter resolves to `best_match`, which chooses a **different** national model per location: at Minneapolis it picks an accurate one and at Seoul it picks the Japanese model, which read 27.3C on a day four other models and two independent observations said 33.
Every fixture and test garden in this repository is Minneapolis, which is why nothing caught it for months.
So `packages/weather/src/open-meteo.ts` takes the median of the same four models `MULTI_MODEL_MEMBERS` already names for the frost probability, from the same second request, with the maximum added beside the minimum.
Measured error over 40 days: 0.89 at Seoul and 0.77 at Minneapolis, against `best_match` at 1.46 and 1.03.
A model that answers nothing for a day is left out of the median rather than counted, and the aggregate series is the last resort on a day none of the four answered.
Captain's decision, 14 August 2026.

**The free tier of Open-Meteo is non-commercial.**
See `docs/licensing.md`.
It is a release gate, not a preference.

**The app bundle carries an address and a publishable key for each service it talks to, and nothing else.**
Plan section 11.4.
Provider keys, the gateway key and the Supabase secret key belong to `apps/engine`, because anything that costs money is called from where the money is spent, and the same argument keeps a credential that can delete any user there.
`apps/app/src/env-contract.ts` is what enforces it, and it is an allow list rather than a check: Zod strips what it does not declare, so a secret in the same file cannot travel with the values that do.
`EXPO_PUBLIC_ENGINE_URL` is one of those addresses and the app calls it in exactly one place, which is deleting an account; see "Taking a sign-in identity away".

**The signed-in session lives in the phone's keystore, split across entries.**
`apps/app/src/session/` is the whole of it: the chunking rule, the one-time move from the store the app used to use, and one wiring file that names a platform.
A keychain entry holds about 2048 bytes and a session is bigger than that, so the value is spread across `<key>.0`, `<key>.1` and so on with a `<key>.manifest` beside them.
The manifest is the commit record, which is why a half-written session reads as no session rather than as a broken one.
The web has no keystore, so the same adapter runs over `localStorage` there and is not secure; that is the visual harness only, and `app.config.ts` says why the platform exists at all.
The captain settled this on 2026-08-10, against finding 17 of the code practices audit.

**`apps/app` is bundled by Metro, not resolved by Node.**
It has its own `tsconfig.json` and is excluded from the root one, and its local imports carry no `.js` extension.
The two build-time modules at the app's root are the exception and carry `.ts`, because Expo hands their imports to Node.
`eslint.config.mjs` states the rule for each side, and `pnpm typecheck` runs both programs.
Metro does not understand the `.js` a workspace package writes for a `.ts` file, so `apps/app/metro.config.js` rewrites a relative `.js` request to the extensionless form when the sibling `.ts` is really there.
That is what lets a screen import `@trellis/domain`, and it is the file to look at when a workspace import resolves everywhere except in the app.
Metro cannot bundle `node:fs`, so a package the app reaches has to keep its file reading behind a separate entry point: `@trellis/crop-schema/pure` is the schema, the bounds and the linter, and the package root adds the loader on top of it.
`packages/task-engine` imports the `/pure` half, and `eslint.config.mjs` refuses the root there by name, because the engine now runs on the phone as well as on this machine.

**A module-scope throw inside a static `import` cannot be caught by the module that imports it, and the entry is written around that.**
Measured on 1 September 2026 against a source that wrapped two imports' own calls in a `try`, and both bundlers this app passes through keep ECMAScript's hoisting rather than losing it: `expo/internal/babel-preset` with Metro's caller emitted `var _app=_interopRequireDefault(require("./app"));` before the `try`, and Expo resolves Metro's transform options to `experimentalImportSupport: true` with `inlineRequires: false`, so Metro's own `import-export-plugin` runs and emitted `var App = _$_IMPORT_DEFAULT('./app')` before the `try` as well.
So a guard over the entry has to load the app with a `require`, which is a statement and stays where it is written, and `apps/app/index.ts` does exactly that.
`apps/app/entry-defers-the-app.test.ts` is the gate: it puts the real entry and a control probe through that same plugin under both caller settings and fails the day the load moves back above the `try`.
Two files therefore carry a `require` and `eslint.config.mjs` names them one by one rather than exempting a directory, because the exemption is the point rather than a convenience.

**Never name `expo-env.d.ts` or `.expo/types/**/*.ts` in the app's `include`, or `apps/app/tsconfig.json` goes dirty on every dev-server start.**
Typed routes are off, so `expo start` deletes `expo-env.d.ts` and strips those two names out of `include`, and the strip is a write through `@expo/json-file` that reformats the whole file and deletes every comment in it.
The code path is `startTypescriptTypeGenerationAsync` calling `forceRemovalTSConfig` in `@expo/cli`; it writes only when it has something to remove, so a file naming neither is left alone and keeps its comments.
That is the whole fix, and it cost a local clone six days of being unable to fast-forward before it was found.
`EXPO_NO_TYPESCRIPT_SETUP=1` is Expo's own switch for the wider TypeScript setup and is the fallback if a future Expo starts writing for another reason.

**The app's own source gets Hermes globals, and nothing else.**
`apps/app/index.ts` and `apps/app/src/**` are the code Metro puts on the device, so `eslint.config.mjs` hands them `REACT_NATIVE_GLOBALS` rather than Node's or a browser's.
`no-undef` is switched back on for exactly those files, against typescript-eslint's blanket advice, because TypeScript does not catch this: the program inherits the DOM library from `expo/tsconfig.base` and carries Node's types for the build-time files that share it, so `localStorage` and `Buffer` both typecheck and both crash on the phone.
The rest of `apps/app` really does run in Node at build time and keeps Node's globals.
`apps/app/app-globals.test.ts` lints the probe through the real configuration, so the hole cannot reopen quietly.
Dropping `DOM` from the app's `lib` is the other half of the fix and is not done.

**The React Compiler memoises the app, so nothing memoises it by hand.**
`experiments.reactCompiler` in `app.config.ts` is the whole switch; Expo carries it the rest of the way and `babel-preset-expo` already depends on the plugin, which is why there is no `babel.config.js` and no dependency to add.
There is not one `useMemo`, `useCallback` or `React.memo` left in `apps/app`, and a new one needs profiler evidence rather than a hunch.
What is still built once by hand is the two stylesheets every drawn file holds at module load, `const THEMES = { light: createStyles('light'), dark: createStyles('dark') }`, because that is not memoisation at all: `StyleSheet.create` is called twice for the life of the process rather than cached per render, and the compiler has no way to reach it.
`apps/app/react-compiler.test.ts` compiles a probe through the same Babel preset Metro loads and fails if the flag stops producing compiler output, because a build setting that quietly does nothing is the failure this is worth guarding.

**A setter takes the previous value from React, never from the render it was drawn in.**
`useUnitPreferences`, `SeasonProvider` and `RecordProvider` each keep the gardener's answers, and each folds a change in with `setState(current => ...)`.
Two changes in one tick then keep both; building the next value from the render's own snapshot meant the second erased the first, in React state and in the device write that followed it.
The write follows the settled value rather than being computed beside it, which is why each of the three stores writes from an effect and holds what the device already had, so the value just read is not written straight back.
`use-unit-preferences.test.tsx`, `garden/use-setup.test.tsx` and `record/provider.test.tsx` press one control that makes two changes, which is the only shape that can catch this.

**Every change to the season stores the whole season, and that is measured rather than assumed.**
`SeasonProvider` stringifies the whole wire whenever it moves, so a change to one planting's count stores the entire season.
Measured 2026-08-14: a season is 196 KB for the garden the repository seeds and 380 KB at what the free tier then allowed, and storing the larger one costs 1.3 ms of JavaScript at Chrome's low-end-mobile CPU setting.
No plan bounds a garden since 18 August 2026, so what bounds the heavy half is now the curated catalogue's 35 records rather than a plantings ceiling.
That is not a lag anybody feels, because the store is a passive effect rather than part of the render and the disk write is off the JavaScript thread.
It was taken against twelve of those writes, which is what a stepper pressed twelve times cost; the `Add more` form of 11 September 2026 holds how many more in its own state and writes once when it is committed, so the same three plants to fifteen is one write now and the margin is the wider for it.
`docs/season-write-cost.md` holds every figure, the fix that was therefore not built, and the changes that would make it worth measuring again.

**How many seasons are stored at once is the other half of that, and the plan is trimmed back to the one the gardener is standing in.**
A rebuild keeps every day behind today, so the stored season only ever grew: measured at 1,225 days and 1,725,769 bytes after five yearly returns, against a storage limit the app cannot raise.
The captain settled it on 24 August 2026: keep the diary, trim plan days, because the diary is what the gardener made and cannot be regenerated while a plan day can be rebuilt from the record at any time.
`apps/app/src/season/trim.ts` is the whole of it and it runs inside `rebuiltSeason` rather than beside it, because that is the one place a plan's days are carried forward and a second seam would be a second answer to how long a season is kept.
A day outside the current season keeps only the candidates an answer has closed and loses its held reasons, and a day with nothing left is dropped; the forecast is cut at the same boundary.
That is what the diary is written from, because `bookRows` resolves each completion against the candidate the plan released, so a candidate dropped from the plan would silently delete an entry.
The same five returns then hold 249 days and 405,261 bytes with every one of their twenty-five diary entries; `docs/season-history-trim.md` holds the whole measurement.

**The boundary is the garden's, never the calendar's, and two rules fall out of the shape rather than being cases anything tests for.**
`seasonOpenedOn` lays every planting out as a span and takes the first day of the last unbroken run of them, so nothing in it reads 1 January or any other date.
A planting that is over closes its span at `endOfTheGrowingSeason` of its own start year, which is the same day `packages/task-engine/src/end.ts` reads to end a tender plant, and a planting that carries on leaves its span open.
So a succession batch sown in July does not open a season of its own, because the spring planting beside it runs to the autumn frost and the two spans are one run; and a perennial keeps its season open, because a span with no end swallows every run after it.
The cut is then held back to `PLAN_CARRY_DAYS` behind today, which is the longest window any family is given plus the week the volume cap counts: both `openIn` and `releasedInTheWeekBefore` reach backwards out of a rebuild, so a boundary landing inside them would take work the gardener really was given out of the count.
`CARRIES_ON_BY_STATUS` is exhaustive over `PlantingStatus`, and `planned` is over with the three terminal ones on purpose: a chosen plant belongs to the season it was chosen into and to no other.

## The design system

**The design system is the source of truth for anything a user sees.**
Components, interactions, tokens, copy voice, spacing, colour, states, screens.
It is not a reference and it is not an inspiration.
Recorded 2026-08-08, and it is standing policy.

Never invent a component, a colour, a spacing step or a piece of product voice that the system does not already define.
Where a genuine need is not covered, extend the system deliberately: name the addition, define its tokens, say why the existing components could not do the job, and take it back into the system.
A silent one-off is the exact failure the system exists to prevent.

**A design card's literal is not the token.**
The screen-level cards were hand-lifted from the same system, and they carry figures that drifted off it: a 52dp control where the touch scale says 56, a 44dp target where the floor is 48, a 7dp gap where the smallest spacing step is 8, a 15/600 label where no such step existed.
That last one has since been answered: `titleSmall` is 15/600, so a card drawing a label at that size is now on the scale rather than off it.
Where the card and the scale disagree, the scale wins and the code says so in a comment.
Where a figure is off the scale entirely, such as a 1.5dp boundary or a 36dp ring, it is taken as the card draws it, as a named constant naming the card it came from; `DAY_BAR_MIN_HEIGHT` in `apps/app/src/ui/date-header.tsx` is the pattern.
A constant of that kind is temporary by nature: when the system later names the figure, the constant goes and the token takes its place, which is what happened to the focus ring's own offset and halo in version 3.0.0.
Never round a real gap onto a step the system did not use, and never retype a figure that a token already holds.
A type step is the exception to the second half of that: it is five coupled values rather than one number, so a surface takes the whole step the document declares and never assembles one out of a card's literals.

**The outdoor floor is two figures, and neither of them is 15.**
`foundations-type.html` enforces 17 for the instructions a gardener follows while holding a trowel, and 12 for everything else, which only capitals may reach; the one sentence-case step below 15 is `legend` at 13.
Two surfaces draw it and no others: the window bar, and the two-ended legend row the season bar gained under a shortlist row on 12 September 2026, which borrows the window bar's own row along with its track and is staged in `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md`.
So a surface promoting a card's own literal onto the scale takes the smallest declared step at that weight, never the smallest step at 15.
The space carousel promoted `.spacecar`'s 13/600 label to `titleMedium` at 17 to clear a floor no card states, and the words the design system draws on one line came out on two.

**A CSS rule the design system writes on one property has to arrive whole.**
Every one of the five geometry defects the captures of 14 August 2026 measured was half of a rule.
`.btn-icon` is `margin: -12px`, and the app pulled the back target on the leading edge in one place and on neither in the other, so the glyph sat 12dp low everywhere and onboarding's bar stood 24dp taller than the card on all seven screens.
`.tabbar button` is `flex: 1 1 0; padding: 8px 0` and the app set the growth without the basis and the top without the bottom, so no two destinations were the same width and the row sat 8dp low.
`.pips i` carries a hairline the app drew nothing for.
Read the whole declaration, take every property in it, and derive each figure from the token that already holds it.
`BACK_TARGET_INSET` in `apps/app/src/ui/app-bar.tsx` is exported so the two bars that draw that control cannot disagree.

**Token version 3.0.0 settled the line weights, and removed two names doing it.**
The scale is hairline 1, meaningful 2 and heavy 4, with nothing between 2 and 4: hairline decorates, meaningful carries meaning, and heavy carries state.
`border.strong` as a _width_ is gone, and so is `layout.statusRuleWidth`; the colour role `border.strong` is a different token and is unchanged.
The status rule down the side of a card and the diary's changed-rule quote are `border.heavy`, the tab mark and the window bar's now marker are `border.meaningful`, and the day's progress pips are `layout.dayPipHeight`, which is the name the system gave the figure they had been borrowing the status rule for.

**A focus ring is an outline, not a border, so it has a scale of its own.**
`focus.ringWidth` 3, `focus.ringOffset` 2 and `focus.haloWidth` 2, and the system states plainly that an accessibility surface is not thinned to settle a question about borders.
Never reach for a `border.*` width in `apps/app/src/ui/pressable.tsx`.

**An inline mark beside text is `icon.size.sm`, and that is a floor rather than a size to be judged against the words.**
`foundations-iconography.html` names the case in full: a snowflake on a status line, a chevron on a link, a leaf on a diary badge, an arrow on a back control.
Where 20 looks heavy against the words, the drawing around it changes and the mark does not shrink, and the card lists 12, 13, 15, 16 and 19 as the drift it was written to end.
So a glyph that reads as needing to be smaller is a row that needs more room, and there is no step below 20 to reach for.
The last surviving 12 was the counted line's arrow, retired on 16 August 2026; at 20 it draws 12px of ink beside 15px of letters, so the weight argument it carried was never true.
Hold a new glyph to `tokens.icon.size.*` in its own test, the way `ui/controls.test.tsx` and `ui/diary-entry.test.tsx` do.

**A chip that only states a fact is `layout.labelChipHeight`, and a chip you tick is a control and takes the touch floor instead.**
`layout.drawnBoxAspect` was the shape of every box that held a drawing, at 9:7, and the three boxes the app derived from it went with the drawn garden on 3 September 2026; nothing reads it now.

**Token version 2.2.0 settled the narrative headings**, which the date header used to record as an open escalation.
`displayHeader` at 22 over 28 is the header of a surface inside a screen, meaning the date at the top of the day and a sheet's title, and `displayStage` at 28 is the one thing on the day's stage.

**The tokens are in the repository, as `@trellis/design-tokens`.**
`packages/design-tokens/src/generated/` holds five files and every one of them is generated.
`tokens.json` and `sunlight-results.json` are the design system's own files byte for byte; `tokens.ts` is the typed module the app imports; `sunlight.ts` is the one figure the theme rule reads out of the measurements; and `source.json` records the project, the token version and a SHA-256 of each of the two source files.
Import a module, never a number: `tokens.space.md`, `tokens.radius.md`, `tokens.type.scale.bodyLarge`, and `color(role, scheme)` for a colour.
The package has no hand-written source, which is why its `exports` point straight at the generated modules.

`pnpm design:pull --from <path to tokens.json> --sunlight <path to sunlight-results.json>` regenerates all five from freshly pulled files, and `pnpm design:pull` on its own regenerates them from the committed copies, which is what a change to the generator needs.
**Only firstmate pulls from the live design project**, because it is the only party that touches it; the pull itself is one `DesignSync.get_file` written to a path, and this command takes it from there.
`pnpm design:check` is the offline half of the drift check: it fails when the five artefacts no longer agree, which is what a hand edit produces. It runs in CI beside `pnpm enums:check` and needs no network and no credential. Comparing against the live project is firstmate's scheduled job, where the credential already lives, and it is the same command with `--from` naming a freshly pulled file.

**The drift check compares content, and never the version.**
When it refuses, it names the exact key paths that moved and quotes both sides around the change, so nobody has to diff two thousand-line documents by hand to find one sentence.
`tools/design-sync/src/document-diff.ts` is the comparison and `drift-report.ts` is what it prints.
The reason is measured rather than assumed: on 2026-08-13 the committed token file and the live project both said version 3.3.0 and differed at `type.scale.titleMedium.usage`.
When that happened a version moved only for a key added, removed or renamed, and an edited value was none of those, so a `usage` string could move on either side without the number ever changing.
A changed value is a patch from 15 August 2026, so that same pair would now read 3.3.0 against 3.3.1, and the check still compares content rather than the number, because only firstmate can move the design project's half and a copy that has not been pulled carries whatever version it was written with.
`usage` is not decoration, because it is what decides which type step a heading takes.
The report says so in as many words when the two copies declare the same version, because that is the case a reader would otherwise call a false alarm.

**The token version still moves whenever a key is added, removed or renamed**, under ordinary semantic versioning, so a removal is a major bump.
A changed value is a patch, settled by the captain on 15 August 2026: `renderRule.kickerMaxChars` going from 28 to 31 took the version from 3.5.0 to 3.5.1.
It is a field inside `tokens.json`, which is generated, so bump it in the token file the pull reads and regenerate rather than editing the generated copy.
It is how a person reads what changed between two pulls; nothing gates on it, for the reason above.

**The lint rules are what hold the policy up.**
`tools/design-sync/eslint-design-rules.json` bans a hex colour, an off-scale size and a size worked out by arithmetic in `apps/app/**/*.tsx`, and `eslint.config.mjs` loads it. The same file is what `tools/design-sync` tests, so the selectors under test are the selectors that run.
The rules cover `.tsx` alone, because that is where drawn surfaces live.
This is the same shape as the folk-measure gate above: one vocabulary file, read by the gate rather than restated in it. `no-restricted-syntax` replaces its option array per file instead of merging, so any block that adds a selector carries `NO_WALL_CLOCK` forward itself.

**Every control is drawn with `apps/app/src/ui/pressable.tsx`, which carries the focus ring.**
`component-controls.html` gives focus a section of its own, and the audit of 2026-08-10 found no control in the app with any focus treatment at all.
It is one shared component rather than a hook, because a hook has to be remembered: `eslint.config.mjs` refuses React Native's own `Pressable` everywhere under `apps/app/src` except in that one file, so a new control gets the ring by writing the same import every other control already writes.
Android decides when the ring shows, which is the part with no React Native answer of its own: a `Pressable` is `focusable` and never `focusableInTouchMode`, so touch mode stops a tap moving input focus and `onFocus` is already the keyboard, D-pad and switch signal rather than a tap.
React Native 0.86 emits no focus event for a view on iOS at all, where Full Keyboard Access draws the system's own indicator instead.
`apps/app/src/ui/pressable.test.tsx` proves when the ring shows and `apps/app/import-bans.test.ts` proves the import ban bites, alongside the one that keeps a surface from reading the window for itself.

**A shape inside an SVG is the one control that ban cannot see, so never give one `onPress`.**
The compass setting up drew at its facing question did, and it carried no focus ring for it: the rule refuses React Native's `Pressable` by name, and an SVG `Circle` is not that import.
`scenario-onboarding.html` had already written the answer, "one pressable per bearing", so the drawing takes no touch prop at all and the real controls sit over it, positioned as a share of the drawing.
The same shape drew nothing whatsoever in the visual harness: `react-native-web` swaps the element it was asked for when a view carries `accessibilityRole`, so each bearing came out as an HTML `<button>` inside the `<svg>`.
Measured 2026-08-12; the React Native tree had every circle, so a phone drew them and only the picture was wrong.
That is the shape of this class of defect, and the cure for both halves is the same one: a control is a control, and a drawing only draws.

**Nothing asks which way a bed faces since the captain's playtest of 5 September 2026, and what is left is the reading.**
The compass, its four bearings, its letters and the sentences saying what each one meant for the bed all went with the `Facing` step that day, so `Compass`, `COMPASS_RING` and `BEARING_PLACES` are gone and `ui/onboarding.tsx` draws no compass at all.
It offered four from 29 August 2026, when `scenario-onboarding.html` published north, and until then a gardener with a north-facing bed had no answer to give and nothing anywhere said why: the route under the compass was not it, because "I am not sure" says the gardener does not know which way the bed faces.
**The named loss is that a bed described from now on reads `Not sure which way` for the life of the space**, because the aspect row on the space's own settings is read-only by the captain's ruling of 24 August 2026 and `aspect_degrees` is written by nothing else.
No engine rule reads the column, so no plan moves; what moves is one row of prose on one settings screen and the sun line beside it, and `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` stages both, because `scenario-onboarding.html` still draws the compass.
**North is an answer and a falsy one**, so every reader of a stored `aspect_degrees` takes it with `??` and never `||`, and `bearingFromDegrees` in `apps/app/src/onboarding/answers.ts` is the one reading of it: `apps/app/src/garden/space-settings.ts` kept a `BEARING_DEGREES` table of its own until 29 August 2026 and would have told a gardener their north-facing bed was `Not sure which way` whatever they had said.
`ASPECT_ANSWERS` is still the declaration `Bearing` is derived from, so a table keyed on one still fails to compile until it has an entry for each, and `the-fourth-bearing.test.ts` holds the reading a bed described before the cut still needs.
**Where the sun sat on a garden scene was read along its own track, and that went with the scene on 3 September 2026.**
`garden-plot.html` and `garden-scale.html` published the whole set of positions on 30 August 2026, `sunAlongTrackOf` in `garden/plot.ts` was the reading, and both cards still draw the disc, so it is part of the scene row of the `Design system catch-up` list in
`docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
A stored bearing is read for words alone now, through `bearingFromDegrees` above, and `apps/app/src/onboarding/answers.ts` is still where the four of them are declared.

**The band is one component and its mark is a property of the band, never of its hue.**
`apps/app/src/ui/band.tsx` draws it and `apps/app/src/band.ts` holds the table of which hue and which mark each state takes.
`scenario-add-space.html` states the whole component and bans one drawing by name: a coloured rectangle with no boundary and no mark is not this component, because two bands in the resting hue say entirely different things and the glyph is the only thing telling them apart at arm's length in the sun.
The quiet strip's bands are the readers today, and the sign-in and change-city screens are the others.
The city screen was one until 3 September 2026, when the terrain guard came off it with everything else the captain called unnecessary there.

**A glyph in a flex row must be given a box of its own size, because on the web it shrinks.**
`react-native-svg` draws a bare `<svg>` on the web, which is a flex item with the CSS default of shrinking, so on a band whose sentence wraps the mark came out 10dp against the 20dp the system states; measured 2026-08-17.
Yoga defaults a node to not shrinking, so a phone drew it right and only the picture was wrong, which is the same shape as the SVG-control defect above.
The design system's own stylesheet says `flex: 0 0 auto` for this; the app says `flexShrink: 0` with the size on a wrapper.

**A mark the design system draws as a pseudo-element takes no space, and its counterpart may not take any either.**
`.tabbar button::before` is the current-tab mark, hung off the top edge of the destination at `position: absolute; top: 0`, so it costs neither its own 2dp nor the column's 4dp gap.
Standing it in the flex column cost both, so the app's tab bar was 6dp taller than the drawing's on every tabbed screen and its mark sat 9dp below the hairline rather than against it; measured 2026-08-14, fixed 2026-08-15.
Read what a rule does as well as what it draws before turning a `::before` into a `View`.

**How far a heading stands under what precedes it is the caller's answer, not the heading's.**
`Question` in `apps/app/src/ui/onboarding.tsx` takes `above`, and `TITLE_GAP_ABOVE` holds the three gaps the design system draws: nothing above takes none, a 40dp glyph takes `space.sm` and a label line takes `space.xs`.
One unconditional margin instead put eight of the eleven onboarding screens 12dp low, and doubled the gap on the one screen that also gave its glyph a margin.
`docs/visual-comparison-chrome-heights-2026-08-15.md` is the measurement, and it names the same unconditional-margin shape still open on the line under the title, where the nine drawings disagree with each other.

The rest of the system, meaning the cards, the components and the voice, is still in its own design workspace.
Ask for a card rather than approximating what it says.

**Drawing the Garden tab found the design cards looser than the token document, and the tokens won every time.**
The cards' own SVGs carry a handful of colours the palette does not define: a grow-bag grey, an allium bulb, a flower centre and the scene's own label greys.
Each one was drawn from the nearest real token instead, in `ui/garden/plot-scene.tsx` and `plant-glyph.tsx`, and both went with the drawing on 3 September 2026; the finding stands as the reason to ask a card for its intent rather than to eyedrop its SVG.
Ask for the card's intent rather than eyedropping its SVG, and where the palette genuinely has no answer, take the gap back to the system.
Three of that list came back named rather than substituted: the captain's decision of 2026-08-14 put the ground, the bed fill and the sun path arc into the palette as `earth.ground`, `earth.soilBed` and `earth.sunPath` at token version 3.4.0, which is what taking a gap back looks like when it lands.

**No earth tone has a dark counterpart, and minting one would be a defect rather than filling a gap.**
The family is one flat map of twenty tones with no second half, because a garden is a picture: it is dimmed rather than repainted, by `theme.sceneOpacity.dark` on the drawing's own `Svg` and by nothing else.
**The app reads none of the twenty since 3 September 2026**, because the garden scene was the only thing that ever did, and the token that dimmed it is still read by `ui/app-mark.tsx`, which is the one drawing left that carries a whole picture rather than a glyph.
So the rule holds and is about the cards rather than about a surface: a request for a dark earth tone is still answered by the opacity that is already there.
The band under an indoor window is the one part of those cards' own picture the palette has no answer for: `earth.ground` is the earth a space stands on and measures 1.088 from `earth.wall`, so the system keeps the two out of one drawing.

**One gap found drawing the Tasks screen is still waiting on the system rather than settled locally.**
The status palette predates the heat family, so a heat task takes the blue the task card defines as "weather you cannot argue with", which is the closest true statement the system currently makes.
The window-bar track height was the other one, and it is now `layout.windowBarTrack`.

**Two faces are bundled, and a step that names one is only safe because of a gate.**
Both are committed in `apps/app/assets/fonts` with their Open Font Licences and registered by `apps/app/src/bundled-fonts.tsx`.
Source Serif 4 Semibold is the design system's, asked for by the `family` each step of the scale carries: `textStyle` reads the family off the step, so the serif narrates and the platform sans instructs without a caller choosing either.
Google Sans Medium is not the design system's at all and is drawn on one control; see "The one control this product does not own".
A family React Native cannot find is not an error, it substitutes, and iOS finds Georgia while Android finds a sans, so `BundledFontGate` holds the first frame at the canvas colour until both faces are registered and throws if either cannot be.
Never draw a text step with a family, and never name `System`: the absence is what leaves San Francisco and Roboto to the platform.
Both licences are recorded in `docs/licensing.md`; the app has no third-party notice screen, and that is a gate on any public release.

**The one control this product does not own is the Sign in with Google button.**
Captain's decision, 2026-08-13.
Google's branding rules govern the whole control rather than its mark alone, and following them is required for app verification, so this is a submission gate rather than a taste question: the standard colour G may not sit on a fill that is not Google's light, dark or neutral, and `action.primaryFill` is neither.
`apps/app/src/ui/google-button.tsx` is that control and carries the whole of the reasoning, the design system states it in a section of `screens-sign-in.html` called "The one control this system does not own", and `eslint.config.mjs` exempts that one file from the hardcoded-colour gate by name.
**Nothing on it is a token and nothing on it may be made one**: every figure is Google's own at the scale of 1.2 the captain chose, written out rather than read from `@trellis/design-tokens`, because three of them land on a token of ours by arithmetic and a token that moved must not move a figure Google fixes.
The mark is Google's own PNG in `apps/app/assets/google`, never redrawn, because `react-native-svg` renders neither the `foreignObject` nor the conic gradient the official SVG is built from.
Google's light theme goes in the light palette and its neutral theme in the dark one, because its own dark fill separates from our dark canvas by 1.02:1.
Every state past the resting one is ours, since Google publishes only the resting one, so the focus ring and the working state are the system's; the pressed state is deliberately undrawn and left to the platform, and `ui/google-button.test.tsx` holds every figure against Google's published specification.

**Which display step a heading takes is decided by the step's own `usage` string, never by measuring the card.**
Version 2.2.0 consolidated the display scale onto five steps and gave each one a sentence naming the surfaces it is for, which is what settled the drift where the cards drew narrative headings at 19, 21, 22, 27 and 28 and the scale had three steps none of them landed on.
So read `tokens.type.scale.<step>.usage` and take the step whose sentence names the surface: `displayHeader` says the date at the top of the day and a sheet's title, `displayStage` says the one thing on the day's stage, `displayMedium` says a screen title on a narrative surface, and `displaySmall` says the diary.
The type rule behind them is unchanged: the serif narrates and the platform sans instructs.

**The task card headline is the one heading that splits by surface.**
The captain settled it on 2026-08-11, decision `job-headline-family`: on the day, where one job is shown at a time and is the subject of the whole screen, the headline is the serif `displayStage`; in any list of cards it stays in the text family.
`TaskCard` takes a `surface` prop for exactly that and reads it nowhere else, and it defaults to `elsewhere` because a list is the common case.
Version 3.0.0 answered the rest of that question in the two steps' own `usage` strings: `titleLarge` is the answer a screen exists to give when that answer is a judgement, such as a diagnosis verdict, and `titleMedium` is a heading inside something else, which it names down to "a task card in a list".
The app still draws the card headline at `titleLarge`, so that is an open difference between the system and the code rather than an open question, and moving it is a visible change to the day and to every list of cards.

**A control label is `titleMedium` only where the control is a primary or a choice.**
Version 3.3.0 narrowed that step's `usage` from "control labels" to "the primary and choice controls' labels", and it did it without moving the version number, which is the drift the content check above was written to catch.
The outlined button was already `titleSmall`, the step whose own sentence names it.
The one heading the broad reading had carried was the label over the free-text field at onboarding step 1, which is now `titleSmall` as well: `component-inputs.html` draws it at 14 over the field's own 17, the scale has no 14, and `titleSmall` is the nearest whole step at the weight the card draws.

**A control drawn under the touch floor reaches past its own ink; it is never grown to meet it.**
`foundations-space-shape.html` is explicit: "48 is the pressable area, not the drawn control", and "every size in a screen drawing is the drawn size and the target is 48 regardless".
It names four this app already draws under the floor, the season ring at 36 among them, and `hitSlop` is how every one of them gets there.
Two surfaces spend it today, which are that ring in `ui/icons.tsx` and the four bearing targets over the compass in `ui/onboarding.tsx`.
The plant chip under a garden plot was the third and it is gone: it stayed at `layout.labelChipHeight` while it was the way into the counted field, and reach was spent top and bottom and never at the sides so two wrapped rows of targets still cleared each other by 8dp.
A plant is a row at the touch floor now, so nothing about it needs reach at all; `component-inputs.html` reads like a rebuttal of the rule and is not, and the difference is raised in `docs/design-requests/2026-08-13-counted-groups.md`.

**A mark that promises a destination is drawn only where the destination exists.**
The captain settled it on 2026-08-12, drawing the You screen: a chevron on a row, or an arrow after a counted line, says the thing is a way through, and a mark on a row that leads nowhere is a control that does not behave.
So the mark follows the handler rather than the shape, and a row or a line with no handler is drawn as a statement in the same box, with the same type and the same hairline, and is not a control at all.
The same rule reaches the words on a row, not only the mark: the one control on a quiet day promised a surface that does not exist, and it now says what it actually does, which is open the garden.
The row counting the spaces on the You tab was corrected the same way and then went altogether, on the captain's playtest of 3 September 2026: "it just takes you to garden spaces", and a settings row whose whole act is opening a tab that is already one press away is a row that answers nothing.
`scenario-quiet-day.html` is where that wording comes from; it draws the same control as "Look at the back beds" and calls it "one quiet way in to the garden".
`CountedLine` in `apps/app/src/ui/controls.tsx` and `PickRow` in `apps/app/src/ui/pick-row.tsx` are both built that way, and each row that is waiting on a surface carries a one-line comment saying which one.
The mark comes back with the destination and nothing else about the row changes.

## The theme

**Theme is a condition, not a preference, and the condition is measured.**
Both palettes ship. Which one is drawn is decided by `apps/app/src/ambient-scheme.ts`, which is pure TypeScript with no React and no native module in it, for the same reason the day's decisions live in `day/`: the failure that matters happens on a phone in a garden.
`apps/app/src/ambient-light.ts` is the edge that produces readings, `use-theme.ts` is the hook, and `theme.tsx` is the provider every surface reads its palette from through `useScheme()`.

**The lux ceilings are data, not a threshold somebody chose.**
`sunlight-results.json` measures every foreground-and-background pair in both palettes under real illuminance and records where each one drops through its floor.
The dark palette gives out at 12,250 lux and the light one at 28,000, and `sunlight.ts` derives both from the file rather than restating them.
`LIGHT_ABOVE_LUX` is the design system's own switch threshold capped by that measurement, so the threshold can be moved down in the system and can never be moved above the evidence.
Dark is never the outdoor theme and the app enforces it.

**On iOS the gardener's setting wins when the light cannot be read.**
Captain's decision, 2026-08-09: no guessing, and no silent switch.
Android reads real illuminance from `expo-sensors`. iOS publishes no ambient light sensor, so the design system infers from the panel, and that inference needs to know that auto-brightness is on. `expo-brightness` implements `getSystemBrightnessModeAsync` on Android only, so the read fails on iOS every time, and a failed read clears the override rather than replacing the setting.
An explicit Light or Dark therefore survives untouched, and never falls back to the phone's own appearance. `apps/app/src/ambient-scheme.test.ts` is where that is held.

**The palette change is a cross fade through the incoming canvas, not two stacked trees.**
`use-theme-cross-fade.ts` holds it and `theme.tsx` draws the overlay it returns.
A literal cross fade would mean drawing the whole app twice for a fifth of a second, so instead one overlay in the colour the app is moving to covers the old palette over the first half of `theme.switchDuration`, the palette swaps underneath while nobody can see through it, and the overlay clears over the second half.
That is also why `useScheme()` lags `useTheme().scheme` for 100 ms, and why the memoised per-scheme stylesheets matter: the frame where every row restyles happens behind the cover.

**One part of the theme card is still not built**: the one-time band said on the day the first time the light overrules a setting.
It is a slot on the day's band stack and a stored value that moves one way, never to told and back, and the card writes its sentence out.
Nothing turns the behaviour off any more: the **Bright light** row was built on 22 August 2026 and removed on 3 September 2026, so the light rule runs for every gardener; see "Two rows the card had always drawn".
The sensor sampling interval in `ambient-light.ts` is a local number: the system states no sampling rate, and the constant says what it was reasoned from.

## Motion

**Every animation reads its curve and its duration from the tokens, through `apps/app/src/motion.ts`.**
The system states two curves, one for anything arriving and one for anything leaving, and `ARRIVING` and `LEAVING` are those two, built once from `motion.easing`.
`motionDuration(ms, reduced)` is the other half of the rule: when the phone asks for reduced motion every duration collapses to `motion.reducedDuration` rather than the animation being skipped, so one code path reaches one end state.
`use-reduced-motion.ts` is where that answer comes from, and it subscribes rather than reading once, because the setting can be flipped while the app is open.

**A shadow token is a pair, not a value**, so it is read through `apps/app/src/ui/elevation.ts`.
`elevation(token)` spreads the half the running platform can use.
Setting both halves is harmless until somebody tunes the one their phone throws away, which is the whole reason the rule exists.

## The two test suites

`vitest.config.ts` declares two projects, and the file extension is the line between them.

`pure` is everything the repository had before: `*.test.ts`, plain Node, no React and no React Native.
It is the great majority of the suite and nothing is allowed to slow it down or drag a renderer into it.
A rule with a decision in it belongs in a pure module, and its test belongs here.

`drawn` is `*.test.tsx` and mounts real components.
It is rooted in `apps/app`, because that is where React, React Native and the JSX runtime are declared, and it runs on `vitest-native`, which Flow-strips React Native's own source with the project's Babel preset and mocks only the native boundary.
So the components under test render the same JavaScript that ships in the app, through `@testing-library/react-native`, on Android.
The first two exist because a live defect got past the pure suite on 2026-08-10: `use-clock.test.tsx` for the day rollover, and `ui/garden/container-spec-card.test.tsx` for the have-or-need mark.
The other three cover motion and the platform split, which are the same kind of thing: `theme.test.tsx`, `ui/skeleton.test.tsx` and `ui/elevation.test.tsx`.
Three more cover the three stores, because a lost write only happens when two changes land in one tick and no pure module can hold a tick: `use-unit-preferences.test.tsx`, `garden/use-setup.test.tsx` and `record/provider.test.tsx`.
`head-strip.test.tsx` is the one that mounts `App` itself, because which view carries the head strip is a claim about the whole composition and no smaller module holds it; it stands down the leaves the app reaches at import time, which are the environment, the Supabase client, Play Services, the system bars, the bundled faces, push registration and a location fix.

**`screens/onboarding-walkthrough.test.tsx` is the one test that walks the app the way a person does, and it is the only guard against a surface nobody can reach.**
It presses controls from a fresh install to a planted garden, on the branch where the gardener refuses the location permission, and it seeds no answer and names no route.
Everything else about onboarding either calls the reducer or opens a screen by name, and the visual harness opens every surface by name, which is exactly why a completely unreachable route survived nine slices.
The four things it stands in for are all outside the app: the device's own location, the geocoder, the climate archive and the forecast.
Extend this file rather than adding a second walk.
**A walk cannot press its way through the navigator, so it presses each half.**
Every screen a stack registers is rendered under this runner and `navigate()` never moves focus, so a walk through a tab asserts that a screen exists rather than that a press reached it.
`screens/add-planting-walkthrough.test.tsx` therefore drives the Garden tab and the screen its control opens as two halves, joined by the space identifier the tab hands back, which is the whole of what the route does with it.
React Navigation is a stand-in here in full: `initialState` is ignored, a route's parameters can only come from `initialParams` on its own `Screen`, and the navigation object a screen is handed has no `popTo` on it at all.
So a route guarded on its parameters is mounted with its own two props instead, which `screens/missing-answer-routes.test.tsx` does through `GARDEN_ROUTES_FOR_TESTS`; that is the only way to give one a parameter and the only way to press the way off it.
**A drawn test that mounts anything reaching the Supabase client has to stand that call down.**
`apps/app/src/supabase.ts` reads its address out of the build's own manifest and pulls in a URL polyfill only Metro can load, so a screen that reaches it cannot be rendered under this suite.
Setting up reaches it through `onboarding/post-garden.ts`, which is why the three drawn tests that render onboarding each `vi.mock` that one module.

**A mock factory is typed only where the module is named as an `import`, and `vi.mock('./x', ...)` types nothing at all.**
Vitest carries two overloads: given a path string the factory is `ModuleMockFactoryWithHelper`, whose return is `any`, and given `import('./x')` it is `Partial<typeof import('./x')>`, so a factory answering the wrong shape fails the typecheck.
`head-strip.test.tsx` is what that costs when it is missed: three of its `./google-auth` keys answered `{ status }` where both of those unions are discriminated on `kind`, mirrored from the `useSession` mock above them, which really is on `status`.
None of the three could occur, every read of the discriminant would have got `undefined`, and nothing anywhere failed, because `pnpm typecheck` does not reach an untyped factory and that file asserts about the head strip rather than about anything a sign-in or a sign-out answered.
So write the `import` form for a new mock of a module this repository owns.
**Every other mock in the repository is still written as a path and is deliberately not swept**, because a sweep of that size is its own piece of work and because the constraint bites differently on a third-party module: `Partial<typeof import('react-native-safe-area-context')>` is a whole package's surface, and a stand-in that answers its children rather than a real component does not satisfy it.

**Do not sweep the app adding component tests.** A drawn test earns its place by covering something no pure module can express: platform wiring, or a shape the design system says two states must not share.

What a drawn test needs to know:

- `render` is asynchronous in React Native Testing Library 14, so `await` it, and drive anything that updates state inside `act`.
- The clock is one module-scope object that starts when its first screen mounts and stops when its last one goes, so a tree left mounted leaks into the next test. `apps/app/vitest.setup.ts` unmounts after each test, because the library's own cleanup only fires where `afterEach` is a global and Vitest's globals are off here.
- Reach the platform through public React Native, not through internals. `DeviceEventEmitter.emit('appStateDidChange', ...)` is how a test is the operating system, and mocking `use-theme` is how it fixes the palette without dragging in device storage and the light sensor.
- `vitest-native` replaces whole native modules with its own, and `react-native-safe-area-context` is one of them: its `useSafeAreaInsets` answers from the preset's fixed state and ignores any provider or context put around the tree. A test that needs to say what the phone reserved has to `vi.mock` the module, which `screens/sign-in-screen.test.tsx` does.
- `Animated` is a mock here, and its animations finish the instant they are started. So a duration cannot be measured by waiting, and a looping animation recurses until the stack gives out. `apps/app/src/motion.test-helper.ts` holds every animation instead: it records what each one was asked for and lets a test release them one at a time.
- The zone cannot be changed in the drawn suite. `vi.stubEnv('TZ', ...)` reaches the runtime's own timezone in the pure project and does not under `vitest-native`, so a test that has to stand in two zones is a pure test. Measured 2026-08-18.

**The engine's readers are proved against the real migrations, not against a query written for the occasion.**
`apps/engine/src/read/postgrest-over-pglite.test-helper.ts` is enough of PostgREST for `readSpaceState` and its neighbours to run unchanged over an in-process PostgreSQL, with their own select lists and their own Zod schemas at the boundary.
`garden-round-trip.test.ts` is what it exists for: a garden written by `create_garden` as the signed-in role, read back as `trellis_app`, and compared with the garden that went in.
Nothing is compared away any more: `hardening_off_days_done`, `last_hardened_off_on` and `last_watered_on` were filtered out until 21 August 2026 because they had no column, and `0031_what_the_gardener_did_on_the_day.sql` gave each one.
`jobs_done` and `supply_marks` were on that list until 21 August 2026 and are read back now, off `planting_jobs_done` and `planting_supply_marks`, which the last two cases in the file prove end to end: the gardener answers through `set_job_done` and `set_supply_mark` under their own row level security, the engine reads with its own role, and over the garden that read produced `oneTimeJobIsDone` declines the staking job and the real generator raises no acquisition job for the seed.

## The visual harness

`pnpm shots:app` photographs every app surface at the phone's own size, in both palettes, into `<out>/<surface>.<theme>.<side>.png`, and `pnpm shots compare` judges each one against a reference half of the same shape.
`tools/visual-harness/README.md` says what the comparison proves and what it does not, and `SURFACES.md` beside it names every surface.

**There are two references and they answer two different questions, so a run says which it asked.**
`--reference cards` is the default and is the design system's own drawings, so a green run means the app is drawn as the card draws it.
`--reference baseline` is the frozen photograph of the app in `tools/visual-harness/baseline`, so a green run means nothing has moved since that freeze and says nothing whatever about the design.
`known-wrong.ts` is the register of what was already wrong when those pictures were frozen, printed on the report's front page, and a change to anything it names shows as a difference that is expected rather than a regression.
`pnpm shots:proto` and `pnpm shots baseline` still exist; the first needs a prototype pull nobody has, and the second re-photographs the app and makes every current rendering correct by definition, so read the README before running it.
The prototype comparison was retired by the captain on 21 August 2026, because the prototype is a frozen artefact no machine we have can refresh, it was drawn before several settled decisions, and it had been wrong in the same seven places since walkthrough six; the cards reference is what was built in its place.

**The cards side photographs one phone specimen cut out of the card it is drawn on, and never the page around it.**
`pnpm shots cards` is that capture and `tools/visual-harness/cards/` is a vendored copy of what it reads, because reaching the design project needs a credential and CI deliberately has none.
A catalogue entry that has a specimen carries a `card` field naming the card file, a CSS selector matching exactly one `.screen`, and an optional ordered list of presses on the card's own controls; that is the whole contract for a card-backed surface, and 22 of the 30 catalogued surfaces have one.
`pnpm cards:pull --from <a fresh pull of the design project>` refreshes the vendored copy, and what it copies is derived from the catalogue rather than listed: `src/vendored-cards.ts` holds that derivation and `src/vendored-cards.test.ts` asks the same question of the checked-in copy in the pure suite.
Pulling the design project itself is firstmate's, exactly as `pnpm design:pull` is, and every write to that project is firstmate's too.

**The stylesheet assertion is part of the capture rather than something a person remembers.**
A card served without `ds-shared.css` renders as unstyled markup on a white page, which scores as catastrophic drift rather than as the missing file it is, so the run asserts in the browser that the link is there, that its sheet loaded and that the canvas is really the colour that palette declares, before any picture is trusted.
The palette is set by writing `data-theme` on the root element and clearing the card's own stored answer first, never by pressing the card's theme bar, because a press stores a choice that then outlives the run.

**An app surface the cards have no counterpart for is reported as unreferenced with its own reason, and never dropped from the report.**
`WITHOUT_REFERENCE` in `src/coverage.ts` is that list, in the shape `WITHOUT_COUNTERPART` already used for the prototype, and a surface that quietly left the report would read as coverage nobody has to think about.
**Seven of those reasons are one gap rather than seven**: three cards draw their screen as a panel laid out in the page rather than as a phone, so there is no picture of a screen for the app's to be laid over, and every one of the seven names `trellis-three-cards-gain-a-phone-specimen` as the queued request for a specimen on each.

**A picture cannot see a sentence swapped for another sentence, so the words are read as words and frozen beside it.**
Every capture writes a `.txt` of the same name holding what that screen was drawing, one line per piece of copy, taken off the page at the moment the shutter goes; `tools/visual-harness/src/words.ts` is the whole of it and the same walk answers the readiness gate, so there is one definition of what a person can read.
A pair whose readings differ has drifted whatever its pictures came to, and the changed lines are quoted in the run's own output rather than drawn.
Measured on 23 August 2026 against three copy changes that had already merged: `task-detail-expanded` scored 0.975 with its whole reason sentence replaced, `day-heat` 0.995 and `day-late` 0.996, and all three were reported as matching over the 0.86 structural floor.
**That floor is not the thing to move**, because the same calibration run has two genuinely different screens of this product at 0.855, so tightening it trades a blind check for a noisy one.
The reading carries no geometry, so a sentence moved across the screen reads as no change and the picture is what sees that; the two axes are kept apart for exactly that reason.

**A reading opens by naming the picture it was read off, so the two halves of one capture cannot come apart.**
`picture sha256:<digest>` and a blank line, written by `writeReading` off the bytes on the disk rather than off what the shutter believed it had written.
It exists because they did come apart: on 24 August 2026 all 134 baseline readings were committed sixteen commits after the pictures beside them, so on five surfaces the comparison read the new sentence against itself while the picture still drew the old one, and the run called all 134 pairs matching.
Three readers hold it up and each closes a different door.
`compare` reports such a pair as `separate` and refuses to judge it, on both sides, which fails the command whether or not it was gating.
`tools/visual-harness/src/frozen-together.test.ts` walks the checked-in baseline in `pnpm test`, so a half-freeze fails CI rather than merging; that is the one that would have caught it, because `pnpm shots compare` gates nothing and is not what merges a branch.
And `capture.test-helper.ts` writes both halves in one call, so no test builds a stamped reading by hand.
**Commit every file `pnpm shots baseline` wrote and never a subset**, which is the whole of the discipline the head enforces; it cannot stop a hand-written digest and does not try.

**A surface is reached once and photographed in both palettes from that one visit.**
The browser route used to reach every screen a second time to draw it in the other palette, which was a fifth of the whole run and judged nothing.
`apps/app/src/use-theme.harness.ts` is what makes the palette movable while the app runs, because the real hook reads the stored choice once in an effect with an empty dependency list, so a theme written underneath a running app changed nothing.
Every check the shutter makes is still made once per palette; what one visit removes is a reload.
The switch is proved before the shutter opens, by asking the app's own frame what colour it is filled with until it answers that palette's canvas, because two pictures of one palette filed under two names is the failure this harness exists to refuse.
`tools/visual-harness/src/palette.ts` is that reading.

**One visit costs a repaint, because the browser carries a raster over from the palette before it.**
`tools/visual-harness/src/repaint.ts` is that repaint and `docs/visual-comparison-capture-determinism-2026-08-29.md` is the whole measurement.
The second picture of a visit was taken off tiles the browser had already composited for the first palette, so `garden-index-foot.dark` answered with one file when it was reached on its own and a different one when it was reached through a switch, at 47 pixels of 334 544 and every one of them on an antialiased rounded edge.
It is the instrument rather than the app: the two pages agree on the words, the router's title, the geometry claim, the scroll offsets, every computed style to four decimals, the running animations and the cross fade overlay, and four screenshots of either one are byte identical.
So the page is hidden and shown again in one task with a forced layout read either side, then two frames are waited for, once per picture between the scroll and the wait that follows it.
Nothing was refrozen for it: the 23 frozen pictures holding the carried state all score 1.000 and 1.000 anyway, and `pnpm shots baseline` refreezes everything or nothing, so a refresh taken to settle them would have absorbed whatever else the catalogue was holding.
What it was holding is "Every difference is accounted for before a refreeze" below.

**`diary-loading` reproduces, and what pins it is the app being asked for no movement rather than anything done to the page.**
`Skeleton` in `apps/app/src/ui/skeleton.tsx` is an endless opacity pulse driven by an `Animated.Value`, so it has no end state to settle at, `document.getAnimations()` cannot see it and nothing can pause it: three captures at one commit gave six distinct files, differing by up to 27 756 pixels of 334 544 inside the skeleton block alone.
`apps/app/src/use-reduced-motion.harness.ts` is the answer and it is one line of judgement: a picture is a still frame, so the browser route says the phone is asking for less movement.
The skeleton already draws a still state under that answer, at `PULSE_TO`, and every other animation in the app collapses to the same end state rather than a different one, which is what `motionDuration` is for, so nothing a picture draws moves because of it.
On a phone it delegates, for the reason `read-build-identity.harness.ts` does: reduced motion is a real accessibility answer a handset gives truthfully.
Measured on 29 August 2026: three captures before it gave six distinct files, and seven captures after it gave one file per palette, with the whole surface falling from 38 seconds to 9.

**So no surface asks the shutter to open on a moving page, and the permission that let one is gone.**
`movementAllowedOn` in `app-web.ts` declared `diary-loading` the exception and `AllowedMovement` in `chrome.ts` carried it; both are removed, along with `Stillness.animated`, which counted what the exemption let through.
The measurement that argued for it is kept on `waitUntilStill`, because it is the reason the exemption existed: on 23 August 2026 that surface paid the whole twenty second ceiling twice over and reported `never went still` in both palettes.
A permission nothing sets is one that cannot be relied on to still work, and the invariant it broke is worth more: a screen that has quietly started moving when it should not is a defect, and every surface is now held to a page that has stopped.

**Every difference is accounted for before a refreeze, because a refreeze records whatever it is pointed at.**
`pnpm shots baseline` makes every current rendering correct by definition, so a difference nobody read is a difference nobody will ever read.
The pass of 29 August 2026 is the worked example, and it read two measures rather than one, because they answer different questions and on that day they barely overlapped.
`pnpm shots compare` judged 142 pairs, called 136 of them matching and named 6: `season-sheet` in both palettes, and `garden` and `garden-foot` in both, where the words changed under a picture that is byte identical because the rows that moved are below the fold.
A byte comparison of the pictures alone named 31, and `season-sheet` is the only surface on both lists.

**The six the comparison named are one cause, and the app is right about every one of them.**
The committed seeded season has moved four times since `ec62341` froze most of those pictures, and `season/sheet.ts` once, so a staking job's window is a day later and sorts after the pinching job, and one sheet row reads `Early Oct` where it read `Ongoing`.
Two of the six carry that in the picture as well and four carry it in the words alone, which is the half a picture cannot answer for and the reason the reading is frozen beside it.

**The 31 the comparison did not name are where the defect was.**
23 are the carried raster `repaint.ts` closed, and each comes back at 1.000 and 1.000 the moment its picture is retaken; 2 are `diary-loading`, which is the two paragraphs above; 2 are `season-sheet` again; and 4 were a defect.
`garden-purpose` and `onboarding-purpose` in both palettes drew the tick on a marked choice 137 pixels in from the far end, where `garden-plot.html` draws it and where the frozen picture had it.
`e33a773` is the cause: it wrapped the choice's words in the row that holds the working pips and left the `flexGrow` on the text inside that row, and only a direct child of the body can absorb the room the body has left over, so nothing did.
All four scored shape 0.998 and colour 1.000 with their words unchanged, so the run called every one of them a match, which is what a picture comparison is worst at: a mark that moves inside a row it fits in moves almost no pixels.
So the pass produced a fix in `apps/app/src/ui/controls.tsx` and a case in `ui/purpose-choices.test.tsx` before it produced a refreeze, and three of those four pictures then came back byte identical to the baseline that had been calling them a difference.
That case lives in `apps/app/src/ui/controls.test.tsx` from 11 September 2026, because the purpose question left the product and took the component that file was named for; the measurement above is the reading of 29 August 2026 and is left as it was taken.
`pnpm shots compare` reports and does not gate, so none of that would have failed anything: reading every difference is the whole of what stands between a refreeze and a defect recorded as correct.

**A wave of branches refreezes once, on `main`, after the whole wave has landed**, which is firstmate's decision of 6 September 2026 over the five branches the captain's playtest of 5 September produced.
`pnpm shots baseline` refreezes every surface or none, so a branch that takes one while its neighbours are changing surfaces of their own writes their old renderings back in beside its new ones, is overwritten by the next branch to take one, and conflicts on the way in.
So a branch of a wave names the baselines it invalidates and leaves them, the refreeze is filed as a piece of work of its own, and reading every difference before it is taken is part of that pass rather than something the deferral sets aside.
Naming them is what keeps this a decision rather than an omission, because nothing anywhere fails while a baseline is stale: `pnpm shots compare` reports rather than fails, and `frozen-together.test.ts` still passes, since each picture and its reading were frozen together and neither half has moved.

**What that wave leaves stale as of 6 September 2026 is named rather than counted, and each branch names its own.**
`season-sheet`, `season-sheet-garden`, `diary`, `diary-filed`, `diary-loading` and `garden-setup` each hold copy the playtest removed, and each is stale in both palettes: the sheet's `Zone 5a · week N of M`, the diary's `Everything, everywhere.` and the container spec card's `Why a <container> that size?`.
The settings branch invalidated `you`, `account`, `account-working`, `account-failed` and `garden-settings`, which is ten frozen files across the two palettes, and `daily-message`, `daily-message-off`, `daily-message-refused`, `place` and `time-budget` left the catalogue with the screens they photographed.
The onboarding branch invalidates every frozen picture of both setting-up flows, in both palettes, because the counter over each of them now reads one step fewer and the question ordinal inside the container step is gone: `onboarding-live`, `onboarding-town`, `onboarding-found`, `onboarding-grow`, `onboarding-greenhouse`, `onboarding-question-1`, `onboarding-how-many`, `onboarding-question-2`, `onboarding-time`, `onboarding-plants`, `onboarding-shortlist`, `add-space-grow` and `add-space-name`.
`onboarding-question-3`, `onboarding-question-4`, `onboarding-question-5`, `onboarding-read-back`, `onboarding-facing`, `onboarding-purpose` and `onboarding-growing` left the catalogue with the screens they photographed, and `onboarding-sun` is the one surface that branch adds with no frozen picture at all, so the refreeze takes it for the first time rather than replacing one.

**The message branch of 11 September 2026 invalidates five surfaces in both palettes, which is ten frozen pictures and the ten readings frozen beside them**, and it takes no refreeze of its own for the reason above.
`signin-failed`, `account-failed`, `notice-failed`, `notice-refused` and `garden-out-of-reach` each draw a ruled message, and every one of them now draws it on the hue's own surface at `radius.sm` with no shadow where the frozen picture has it on `bg.raised` at `radius.md`.
No word on any of the five moved, so each reading is stale only in the `picture sha256:` line it opens with, which is what `frozen-together.test.ts` reads.
**Nothing in the five is a picture of a message that has left**, because `apps/app/src/message/use-linger.harness.ts` holds a message still under the browser route: the shutter opens well past the four seconds the shortest message stands for, so without it every one of those pictures would be a picture of the surface the failure had already gone from.

**The overview of 11 September 2026 leaves four pairs stale and no more, and which four was measured rather than assumed.**
`garden-index` and `garden-index-foot` hold the column of ruled rows the overview replaced with cards, and the outlined control at the foot of that list where the card that adds a space now stands.
`garden-space` and `garden-plant` hold the switcher row under a space, which went with the rung it was the whole of; both stand on the three-space fixture, which opens on the overview now, so each is reached by pressing the back beds card rather than by the tab landing on the bed.
Each of those four is stale in both palettes and nothing else is.
`garden` and `garden-foot` are not, because the one-space garden still opens on its bed and the add control under it is drawn where the switcher's own add card was drawn: the row it replaces was a horizontal scroller centring its content on the cross axis and starting it at the leading edge, and the row that replaces it is a column starting at the same edge, so the control lands in the same place.
`garden-allotment`, `garden-allotment-quiets`, `garden-waiting`, `garden-crowded` and `garden-setup` all stand on gardens of one space, so none of them ever drew the switcher or the index at all.

**The space's own settings view of the same day supersedes the last two sentences of that reading, and leaves six surfaces stale.**
`garden` and `garden-foot` are stale after all, because the row under a space is deleted rather than redrawn: the paragraph above read the add control as landing where the switcher's own add card had been, and there is no row under a space at all now, so the foot of a one-space garden is the add-a-plant control and nothing else.
`garden-space`, `garden-allotment` and `garden-crowded` are stale with them, because every opened space carries a gear in its bar, a pencil beside its title and a list of cards where it drew ruled rows, and the block of rows headed `This space` at its foot is gone.
`garden-settings` is stale because its first group is headed `Environment` where it was headed `Conditions` and the purpose row under it is gone.
Each of those six is stale in both palettes, and `garden-foot` is re-keyed as well as stale, because the surface it names is reached by a different control.
`garden-purpose` is orphaned rather than stale: the screen it photographed left the product, so the entry left the catalogue and `onboarding-5` is an unreferenced card in `WITHOUT_REFERENCE` from that day.
`garden-name`, `garden-resting`, `garden-plant`, `garden-waiting` and `garden-setup` are not stale, because each is a screen one press behind the space rather than the space itself and none of them moved.
**No surface in the catalogue photographs the add-a-plant view at all**, so the redraw of that screen the same day invalidates nothing and is covered by its own tests alone.

**The notifications branch of 11 September 2026 names its own on the same rule.**
`you` is stale in both palettes, because the tab's `Notifications` group is one row named `Messages` where it was two answers and an hour.
`you-message-off` and `you-notifications-off` left the catalogue with the tab states they photographed, and neither had a frozen picture, so nothing is left behind by their going.
`you-hour` is the one surface that kept its name and changed what it stands on: the hours are reached through the tab's own row now, so its steps press twice.
`you-notifications`, `you-notifications-message-off`, `you-notifications-frost-off`, `you-notifications-refused` and `you-none-delivered` are the five the branch adds and none of them has a frozen picture at all, so the refreeze takes each for the first time.
`you-notifications-frost-off` is the one worth looking at first, because it is the picture of the defect the captain reported: a frost warning switched off.

**The catalogue branch of 11 September 2026 leaves one surface stale, and it is the one the whole change is drawn on.**
`onboarding-plants`, in both palettes, because the three-group list it holds is what that screen stopped being: the app draws a searchable, filterable catalogue of every plant there is, each card coded by its status and ticked and crossed against this garden.
The search field's own drawn label is part of that staleness rather than a second one, because it costs 29dp of chrome at every width, so the frozen picture shows an unlabelled box with everything under it 29dp higher than the app now draws it.
No other surface moves, because `onboarding-shortlist` and the two flows that add a plant all draw `ShortlistBody`, which this branch leaves where it was.

**The time-investment branch of 11 September 2026 names its own on the same rule, and `you` is stale for its reason as well as for the notifications branch's.**
The second row under `Garden` is named `Time investment` and states a figure where it was named `Weekly time` and stated a band, so both pictures and the two readings frozen beside them disagree with the tab for a second reason.
`you-time` is the one surface that kept its name and changed what it stands on: it was a sheet of five bands drawn over the tab and it is a pushed route titled `Time` carrying a dial and two stacks, and it has no frozen picture at all, so the refreeze takes it for the first time rather than replacing one.
`onboarding-time` is untouched, because setting up still asks the five bands.

**The container a gardener can add, of 11 September 2026, names its own on the same rule, and it is one control at the foot of a bed.**
`ADD_A_CONTAINER` stands under `ADD_A_PLANT` in `ui/garden/space-view.tsx`, appended to the space's own column, so nothing above it moves and every picture that reaches those controls holds one more of them.
Five surfaces in the catalogue draw a space view, which are `garden`, `garden-space`, `garden-allotment`, `garden-crowded` and `garden-foot`; `garden-waiting` and `garden-plant` open a plant off one, and `garden-setup` is a screen behind a control, so none of those three draws the foot at all.
`garden-foot` is the one of the five its own steps scroll there, so it is stale in both palettes by construction, and which of the other four has the controls inside its frame is a difference for the refreeze pass to read rather than something this branch can assert without a capture.
**All five are stale on this merge whatever that capture says**, because the space's own settings view of the same day put a gear in the bar, a pencil beside the title and a card per plant where each of them drew ruled rows, and took the block at the foot away; see "The space's own settings view of the same day supersedes the last two sentences of that reading" above.
So what the hedge above still decides is how much of each picture moved rather than whether it moved at all.
**The rest of what this branch draws is photographed by nothing**, which is stated rather than left as a silence: the screen that adds a plant is three blocks and a plant list where it was a chip row, the container's own settings gains a `Volume` row, and the card at the foot of the add-a-plant flow now stands or leaves according to what the bed said.
The catalogue holds no surface for any of the three, so each is a change with no frozen picture to invalidate and none for the refreeze to take either.

**The shortlist row that reads, of 12 September 2026, names two surfaces and both were already on this list for other reasons.**
`onboarding-shortlist` is stale in both palettes and it is stale in every part: the carried crops are merged into the one list, so the `Already ticked` heading and the group under it are gone, each row carries a small control at its head instead of a tick box, the written description is replaced by the condition marks the catalogue draws, a two-ended legend stands under the season bar, and the foot reads `Add plants` where it read `Plant the two I ticked`.
`onboarding-plants` is stale in both palettes for the greyed card of a crop the gardener has taken, which draws `bg.sunken` at `elevation('flat')` and says `Already added` where its control stood; the catalogue branch of 11 September 2026 had already named that surface for the whole view it replaced, so the refreeze takes one picture answering for both.
**The room a container has for a crop is photographed by nothing**, which is stated rather than left as a silence: it is drawn on the flow that adds a plant, the catalogue holds no surface for that screen, and both onboarding flows pass none because neither has a real container in hand.
The `Add more` form's own three room sentences moved on the same merge and are photographed by nothing either, for the same reason: the catalogue holds no surface for that form, so the words are held by `add-more.test.ts` and `adding-more-reaches-the-season.test.tsx` alone.

**The comparison runs on the pull request and never again on the merge.**
It carried a `push` trigger until 23 August 2026 and so cost two full captures per merged change, and it gates nothing, so the second report was one nobody was waiting on.
`.github/workflows/ci.yml` keeps its push trigger and that is not an inconsistency: a `pull_request` run tests the branch merged into the base as the base stood when it started, so a change that lands first makes that merge stale and only the merge run tests what is really on `main`.
That argument is about a gate, and a report is not one.

**Nothing under the harness reads the wall clock, and both pinned clocks are local rather than UTC.**
`apps/app/src/use-clock.harness.ts` answers a fixture's own instant where a surface names one and `SEEDED_CLOCK` everywhere else, so no picture moves with the calendar.
`localInstant` in `apps/app/src/garden/harness-garden.ts` builds both from local calendar fields, because the app reads the device's own day and its own share of the day, so one fixed UTC instant is a different date and a different notch position in Seoul from the one it is in Chicago.
Chrome cannot be told to answer a chosen timezone from here: it is reached through a bridge process that outlives any one run, so `TZ` on a command never gets to it, measured twice on 2026-08-22.

**A date pinned against one of those clocks belongs to that clock, and the two freshness bands are the case that proves it.**
`notice-offline` and `notice-stale` ask for their band by name through `apps/app/src/notice.harness.ts`, and the day it timestamps them with has to be a Saturday inside the week before the day they are drawn on, because `component-states.html` and `scenario-add-space.html` both draw a Saturday and `nearDayName` names a day by its weekday only inside that week.
Those two name no fixture garden, so the day they are drawn on is `SEEDED_DAY` and not `HARNESS_TODAY`.
The date was pinned on 17 August 2026, when the harness had one clock and every surface stood on 15 April 2027, and `SEEDED_CLOCK` moved these two onto 20 August 2026 on 22 August without moving it with them.
Nothing showed for two days, because the band named its day with `weekdayName`, which names any date's weekday however far off it is; `nearDayName` replaced it on 24 August and the band then read `I have not been able to check your weather since 17 Apr` over a screen headed `Thu 20 August`.
That is a state the product cannot be in at all: `lastForecastDateBy` answers the last forecast row at or before today, so a last-known day is never ahead of the day it is said on.
`apps/app/src/notice-harness-pin.test.ts` is the gate on it, beside the one `garden/harness-clock-pin.test.ts` already holds `SEEDED_DAY` in.

**A stand-in that works a value out from the clock is the same defect one step quieter, and `onboarding/harness-answers.ts` is where that half now lives.**
A pinned date is at least written down as a date, and a derivation is not, so nothing about it looks like a clock at all.
`use-onboarding.harness.ts` picked its seeded shortlist ticks by calling `now()` from `clock.ts`, so the crops the onboarding screens open with were chosen against the real calendar while every one of those screens is drawn at `SEEDED_CLOCK`; no onboarding surface names a fixture garden, so the two had disagreed since the clock was pinned on 22 August 2026.
Measured through the real modules on 5 September 2026: the seeded bed offers `radish` on every day from 20 August 2026 to 30 August and nothing at all from 4 September, so `onboarding-plants` lost its whole `Already ticked` group and `onboarding-shortlist` drew the foot that says nothing is ticked, on the morning of 4 September, with nothing in the app having changed.
**The pin cannot live in the stand-in**, because a stand-in's import graph reaches React Native and the pure vitest project cannot load one at all, so the half that decides moves into an ordinary pure module in the shape `garden/harness-garden.ts` already takes, and `onboarding/harness-answers-pin.test.ts` holds the day there.
Three of that test's four claims fail on the old reading, and the fourth is the one that says the picks move with the day at all.

**`--capture` never refreshes a picture that is already on disk.**
`missing` fills gaps and nothing else, and only `all` re-takes a picture that is already there.
So `pnpm shots compare --capture missing` after a code change judges the picture from before it, which reads as a change that did nothing.

**`--via device` drives the captain's own phone rather than photographing whatever is open, and it is the only route that sees more than one width.**
Maestro writes one flow per picture, the phone is walked to the surface, and the shutter opens only after two checks the route cannot be asked to skip: the tab bar proves which surface is on screen, and `dumpsys window` proves the app is the focused window.
The second is privacy rather than correctness, and it runs per picture: a blind capture takes a picture of whatever is open, and when this was first measured that was WhatsApp.
A locked phone is named and the run stops, because unlocking somebody else's handset is not a step a harness takes.
Three facts about the captain's handset are load bearing and are written up in `tools/visual-harness/README.md`.
It is a fold with two panels at 707dp and 369dp, so both are photographed, the side label carries the width, and a capture is never resampled onto the 412dp the design system draws.
A logical display id is not a screen: the window manager calls whichever panel is in use display 0, so `screencap -d` is given the physical `uniqueId` instead.
And most of the catalogue cannot be reached at all, because a stand-in is chosen by a mark the browser route writes from outside the app and the store holding those marks on a phone is inside the app's own process; `SURFACES.md` counts what each route reaches and refuses each one by name.

**A surface may never be keyed to a sentence the seeded season can move.**
That season is real data replayed against the wall clock, so which job the day opens on changes as the weather in the committed recording does.
On 19 August 2026 a heat run moved it, and `task-detail`, `task-detail-expanded` and `diary-filed` were all keyed to the words of the job of the day before: two went looking for a card that was not there, and the third held the whole run for ten minutes waiting on an entry that was never going to be filed.
A surface that needs the job's own words stands on a fixture garden that states the job, which is `sowing` in `apps/app/src/garden/harness-garden.ts`, and `keyedToAJobNobodyStated` in `tools/visual-harness/src/surfaces.ts` is the catalogue check that keeps it there.
The shutter's own wait is half a minute rather than ten, because the bundle, the paint, the readiness gate and every press are already behind it, so the next surface of this class fails in seconds with both the sentence and the screen named.
A fixture surface cannot be driven on a phone, so those three left the device route with it; `SURFACES.md` states that trade.

**The divergence register is empty, and the bar for the first entry back is higher than it was.**
`tools/visual-harness/src/divergences.ts` is the register and `register.ts` is its rules.
Eleven entries excused the places where the app and a prototype drawing were meant to differ, and all eleven went with that comparison on 22 August 2026: two captures of one surface from one commit are the same picture.
A difference between two of them is the instrument being unsteady rather than the app disagreeing with a drawing, so the answer is to fix the capture rather than to excuse it.

**The browser antialiases the two sides differently, so the harness turns subpixel text off.**
Chrome picks text antialiasing per page: the prototype is a plain document and gets LCD subpixel rendering, the app is composited by `react-native-web` and gets greyscale, and every glyph edge is therefore coloured differently before either side has drawn anything wrong.
Measured 2026-08-18: the prototype photographed against itself, same page and same browser, scored colour 0.727 where it can only be 1.000.
`chrome.ts` starts the browser with `--disable-lcd-text` through the `CHROME_DEVTOOLS_AXI_CHROME_ARGS` variable it already forwards.
**The checked-in baseline is part of that setting**, because both sides of a pair are pictures taken with it: with the flag on one side only, a pair of identical chrome scored colour 0.922 instead of 1.000.
Change anything about how the browser draws and re-run `pnpm shots baseline` in the same change.

**A component that fills its parent through style alone is drawn wrong in the browser, and the harness photographs it.**
An `svg` element that states no width has an intrinsic width of 300 CSS pixels, and an absolutely positioned replaced element takes its intrinsic width whatever its insets say.
So the window bar's spent hatch painted a flat 300 pixels however much of the window was really spent, and the picture the harness took said so.
Measured 2026-08-19 on the task detail view: the notch stood at 22 per cent of the track and the hatch behind it ran to 81.
Every other `Svg` in `apps/app` already states `width` and `height`, including the two that fill their parent, so state both on a new one rather than leaving it to `StyleSheet.absoluteFill`.

**Width is an axis of the capture, and `--frame` is how another one is asked for.**
`pnpm shots:app --frame 360x800,412,707x823,823x707` writes four sets in one run, and every picture away from the drawn 412 carries the width in its name as `tasks@707.light.app.png`.
Both figures are taken rather than the width alone, because a panel rotated is a different height too.
The flag is the browser route only: `--via device` photographs the panels a handset actually has and refuses a frame rather than ignoring one.

**The app has a web target now, and it exists only for this.**
`platforms` in `app.config.ts` names `web`, and `react-dom` and `react-native-web` are devDependencies of the workspace root.
Nothing is built or shipped for the web.
Both changes move the EAS fingerprint, so the first shipping run after they landed builds an APK rather than publishing an update.

**Adding a space is photographed by naming the flow in front of the screen.**
`another-space/Grow` and `another-space/Name` are the two of its five screens with a picture: the one screen the two flows draw differently, and the one screen only this flow has.
Only the Garden tab reaches that flow, and only from a garden a browser has never had.

**A surface names which fixture garden it wants, and `harness-garden.ts` holds them all.**
`index`, `three-spaces` and `allotment` are the three gardens the design system's own garden cards draw, one per rung of its ladder: the seven spaces `garden-scale.html` sorts into an index, the three `garden-plot.html` draws, and the one space of fourteen containers `garden-scale.html` opens on rung three.
`crowded` is one space of twelve beds and `garden-crowded` is its only surface: it is the count the plain list has to stay readable at, and until 3 September 2026 it was the one picture of what a drawing did when everything a space held had to fit one fixed box.
Six `status-*` gardens each put one job under one status on the day, and `sowing` puts the one job the three surfaces behind a card are reached from.
`waiting` is one bed holding one cantaloupe the calendar has not reached yet, and `garden-waiting` is its only surface: the seeded season is a week of August with everything already growing, so nothing in the app's own garden waits on a sowing and the sentence that says when one opens could not be photographed at all.
It photographs the plant rather than the bed from 3 September 2026, because that sentence moved onto the plant's own screen along with everything else about one plant.
Its two dates are read out of the same `sowingOutlookFor` judgement the engine writes them from rather than typed into the fixture, and the fixture throws rather than falls back if that crop ever stops having a sowing ahead of the harness's own day.
`resting` is one bed the rain is about to water on a day releasing nothing at all, and `day-resting` is its only surface: the seeded recording's rain never covers what a crop needs, so the app's own season holds one watering back for a can and none for rain, and the whole of the quiet day's reason could not be photographed.
Its horizon is read off the crop record's own watering cadence at the stage the plant stands on, and it throws the same way; `harness-garden.test.ts` sweeps the day it is drawn on hour by hour, exactly as it does for the six status fixtures.
`SURFACES.md` counts them and says which surface stands on which.

**The fixture garden plants what the prototype planted, out of the whole curated catalogue.**
It reached only the seeded season's three crops until 2026-08-18, and four garden pairs were excused 85 per cent of their picture on that ground, which had been false since the catalogue landed on 12 August.
`harness-garden.ts` now takes its records out of `CROP_CATALOGUE` narrowed to what its own spaces plant, which is the shape `restore.ts` hands the real app, and it names in a comment each of the seven crops the repository has not curated and the curated silhouette standing in for it.
The four entries are gone from the register and those pairs are judged whole again.
`docs/visual-comparison-garden-2026-08-18.md` holds the run, and its control column is the point: correcting the crops moved the measure by less than a hundredth, so the crops were never what those pairs were failing on.

**Onboarding is photographed by naming the screen, not by walking to it.**
Every screen after the first sits behind a device location fix and two network lookups that a browser does not have, so `apps/app/src/onboarding/use-onboarding.harness.ts` opens the real flow on a named screen with the seeded garden already answered.
The reducer, the route table and every screen in the picture are the real ones.

**Sign-in and sign-out are photographed by naming the state, not by signing in.**
Both cards draw four states each and only one of the eight is reachable in a browser, because every other one is behind a real Play Services call.
`apps/app/src/google-auth.harness.ts` answers whatever the surface's `authAt` names, and delegates to the real module off the flag.
Both screens, both controls and every sentence in the picture are the real ones, and the two failure sentences are imported from the modules that produce them rather than retyped.

**A picture says nothing true about the network until the harness asks a host the page can reach.**
The app probes the Supabase address, and a page served from localhost cannot make that request at all, so every capture carried "No signal here" across the top of it and the app was right about the browser it was in.
`apps/app/src/use-reachability.harness.ts` asks the host that served the page instead, through the same `apps/app/src/probe-host.ts` the phone uses, so what a picture says about signal is measured rather than seeded and a run with no dev server still draws the band.
`docs/visual-comparison-offline-band-2026-08-22.md` is the re-measurement of the register once that false band was off.

**A picture says nothing true about the day either, until the clock agrees with the fixture the surface is standing on.**
Every fixture garden pins its season to 15 April 2027 and the app read the real clock, so `noticeFor` correctly reported a forecast eight months ahead as unchecked and every fixture surface swapped the offline band for the stale-weather one.
`apps/app/src/use-clock.harness.ts` answers `HARNESS_CLOCK` where a surface names a fixture garden, and the real clock everywhere else, so a genuinely stale forecast still draws the band and `notice-stale`, which asks for that band by name and stands on no fixture, still draws it.
Which fixture was asked for is read in one place, `apps/app/src/garden/harness-garden-asked.ts`, because the garden's stand-in reaches the clock's through the real hook between them and a flag read inside either would close that ring at module load.
`docs/visual-comparison-fixture-clock-2026-08-22.md` is that run.

**What proves the app is ready is `tools/visual-harness/src/ready.ts`, and it is the router rather than any sentence.**
A surface with no steps is already the one the harness asked for, so it waits on its own `drawnWhen`: the sign-in screen's returning variant draws Welcome back and none of the first run's prose, so a run that waited on the signed-out home sentence waited its whole ten minutes out on a screen that was already on the display, then reported a bundling failure.
Measured 2026-08-12, and it is the same failure onboarding already had a special case for.
A surface with steps is reached by pressing them, and for the signed-in half the gate is `Tasks` in the document title, which React Navigation writes from the innermost focused route on the web.
Two sentences were tried there and both failed for the same reason: the tab bar's own labels are on every signed-in screen, so the gate passed on whatever screen was up (2026-08-11), and `Not today` is a deferral control on a task card, so the crowded fixture's empty day never drew it and `garden-crowded` could not be photographed at all (2026-08-16).
A signal that depends on what a fixture's season holds is not a signal about the app being up.
Never gate on product copy the day can decide; the title is the app's own claim about which screen is on top, and the harness already checks it after the steps.

**A surface whose groups wait on reads of their own names one row per gated group, and one line could not do it.**
`drawnWhen` takes an array of lines as well as a single line from 6 September 2026, and an array asks for every one of its elements at once; the single-line form behaves exactly as it did before, so an entry that names one line is untouched by it.
The You tab is the surface that has it, because its groups arrive separately: `gardenRows` answers with the place alone until the account's own week is read, `NotificationsGroup` answers nothing until the account's reach is, and `DisplayGroup` answers nothing until both of the handset's own answers are.
So any one row proves whichever read that row waits on and says nothing whatever about the other two, and a run gated on one of them can photograph that tab with the whole of `Notifications` missing and `Garden` cut to its first row.
Re-gating on a different single row is the same defect narrowed rather than closed, which is why the mechanism moved rather than the string.
The `Account` group needs no row of its own, because `accountRows` states the session that mounted the tree and carries no read, so three rows are named where four groups are drawn.
`tools/visual-harness/src/surfaces.test.ts` holds every element of an array against the copy modules `DRAWN_SOURCES` names, since each element is a separate claim about the app's own words and a check that read the first would leave the rest to drift.

**A stand-in names its own file, and it is the only import in the app that names one.**
`metro.config.js` resolves `x.harness.ts` in place of `x.ts` under the harness flag, and the stand-in reaches the module it replaced by writing `./x.ts` rather than `./x`.
The rule is written against the request and never against the file that wrote it, because Metro caches a resolution under the importing file's _directory_: `src/app.tsx` and `src/use-season.harness.tsx` both asking for `./use-season` share one cache entry, so the redirect the app earned was handed to the stand-in and it imported itself.
The app then died at load with `Maximum call stack size exceeded`, drew nothing at all, and the harness reported it as a bundling failure after waiting the full ten minutes out.
Measured 2026-08-12; the served bundle held `src/use-season.harness.tsx` carrying its own module id in its dependency list and no `src/use-season.tsx` anywhere.
`eslint.config.mjs` exempts `*.harness.ts` and `*.harness.tsx` from the no-extension rule for exactly this, and nothing else.

**The harness flag decides which stand-in is in the bundle; the platform decides what it answers where no state was named.**
`apps/app/src/harness-device-storage.ts` is a seam with nothing in it, imported first in `index.ts`, and the stand-in beside it puts a synchronous in-memory `Storage` on `globalThis` before any other module body runs, because a stand-in reads storage while it is being imported and imports evaluate in order.
That is what makes the flag reach a phone at all: Hermes has no `localStorage`, so until 19 August 2026 all nine of the stand-ins that answer a mark had only ever read through their own `catch`.
Seven of them delegate there and were merely dead, and four answered something instead, each making a device picture less true rather than more, so each now reads the platform too.
`safe-area.harness.tsx` and `read-build-identity.harness.ts` state what a browser cannot measure and leave a phone to answer for itself; `notify/use-permission.harness.ts` and `you/reach-account.harness.ts` answer the read a browser cannot make and hand a phone's to the real module.
`session/store.harness.ts` is the same rule inverted: a browser keeps the app's own store, because the route seeds a stub session into it from outside, and a phone holds that same stub in memory because nothing outside the app can write its keystore.
None of it is in a shipped bundle and `apps/app/harness-inertness.test.ts` is the gate: the seam compiles to an empty module body, and no real module anywhere in the app names a stand-in.

**The browser can only write into the system temporary directory.**
It takes the picture from its own sandboxed process, so `chrome-devtools-axi screenshot` anywhere else prints the path, exits 0 and leaves nothing behind.
Measured on 2026-08-12 against `$HOME`, the repository, a treehouse worktree and `/run/user/1000`, none of which it can write and all of which the shell can.
`screenshot` in `src/chrome.ts` captures into `os.tmpdir()` and copies the file out, so `--out` still takes any directory.
Never point the browser straight at the destination.

**The focus ring is in every picture reached by a press, and `blurTheLastPress` does not take it off.**
Measured 2026-08-12 across four surfaces in both palettes, and a second call after the last step had settled changed nothing.
The app draws its ring off React state cleared by `onBlur`, and React listens for `focusout` rather than `blur`, so dispatching that event is the next thing to try.
It is a harness artefact and no picture is wrong about the app because of it, but it is a difference a reviewer will name.

**Both sides are drawn in one pinned sans face, served out of the harness.**
Neither side names a file for its text: the design system leaves the text face to the platform, and react-native-web fills the app's silence with a stack of its own, so on this machine the prototype reached DejaVu Sans and the app reached Liberation Sans and every prototype string was about 15 per cent wider than the app's.
`tools/visual-harness/src/pinned-face.ts` serves one committed Roboto to both pages and rewrites every sans declaration to it, then proves the page took it rather than assuming; the serif is untouched because it was already one file on both sides.
Nothing in the product changed and nothing on a phone reads it.
`--face-port` moves the server off 4322, which a second worktree capturing at the same time needs.

**One check the harness makes is not about words, and it is the only one that can see a geometry.**
`tools/visual-harness/src/proof.ts` reads a computed value off the page between the title check and the shutter, for the surfaces whose whole subject is a shape rather than a sentence.
Text cannot tell a band with a boundary and a mark from a coloured rectangle with neither, because both draw the same sentence.
It is a staleness guard rather than a measurement: what a picture is judged on is measured off the picture, and this only refuses a capture taken against a bundle Metro cached before the change.

**A signed-in surface either holds the seeded season or names what the read of the garden answered.**
Those are one gate rather than two: the app asks the database for a garden wherever the device holds none, and the harness's session is a stub no real project can decode, so a surface that withholds the season and names no answer draws the garden-read failure screen where its own screen belongs.
That took all eighteen onboarding pairs off the comparison for a day on 18 August 2026, because the run then waited its whole ten-minute deadline out on the first of them and failed, taking the rest with it.
`readsTheRealDatabase` in `tools/visual-harness/src/surfaces.ts` is the rule and `surfaces.test.ts` runs it over the catalogue, so the next omission is a failed test rather than a lost day; `GARDEN_OUT_OF_REACH_SCREEN` in `ready.ts` is the second half, which ends such a wait in seconds and names the two files to fix.
It watches every heading that screen can draw rather than one of them, because which one a fall-through reaches is decided by the fault the real read met; `GARDEN_OUT_OF_REACH_HEADINGS` in `surfaces.ts` is that set, and `garden/read-failure.test.ts` is what holds it against the app's own copy.
`apps/app/src/garden/restore.harness.ts` is keyed on the read's own three answers so a fourth cannot be added without covering it.

**Neither command belongs in `ci.yml`.**
They start servers and a browser, and that workflow is deliberately one that needs no service and no credential.
The comparison is taken on the maintainer's own machine instead, by `pnpm shots compare --capture all`, and `.github/workflows/visual-comparison.yml` is kept on `workflow_dispatch` alone for a run somebody asks for by hand; see "Continuous integration".

**Two versions stand between a commit and a picture, and the workflow pins both.**
`chrome-devtools-axi` is the wrapper the harness spawns by name and `chrome-devtools-mcp` is the browser server that wrapper talks to, and the wrapper resolves its server per spawn: the `CHROME_DEVTOOLS_AXI_MCP_PATH` variable, then a global install, then `npx -y chrome-devtools-mcp@latest`.
A clean runner has neither of the first two, so pinning the wrapper alone protected nothing that draws a picture and every run pulled whatever was newest that morning.
`chrome-devtools-mcp@1.8.0` published on 25 August 2026 and made `pageId` required on every tool call, which the wrapper does not send: `snapshot` answers `MCP error -32602` and **`screenshot` prints its destination path, exits 0 and writes no file at all**, so the failure reads as a picture rather than as an error.
Both are pinned in the workflow's `env` block, the server is installed globally where the wrapper's own auto-detection finds it, and a step ahead of the capture asks `resolveTransportSpec` what the wrapper would really spawn and fails the run on an answer naming `npx`.

**A worktree the pool has handed out before carries a Metro cache from whoever had it last, and the run says the wrong thing about it.**
`startAppServer` points Metro's `TMPDIR` at `node_modules/.cache/visual-harness-metro` so two checkouts cannot read each other's entries, and that directory survives a worktree being returned and leased again.
A capture against a stale one seeds the session, gets the sign-in screen and fails with `The app kept refusing the seeded session ... Restart the dev server with --clear`, which reads as a defect in the app and is a cache from another branch.
Observed 30 August 2026 on a first capture in a reused worktree; the same command passed on a cold cache with no other change.
There is no `--clear` flag on this harness, so move that directory aside rather than deleting it and let Metro build a fresh one.

**Pass `--port` when another session in this pool may be capturing.**
Both worktrees serve the same app on the same default port, and a neighbour freeing that port ends your run part way through a capture.
That happened twice on 2026-08-12.

**A capture that needs a stand-in has to start its own dev server, and the server already on the port is usually your own.**
`startAppServer` reuses a dev server it finds answering the port, and a server somebody else started does not carry the flag that links a stand-in into the bundle, so `refuseReusedServer` in `tools/visual-harness/src/app-web.ts` stops the whole run rather than photographing the app's own one-space garden under a fixture surface's name.
It refuses on the four fields a stand-in of that kind is named by, which are a fixture garden, an onboarding screen, a notice and a garden read, and it prints `... need a stand-in that is linked in when this harness starts the dev server. The server on this port was started by somebody else. Stop it and run again.`
The trap is that the other server is usually this worktree's own: the child is spawned `detached`, so a run that never reached its `finally` left it holding the port, and the natural next step after a comparison, which is re-photographing the handful of surfaces it could not reach, is exactly the set that needs a stand-in.
Observed 2026-08-25: nine onboarding and add-space surfaces refused in one run, on a port the same worktree's own comparison had opened minutes earlier.
So give a capture a port nothing is already serving, including one an earlier run of your own used, and stop the stray server rather than reusing it.

**`--via device` photographs the build installed on the handset and never the working tree.**
The phone carries a shipping build, which has no development launcher and loads its own embedded bundle, so `pnpm app:start` reaches it only when the installed build is a `development` one.
To photograph a commit, install the EAS artefact built from it.
The route also reads the panel's width: from `layout.bandMediumFrom` the destinations are a rail that stays up behind a pushed screen, so what a flow can truthfully assert about the chrome differs between the two panels of a fold.
`tools/visual-harness/README.md` carries both in full.

## Continuous integration

`.github/workflows/ci.yml` runs the gate above on every pull request and on a push to `main`, in the same fail-fast order, then `pnpm test` and `pnpm db:verify`.
`pnpm test` runs both projects; the drawn one needs no device and no emulator, because React Native's JavaScript runs under Node.
It needs no service and no credential, because every check reads committed data and the migrations are applied to an in-process PostgreSQL.
Keep it that way: a step that needs a secret does not belong in this workflow.

That workflow checks the code, and the EAS workflows build and ship the app.
The split is deliberate and there is still no Expo token in GitHub, because EAS runs its own workflows on its own infrastructure.
Since 31 August 2026 the shipping pipeline starts itself on a push to `main`, and the Expo GitHub connection restored that day is what lets a run resolve a git ref rather than upload somebody's working copy; see "Shipping a build happens on a merge" for why, and for the one command that starts a run by hand.
There is one shipping pipeline rather than two, because the second went with the second long-lived branch.
Anything that builds, tests on a device or publishes an update belongs in `apps/app/.eas/workflows/`, never in `.github/workflows/`.

`.github/workflows/visual-comparison.yml` is the one workflow that starts a service, because it drives a dev server and a browser; **nothing starts it any more**, by the captain's decision of 4 September 2026, so the comparison is run on the maintainer's own machine and the workflow is kept on `workflow_dispatch` alone. It reports rather than gates, which is why the minutes were not worth spending: on pull request #350 the other three checks each came back in about a minute and this one was still running eighteen minutes later. It pins both the browser wrapper and the browser server underneath it. See "The visual harness".

`scripts/dev-setup.sh` is the prerequisites walkthrough for a new machine, and `--check` reports what is in place without changing anything.
Everything above its `STAGES` marker is a shared library that is identical across every script of its kind, so never hand-edit that part.

**A red check can say nothing at all about the branch it is on, and a job with no executed steps is the tell.**
A check that ran and found a problem executes steps and fails on one of them; a job that fails having executed **zero** steps never started at all, because the forge refused to give it a runner.
That is a fact about the account rather than about the code, so re-running it, rebasing the branch or reading the diff answers nothing, and the branch is neither green nor red until a runner takes it.
GitHub states the reason in the check-run annotation, in the form `The job was not started because recent account payments have failed or your spending limit needs to be increased.`
An annotation count of 1 on a job that executed no steps is the cheap first signal; read the annotation to confirm rather than assuming from the count.

**The annotation is addressed by the check-run id, which is not the job id.**
`repos/<owner>/<repo>/commits/<sha>/check-runs` gives the check-run id, and `repos/<owner>/<repo>/check-runs/<check_run_id>/annotations` gives the annotation.
Both ids appear near each other in this API and they are not interchangeable: an earlier attempt read the annotations path with the job id and got a 404, which reads as "no annotation" rather than as "wrong id" and sends the reader back to the diff.

## Working in a worktree of this repository

**Never run `git stash` here.**
Several agents work this repository at once, each in its own treehouse worktree, and every worktree of one clone shares a single `refs/stash`.
So a stash pushed in one worktree is `stash@{0}` in all of them, and the next `git stash pop` anywhere takes whichever entry is on top rather than the one that worktree pushed.
Measured on 21 August 2026: two workers stashed within twenty seconds of each other and each popped the other's work into their own tree.
To read the committed behaviour of a file while your own change is in the tree, use `git show <ref>:<path>` or `git checkout <ref> -- <path>` and put your own version back the same way.
Recovering from it is `git fsck --unreachable`, then `git stash store <commit>` to put the other worker's entry back on the list before touching anything.

## Agent skills

### Issue tracker

Issues live as GitHub issues on `tedsimonian/trellis`, driven through the `gh` CLI.
See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles keep their default label strings.
See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and one `docs/adr/` at the root, for the whole workspace.
See `docs/agents/domain.md`.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
