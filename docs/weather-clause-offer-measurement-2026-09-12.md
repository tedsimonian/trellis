# How often a weather sentence can honestly be offered

The one sentence a model has any say over is chosen from a numbered list and never written.
Three gates decide what goes on that list: the forecast has to have reached every day of the window the sentence names, the weather the sentence reads has to be the weather the job's own act is carried out in, and the sentence has to argue for that job rather than against it.
Each gate narrows the list on purpose, and a narrowing is only free until it leaves nothing to choose between.

This is the measurement that says what is left.
Measured 2026-09-12, after the three gates and the template-grained `argues_for` landed.

**Result: the offer is a real choice three times in four, and no machinery was added to widen it.**
Across ten committed fixture gardens and 2,450 planned days, 1,243 released candidates carried the writable slot, and 937 of them, which is 75.4 per cent, were offered two or more sentences.
The remaining 306 are offers of one sentence or none, and a model is no longer asked about any of them.

## What is counted

A candidate is **raised** when the day releases it and its template declares `connective_weather_clause` in `model_writable_slots`, so it reaches `writeClauses` in `apps/engine/src/pipeline/clause.ts`.
Ten templates declare that slot; `sow.indoor.open_window` gave it up this round and reads its own curated sentence out of `fallback_clauses`, so it is not in the table.
The count is taken as the candidates go in rather than off the requests the writer received, because `clauseFor` refuses an offer under the floor before the writer is asked at all: counting what the writer saw would report a raising only where a call was already made, so every share in the table would read 100 per cent and a template that never clears the floor would read as never raised.

**A call is made** when the offer held at least `FEWEST_OFFERED_CLAUSES` sentences, which is two.
Below that floor `clauseFor` keeps the candidate as it is, no model is routed and no `agent_runs` row is written, because a list of one has its answer in it already.

The **offer size** is how many sentences were on the list.
Read `2:18` as eighteen offers of two sentences.

## The table

```
gardens 10, planned days 2450

template                        | raised | a call is made | offer size when a call is made
harden_off.first_day            |      0 |      0 (-)     | -
harden_off.open_sun             |      0 |      0 (-)     | -
harden_off.overnight            |      0 |      0 (-)     | -
harden_off.sheltered            |    190 |      0 (0.0%)  | -
sow.direct.open_window          |     39 |     26 (66.7%) | 2:18 3:8
sow.direct.open_window_unread   |     10 |      3 (30.0%) | 2:3
transplant.plant_out            |      0 |      0 (-)     | -
transplant.plant_out_greenhouse |     26 |     24 (92.3%) | 2:24
water.outdoor.dry_spell         |    978 |    884 (90.4%) | 2:345 3:539
water.outdoor.keep_it_even      |      0 |      0 (-)     | -

total raised 1243, calls 937 (75.4%)
```

## What the numbers say

**Watering carries the volume, and it is the case the gates barely touch.**
`water.outdoor.dry_spell` is 978 of the 1,243, it gets a call 90.4 per cent of the time, and more than half of those calls offer three sentences.
Its window is one to two days, so a forecast that reached at all reached every day of it, and both of the statements that argue for watering read the day's own weather.

**Direct sowing is where the window gate does most of its work.**
`sow.direct.open_window` gets a call two times in three, and the third is a sowing window longer than the seven days a forecast reaches.
That is the gate doing exactly what it was built for: the forecast covers a prefix of the window, a sentence about the whole window would be a claim nobody checked, and the sentence is withheld rather than reworded.
`sow.direct.open_window_unread` is the same shape on ten raisings, which is too few to read anything else off.

**A frost sentence survives under glass, and that is the place gate rather than an escape from it.**
`transplant.plant_out_greenhouse` gets a call 92.3 per cent of the time, always with exactly two sentences, because a greenhouse still faces the night even though no daytime figure from the outdoor forecast may be stated about its interior.

**The 190 hardening-off calls that are now not made are the whole point of this round.**
`harden_off.sheltered` was raised 190 times and gets a call zero times.
The three daytime hardening steps end with the plants coming back indoors, so a sentence about tonight's frost argues about a night the job does not touch, and `argues_for` at template grain says so.
Before that, every one of those 190 raisings would have billed a model call to choose a sentence that was wrong about the job.

