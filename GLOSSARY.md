# Glossary

Words this codebase uses in a way you would not guess. If a word means what you
already think it means, it is not here.

Each entry names the modules that own the word, so you can check it.

## The garden

**Container** — Two things. What a planting grows in, where one container can be
several objects, so six pots is one container with a quantity of six. Also one
of the two container kinds: anything a plant sits in, as against a plot. On
screen a gardener never reads this kind called a container: it is a **planter**.
The row keeps the word, and so does anything that means either kind.
`packages/domain/src/garden.ts`, `apps/app/src/garden/setup/onboarding-copy.ts`

**Plot** — The other container kind: ground a plant goes into, whether open soil
or a raised bed. Measured by growing area rather than counted, and the only kind
asked for a length and a width. On screen it is a **bed**, never a plot.
`packages/domain/src/garden.ts`

**Type** — What a gardener would call a container: a pot, a tray, a raised bed.
A label under the kind. It names the container on screen and can offer a usual
depth, but nothing decides from it, so the kind and the depth still decide
everything. Not a TypeScript type. `packages/domain/src/garden.ts`,
`apps/app/src/garden/space.ts`

**Bed** — On screen, only the kind a plot is shown as. A whole garden area is a
**space**, never a bed. `apps/app/src/garden/setup/onboarding-copy.ts`,
`apps/app/src/garden/copy.ts`

**Final position** — Where a plant finishes its life. Both kinds are one, so
the kind no longer decides it: what refuses a plant a finishing place is the
depth. `packages/domain/src/garden.ts`

**Planting** — One crop in one container. It can exist before anything is in the
ground, so that a sowing task has something to be about.
`packages/domain/src/garden.ts`

**Crop** — The curated record for a species, not the gardener's plant. Their
plant is a planting. `packages/crop-schema`

**Spacing** — Four quantities, not one. `sow_spacing_cm` is the gap between
seeds at sowing, before thinning, so it is never wider than `spacing_in_row_cm`,
the gap between two plants along a row. `row_spacing_cm` is the path between
rows, and `block_spacing_cm` is one figure in every direction for a bed nobody
walks in. The path runs from the in-row gap itself to about eighteen times it.
`packages/crop-schema/src/schema.ts`

**Onboarding** — The first-garden flow, from the first question to the first
space. It ends once, when the gardener has a garden; it is not what a space
asks for later. `apps/app/src/garden/setup/onboarding-flow.ts`

**Space setup** — What an existing space still lacks, asked for later from a
card on that space. Not onboarding, which makes the first garden.
`apps/app/src/garden/space-setup.ts`

**Post, publish, write** — Three steps of one garden write, named by how far
it has got. A **post** is the single RPC call to the server, never retried. A
**publish** runs the steps around posts with the calls handed in, so it runs in
plain Node. A **write** is the whole thing a hook calls, with the real posts
wired in. `apps/app/src/garden/writes/post-planting.ts`,
`apps/app/src/garden/writes/publish-planting.ts`,
`apps/app/src/garden/writes/write-container.ts`

**Recording** — A saved weather run, replayable as if live. Always weather,
never the gardener's records. `packages/weather/src/source.ts`

## The plan

**Candidate** — A proposed task, with the facts but no sentences.
`packages/domain/src/task.ts`

**Task** — One card asking for one act. Built from a candidate when it is read,
in the gardener's units, so a task on screen may never have been stored.
`packages/domain/src/task.ts`

**Drawn** — A card's sentences, written from its candidate as the day is
assembled. Not the drawing on a screen, which happens later and fails a
different way. `apps/app/src/model/drawn.ts`

**Job** — A task, as the gardener counts it. Two tasks can be one job, so five
jobs a week and five tasks a week are different numbers.
`apps/app/src/model/job-key.ts`

**Family** — The act a task asks for. A crop's botanical group is also called a
family. Always say which. `data/enums/task_family.yaml`

