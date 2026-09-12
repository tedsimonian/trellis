# How often a weather sentence can honestly be offered

The one sentence a model has any say over is chosen from a numbered list and never written.
Four gates decide what goes on that list: the forecast has to have reached every day of the stretch between now and the last day to do the job, that stretch has to really hold the run of days the sentence's own wording names, the weather the sentence reads has to be the weather the job's own act is carried out in, and the sentence has to argue for that job rather than against it.
A fifth narrowing is not a gate but a proof set: a sentence saying "before the last day to do this" is read over its own run minus that last day, because this project settled on 22 August 2026 that `before` reads exclusively.
Each narrowing is deliberate, and a narrowing is only free until it leaves nothing to choose between.

This is the measurement that says what is left.
Measured 2026-09-12, twice over the same ten fixture gardens: once before any of it landed, and once after all of it.
Taken a third time on 2026-09-13, after the wording gate was widened to read the stretch between now and the last day rather than the window, and every figure below came back unchanged.
That is a reading rather than an assumption: none of the one-day windows these ten gardens raise belongs to a card released before its own window opened, so the two runs of days are the same length wherever the gate could have told them apart.

**Result: the offer was a real choice three times in four, and it is now a real choice 40 times in 1,243.**
Across ten committed fixture gardens and 2,450 planned days, 1,243 released candidates carried the writable slot.
937 of them, which is 75.4 per cent, were offered two sentences or more before this branch narrowed anything.
40 of them, which is 3.2 per cent, are offered two sentences or more after it.
**`water.outdoor.dry_spell` goes from 884 calls to none.**
Every other raising is an offer of one sentence or none, and a model is not asked about any of them.

## What is counted

A candidate is **raised** when the day releases it and its template declares `connective_weather_clause` in `model_writable_slots`, so it reaches `writeClauses` in `apps/engine/src/pipeline/clause.ts`.
Ten templates declare that slot; `sow.indoor.open_window` gave it up this round and reads its own curated sentence out of `fallback_clauses`, so it is not in the table.
The count is taken as the candidates go in rather than off the requests the writer received, because `clauseFor` refuses an offer under the floor before the writer is asked at all: counting what the writer saw would report a raising only where a call was already made, so every share in the table would read 100 per cent and a template that never clears the floor would read as never raised.

**A call is made** when the offer held at least `FEWEST_OFFERED_CLAUSES` sentences, which is two.
Below that floor `clauseFor` keeps the candidate as it is, no model is routed and no `agent_runs` row is written, because a list of one has its answer in it already.

The **offer size** is how many sentences were on the list.
Read `2:18` as eighteen offers of two sentences.

## The two tables

One script, run twice: once at `7cd0dc6ac60f7d74d39d2f8a610134ad6c7211a2`, which is the commit before either narrowing, and once on this commit.
Nothing else moved between the two runs.
The raised column is identical template for template in both, because what a day releases does not depend on which sentences it is then offered.

Before either narrowing:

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

After both:

```
gardens 10, planned days 2450

template                        | raised | a call is made | offer size when a call is made
harden_off.first_day            |      0 |      0 (-)     | -
harden_off.open_sun             |      0 |      0 (-)     | -
harden_off.overnight            |      0 |      0 (-)     | -
harden_off.sheltered            |    190 |      0 (0.0%)  | -
sow.direct.open_window          |     39 |     16 (41.0%) | 2:13 3:3
sow.direct.open_window_unread   |     10 |      0 (0.0%)  | -
transplant.plant_out            |      0 |      0 (-)     | -
transplant.plant_out_greenhouse |     26 |     24 (92.3%) | 2:24
water.outdoor.dry_spell         |    978 |      0 (0.0%)  | -
water.outdoor.keep_it_even      |      0 |      0 (-)     | -

total raised 1243, calls 40 (3.2%)
```

The wording gate accounts for the first 893 of the 897 calls that go, and it is the state at `98647383a17e909f13a943d7976ee901abba3d7e`, where the total reads 44.
Narrowing the two "before the last day" proofs takes the remaining four.

**The third narrowing was measured too and moved nothing, which is a fact about these fixtures rather than about the gate.**
A sentence worded "between now and the last day to do this" is proved from the day the pass stands on rather than from the day the job's window opens, and its coverage is counted the same way, because a sowing card is released before its calendar band opens and the nights in front of that window went unread.
Re-running the script after that change prints the second table above unchanged, template for template and spread for spread.
Every window these ten gardens release that the forecast covers whole already starts on the day it was released, so the stretch and the window are the same run in all 1,243 raisings and there is nothing here for the change to move.
That is a gap in fixture coverage, not evidence that the case is rare: `SOWING_LOOKAHEAD_DAYS` is fourteen days and the forecast reaches seven, so a band opening within the week is an ordinary garden that these fixtures happen not to hold.

## How long the windows really are