**A nought in the raised column is a silent fixture, not a measurement.**
`harden_off.first_day`, `harden_off.open_sun`, `harden_off.overnight`, `transplant.plant_out` and `water.outdoor.keep_it_even` were never released by any of the ten gardens, so this measurement says nothing at all about them.
That is a gap in fixture coverage rather than a reading of the gates, and it is reported here rather than closed, because closing it is writing new fixtures and this round is about how statements are offered.

## The overnight hardening step, where a call can only lose information

`harden_off.overnight` is the one hardening step `no_frost_in_the_window` argues for, and its offer is degenerate in a way no share in the table shows.
`WINDOW_BOUNDS_BY_FAMILY.harden_off` is exactly 24 hours at both ends, so the window is one day, the forecast reaches it whenever it reaches anything, and the statement covers precisely tonight.
The template's own curated fallback already says that, with more in it: "Day {hardening_day}, and no frost is forecast tonight."

So the offer is always exactly two sentences, it always clears the floor, and a call is always made.
The model's only two possible answers are to keep the curated sentence or to replace it with a strictly vaguer one that drops the hardening day count.
The best available outcome of a billed call on this template is no change at all.

**None of that has ever been paid for, and none of it has ever been measured.**
The table records zero raisings of `harden_off.overnight` across all ten fixture gardens and 2,450 planned days, so the cost above is entirely unobserved.
An unmeasured cost is not a small one, and this nought must not be read as evidence that the case is harmless.

This is recorded as evidence rather than closed as a defect.
Nothing was taken out for it: the statement, the `argues_for` entry and the template's writable slot all stand exactly as they were.
It belongs with the per-template table as part of the case for deleting the writable-sentence mechanism outright and keeping only the curated fallback clauses, which is a product decision that is not being taken here.

## The method

Each run replays one committed garden fixture against the committed season recording for its own cell, with `replaySeason` from `@trellis/task-engine`, which is the same replay the seed generator and `pnpm simulate:season` use.
The forecast handed to each day is sliced the way `replaySeason` and `tools/simulate-season/src/simulate.ts` slice it, which is `FORECAST_HORIZON_DAYS` rows starting at the day being planned; a recording fed whole would plan the first day of March against every frost to October.
The released candidates of each day are filtered to the templates that declare the slot, grouped by the space they belong to, and handed to the real `writeClauses` with that space's own exposure, so every gate in the seam is the shipped one.
The writer is a stub that records the request and answers with a stated failure, so nothing reaches a model and nothing is billed.
The two recordings are `44.98_-93.26_2027-03-01.json` for the eight Minneapolis gardens and `35.14_-111.67_2027-03-01.json` for the two Flagstaff ones.

## The script

Written to `apps/engine/measure-offer.ts`, run with `npx tsx apps/engine/measure-offer.ts`, and removed again, because a one-off measurement tool kept in the tree is a second thing to maintain.
It lives here so the numbers above can be taken again.