**Sowing window** — When a crop may be sown in this climate and this space, so
indoors and in a heated greenhouse every window is the whole year, in a tray or
where the plant finishes.
A crop can have more than one. Not a task window, which is one card's deadline.
`packages/task-engine/src/dates.ts`

**Starting route** — How a planting begins: under cover, where it grows, or
bought as plants. Not a navigation route, which is a screen the app opens.
`packages/task-engine/src/starting-routes.ts`, `apps/app/src/garden/setup/starting-route.ts`

**Confidence** — How well sourced a crop's field is. Low confidence stops the
task being generated at all, because silence is safer than invention. Watering
is the exception: it falls back to the general vegetable band.
`data/enums/confidence.yaml`, `packages/task-engine/src/sowing-confidence.ts`,
`packages/task-engine/src/rules/water.ts`

**Urgency** — What it costs to miss a task, one to five. Three is the floor for
the task the daily message names. Five is the only level allowed to interrupt.
`data/enums/urgency.yaml`

**Held** — Work the engine chose not to ask for, with a reason worth telling.
Only the reasons `HELD_REASON_KINDS` names can be said, and a hold with any
other reason is dropped.
Elsewhere held means possessed, or suppressed, or not shown today. In the app,
a held write is an answer or removal not yet sent, waiting out its Undo.
`packages/domain/src/held.ts`, `apps/app/src/ui/snackbar.tsx`

**Cap** — Three different limits. The gardener's jobs a week, a per-space safety
limit, and a subscription limit. `packages/domain/src/time-investment.ts`,
`packages/domain/src/constants.ts`, `packages/domain/src/entitlements.ts`

**Pass** — One run of the engine over one space. A model step inside it was
also called a pass, and so is a body of future work in the crop data.
`apps/engine/src/pipeline/pass.ts`

**`/pure` entry point** — Safe for Metro to bundle, so no Node builtins. It may
still read the network. `decisions/0070`, `packages/crop-schema/package.json`

**Season** — The replayable world the app reads from. The growing season is a
number of days and is not this. `apps/app/src/model/season.ts`

**Seeded season** — The season shipped in the app bundle. Nothing to do with
seeds. `tools/season-seed`

## The gardener

**Gardener** — Who the copy is written for.

**Identity** — Four things: the account someone signs in with, the map from
device ids to server ids, what makes two cards one job, and which build is
running. Never say it alone. `packages/domain/src/identity.ts`,
`apps/app/src/model/identities.ts`, `apps/app/src/model/job-key.ts`,
`apps/app/src/device/build-identity.ts`

**Sensor** — A thing in the garden that measures it and sends the engine its
numbers, such as an Ecowitt rain gauge. On screen it is a **sensor** under
Sensors in You. In code `device` means the phone, so a sensor is never called a
device. `supabase/migrations/0095_sensors_and_their_days.sql`,
`apps/app/src/sensors/`

**Time investment** — What the gardener said they can give, as an amount, a unit
and a period. Onboarding opens on ten minutes a week and saves it, and the
gardener adjusts the amount, unit and a day or week period. Settings offers the five
`weekly_time_budget` bands as plain choices, with the exact amount behind a
link, and the app also reads one back off a phone that stored one. `packages/domain/src/time-investment.ts`

**Plan** — Three unrelated things. A subscription tier, the schedule of jobs,
and the container setting up recommends for one group of picks.
`packages/domain/src/entitlements.ts`, `apps/app/src/garden/shortlist/recommend.ts`

**Band** — A named range standing in for a number nobody can measure. Also a
span of frost dates, and also a strip on a screen.
`packages/domain/src/container-size.ts`

**Diary** — What the product said and what the gardener did. Written, not
derived: correcting a crop record cannot change what someone was told. A Done
the gardener changed stays, with an entry after it saying what it became.
`supabase/migrations/0005_tasks_immutability.sql`, `apps/app/src/diary/book.ts`

**Notice** — The one banner the app draws for itself. It never leaves the
device. A notification is the thing that does. `apps/app/src/model/notice.ts`