The window's own dates are what both narrowings read, so the length of every window in the measurement is most of what the two tables differ by.
Taken from the same replay, over the same raised candidates, by counting the dates between `window_start` and `lastUsableDate`.

```
window lengths
harden_off.sheltered            | 1d:190
sow.direct.open_window          | 1d:10 4d:1 5d:1 7d:8 13d:1 21d:18
sow.direct.open_window_unread   | 1d:7 21d:3
transplant.plant_out_greenhouse | 7d:26
water.outdoor.dry_spell         | 1d:978
```

## What the numbers say

**`water.outdoor.dry_spell` goes from 884 calls to none, and that is the whole of the difference between the two tables bar nine calls.**
Every one of its 978 raisings carries a window of exactly one day, which is what the length table above says and what `WINDOW_BOUNDS_BY_FAMILY['water.outdoor']` and `pushWater` between them guarantee: the floor is 24 hours and the generator asks for one day.
A watering window also opens on the pass's own day, so the stretch between now and the last day to do the job is that same single day.
Both statements that argue for a watering are written as a stretch, so neither may be said about a job whose whole stretch is today.
The offer is the curated sentence alone, the floor refuses it, and no model is routed.

What those 884 calls were buying is the reason this is a gain rather than a loss.
The curated sentence is "Only {rain_depth} of rain is forecast over the next few days, which is not enough for this crop.", which carries the figure the forecast published.
The sentence a call could replace it with is "No rain at all is forecast between now and the last day to do this.", which on a day the forecast holds 6 mm for tomorrow is read as denying that rain.
A gardener could lose the real figure and gain an untruth in one move, 884 times over ten gardens.

**Direct sowing loses thirteen calls, and almost all of it is a sowing window that is not a sowing window's usual length.**
`sow.direct.open_window` falls from 26 calls to 16 and `sow.direct.open_window_unread` from 3 to none.
A sowing window is 7 to 21 days by the family bounds, but `windowWithinBand` trims one that would outlive the calendar band it was read from, so 10 of the 39 and 7 of the 10 come out one day long at the tail of the band.
None of those windows opens ahead of the day its card was released on, so each of them names a stretch of one day as well, and a one-day stretch now offers nothing at all: the frost sentence is written as a run of days it does not have, and the rain sentence names a day before the last one when the run holds no such day.
So all 10 and all 7 fall out, which is 26 less 10 and a spread of `2:18 3:8` becoming `2:13 3:3` by way of `2:16 3:4`.

**Every one of the thirteen is a one-day window, and the defect the proof narrowing was made for shows in the spread rather than in the total.**
The fixtures hold exactly one multi-day window whose only rain falls on the last day the job can be done on, which is that defect in as many words: "Rain is forecast before the last day to do this." read off the one day the sentence excludes.
It keeps its call, because the frost sentence is still true of the same window, so it shows as an offer of three sentences becoming an offer of two.
One instance over 2,450 planned days is worth stating as one instance rather than as a rate, and it is not evidence that the case is rare: rain on the last day of a window is ordinary weather, and what these ten gardens over one season did is a count rather than a frequency.

**Nothing else moves, and that is the gate staying inside what it was asked to do.**
`transplant.plant_out_greenhouse` makes the same 24 calls on the same 26 raisings, because every one of its windows is seven days.
`harden_off.sheltered` made no calls before and makes none now, for the reason it made none before: `argues_for` names templates, and a sentence about tonight's frost argues about a night a shaded afternoon session does not touch.

**A nought in the raised column is a silent fixture, not a measurement.**
`harden_off.first_day`, `harden_off.open_sun`, `harden_off.overnight`, `transplant.plant_out` and `water.outdoor.keep_it_even` were never released by any of the ten gardens, so this measurement says nothing at all about them.
That is a gap in fixture coverage rather than a reading of the gates, and it is reported here rather than closed, because closing it is writing new fixtures and this round is about how statements are offered.

**Two of the four statements now have no job left to argue for.**
`no_rain_in_the_window` and `the_window_dries_the_ground` name the two watering templates and nothing else, every watering window is one day and opens on the pass's own day so the stretch is one day too, and both sentences are written as a run of days.
`the_window_dries_the_ground` is out twice over, because it also says "before the last day to do this" and a one-day window holds no day before its last.
So neither can reach a gardener at all as it is worded.
They are kept rather than deleted, because a wording a one-day stretch can keep would give them a job back and new copy is the design system's to write; `docs/design-requests/2026-09-12-the-four-sentences-a-model-chooses-between.md` is where that is asked for.

## The overnight hardening step, where a call could only lose information

`harden_off.overnight` is the one hardening step `no_frost_in_the_window` argues for, and its offer was degenerate in a way no share in either table shows.
`WINDOW_BOUNDS_BY_FAMILY.harden_off` is exactly 24 hours at both ends and the day's card is released on the day itself, so the window and the stretch are both one day, the forecast reaches them whenever it reaches anything, and the statement covered precisely tonight.
The template's own curated fallback already says that, with more in it: "Day {hardening_day}, and no frost is forecast tonight."