```ts
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { FORECAST_HORIZON_DAYS, forecastSchema, type Forecast } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
} from '../../tools/garden-loader/src/index.js';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { TEMPLATES, replaySeason } from '@trellis/task-engine';
import { writeClauses } from './src/pipeline/clause.js';

const UNITS = { length: 'metric', temperature: 'celsius' } as const;

/** The same slice `replaySeason` and `simulate-season` both take. */
function forecastOn(recording: Forecast, date: string): Forecast {
  const start = recording.days.findIndex((day) => day.date === date);
  if (start < 0) return { ...recording, days: [] };
  return { ...recording, days: recording.days.slice(start, start + FORECAST_HORIZON_DAYS) };
}

const WRITABLE = new Set(
  TEMPLATES.filter((t) => t.model_writable_slots.includes('connective_weather_clause')).map(
    (t) => t.id,
  ),
);

const RUNS: readonly { space: string; recording: string }[] = [
  { space: 'fixtures/minneapolis-raised-bed.yaml', recording: '44.98_-93.26_2027-03-01.json' },
  { space: 'fixtures/minneapolis-direct-sown.yaml', recording: '44.98_-93.26_2027-03-01.json' },
  { space: 'fixtures/minneapolis-bought-plants.yaml', recording: '44.98_-93.26_2027-03-01.json' },
  { space: 'fixtures/minneapolis-nine-crop-bed.yaml', recording: '44.98_-93.26_2027-03-01.json' },
  { space: 'fixtures/minneapolis-succession-bed.yaml', recording: '44.98_-93.26_2027-03-01.json' },
  { space: 'fixtures/minneapolis-melon-bed.yaml', recording: '44.98_-93.26_2027-03-01.json' },
  { space: 'fixtures/minneapolis-greenhouse.yaml', recording: '44.98_-93.26_2027-03-01.json' },
  {
    space: 'fixtures/minneapolis-nine-crop-greenhouse.yaml',
    recording: '44.98_-93.26_2027-03-01.json',
  },
  { space: 'fixtures/flagstaff-raised-bed.yaml', recording: '35.14_-111.67_2027-03-01.json' },
  { space: 'fixtures/flagstaff-direct-sown.yaml', recording: '35.14_-111.67_2027-03-01.json' },
];

interface Tally {
  raised: number;
  sizes: number[];
}

const byTemplate = new Map<string, Tally>();
const tally = (id: string): Tally => {
  const found = byTemplate.get(id) ?? { raised: 0, sizes: [] };
  byTemplate.set(id, found);
  return found;
};

const records = await loadValidatedCrops();
const crops = indexCropsBySlug(records);
let gardens = 0;
let days = 0;

for (const run of RUNS) {
  const spaces = await loadSpaceFiles([run.space]);
  const account = spaces[0];
  if (account === undefined) continue;
  const recording = forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, run.recording), 'utf8')),
  );
  const first = recording.days[0]?.date ?? '';
  const { cell: climate } = await loadGuardedCell(account, first);
  const season = replaySeason({ spaces, crops, climate, forecast: recording });
  gardens += 1;
  days += season.days.length;

  for (const day of season.days) {
    const wanted = day.released.filter((c) => WRITABLE.has(c.template_id));
    if (wanted.length === 0) continue;
    const asked: { template_id: string; offered_clauses: readonly string[] }[] = [];
    const writer = {
      write: async (request: { template_id: string; offered_clauses: readonly string[] }) => {
        asked.push(request);
        return Promise.resolve({
          result: {
            ok: false as const,
            error: { kind: 'call_failed' as const, reason: 'x', model_id: 'v/m' },
          },
          run: null as never,
        });
      },
    };
    const slice = forecastOn(recording, day.date);
    for (const space of spaces) {
      const mine = wanted.filter((c) => c.garden_space_id === space.id);
      if (mine.length === 0) continue;
      asked.length = 0;
      for (const job of mine) tally(job.template_id).raised += 1;
      await writeClauses(writer as never, mine, slice, space.exposure, UNITS);
      for (const request of asked) {
        tally(request.template_id).sizes.push(request.offered_clauses.length);
      }
    }
  }
}

console.log(`gardens ${String(gardens)}, planned days ${String(days)}`);
console.log('');
console.log('template | raised | a call is made | offer size when a call is made');
for (const id of [...WRITABLE].sort()) {
  const t = byTemplate.get(id) ?? { raised: 0, sizes: [] };
  const calls = t.sizes.filter((n) => n >= 2);
  const counts = new Map<number, number>();
  for (const n of calls) counts.set(n, (counts.get(n) ?? 0) + 1);
  const spread = [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([size, n]) => `${String(size)}:${String(n)}`)
    .join(' ');
  const share = t.raised === 0 ? '-' : `${((calls.length / t.raised) * 100).toFixed(1)}%`;
  console.log(
    `${id} | ${String(t.raised)} | ${String(calls.length)} (${share}) | ${spread === '' ? '-' : spread}`,
  );
}
const allRaised = [...byTemplate.values()].reduce((n, t) => n + t.raised, 0);
const allCalls = [...byTemplate.values()].reduce(
  (n, t) => n + t.sizes.filter((s) => s >= 2).length,
  0,
);
console.log('');
console.log(
  `total raised ${String(allRaised)}, calls ${String(allCalls)} (${allRaised === 0 ? '-' : ((allCalls / allRaised) * 100).toFixed(1)}%)`,
);
```