So the offer was always exactly two sentences, it always cleared the floor, and a call was always made.
The model's only two possible answers were to keep the curated sentence or to replace it with a strictly vaguer one that drops the hardening day count.
The best available outcome of a billed call on this template was no change at all.

**The wording gate closes it, and closing it was not the reason the gate was built.**
A day of the hardening-off run is a one-day stretch like a watering, and the frost sentence is written as a run of days between now and the last day, so it is not offered and no call is made.
That is the same rule reaching a second case rather than a second rule, which is the shape a root-cause fix takes.

**None of it was ever paid for, and none of it was ever measured.**
Both tables record zero raisings of `harden_off.overnight` across all ten fixture gardens and 2,450 planned days, so the cost above is entirely unobserved and so is its removal.
An unmeasured cost is not a small one, and this nought must not be read as evidence that the case was harmless.

Nothing was taken out for it: the statement, the `argues_for` entry and the template's writable slot all stand exactly as they were.
It belongs with the per-template tables as part of the case for deleting the writable-sentence mechanism outright and keeping only the curated fallback clauses, which is a product decision that is not being taken here.

## The method

Each run replays one committed garden fixture against the committed season recording for its own cell, with `replaySeason` from `@trellis/task-engine`, which is the same replay the seed generator and `pnpm simulate:season` use.
The forecast handed to each day is sliced the way `replaySeason` and `tools/simulate-season/src/simulate.ts` slice it, which is `FORECAST_HORIZON_DAYS` rows starting at the day being planned; a recording fed whole would plan the first day of March against every frost to October.
The released candidates of each day are filtered to the templates that declare the slot, grouped by the space they belong to, and handed to the real `writeClauses` with that space's own exposure, so every gate in the seam is the shipped one.
The writer is a stub that records the request and answers with a stated failure, so nothing reaches a model and nothing is billed.
The two recordings are `44.98_-93.26_2027-03-01.json` for the eight Minneapolis gardens and `35.14_-111.67_2027-03-01.json` for the two Flagstaff ones.

## The script

Written to `apps/engine/measure-offer.ts`, run with `npx tsx apps/engine/measure-offer.ts`, and removed again, because a one-off measurement tool kept in the tree is a second thing to maintain.
It lives here so the numbers above can be taken again.
It is one script and it produced every block above: run it at `7cd0dc6ac60f7d74d39d2f8a610134ad6c7211a2` for the first table and on this commit for the second and for the window lengths.
The `writeClauses` call below is the signature on this commit, which takes the day the pass stands on; at the earlier commit that argument does not exist and the call is positional.
The lengths printed are the window's own, which is what the script counts; the wording gate reads the stretch between the pass's own day and the last day to do the job, and the two runs are the same length for every raising in these ten gardens, because no one-day window here belongs to a card released before that window opened.
So a reader who wants to know why a template moved has the number that moved it.

```ts
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  FORECAST_HORIZON_DAYS,
  addDays,
  forecastSchema,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
  type Forecast,
  type TaskCandidate,
} from '@trellis/domain';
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

/** The count the wording gate reads, taken the way `datesFrom` builds `windowDates`. */
function windowDaysOf(candidate: TaskCandidate): number {
  const last = lastUsableDate(candidate);
  let count = 0;
  for (
    let day = parseIsoDate(formatIsoDate(candidate.window_start));
    formatIsoDate(day) <= last;
    day = addDays(day, 1)
  ) {
    count += 1;
  }
  return count;
}

interface Tally {
  raised: number;
  sizes: number[];
  lengths: Map<number, number>;
}

const byTemplate = new Map<string, Tally>();
const tally = (id: string): Tally => {
  const found = byTemplate.get(id) ?? { raised: 0, sizes: [], lengths: new Map<number, number>() };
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
      for (const job of mine) {
        const t = tally(job.template_id);
        t.raised += 1;
        const length = windowDaysOf(job);
        t.lengths.set(length, (t.lengths.get(length) ?? 0) + 1);
      }
      await writeClauses(writer as never, mine, {
        forecast: slice,
        today: day.date,
        exposure: space.exposure,
        units: UNITS,
      });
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
  const t = byTemplate.get(id) ?? { raised: 0, sizes: [], lengths: new Map<number, number>() };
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

console.log('');
console.log('window lengths');
for (const id of [...WRITABLE].sort()) {
  const t = byTemplate.get(id);
  if (t === undefined || t.raised === 0) continue;
  const spread = [...t.lengths.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([length, n]) => `${String(length)}d:${String(n)}`)
    .join(' ');
  console.log(`${id} | ${spread}`);
}
```
