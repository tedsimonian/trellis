import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  type ClimateCell,
  type ForecastDay,
  forecastDays,
  lastUsableDate,
  plantingSchema,
} from '@trellis/domain';
import { loadSpaceFile, loadSpaceFiles, unitPreferencesFrom } from '@trellis/garden-loader';
import { firstAutumnFrostNight, settledSpace } from '@trellis/task-engine';

import { simulateSeason, type SeasonResult } from '../../simulate.js';
import {
  dayAndItsNight,
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const FIRST_DAY = calendarDay('2027-03-01');
const RECORDED_FROST_NIGHT = '2027-10-24';
const EVENING_BEFORE_THE_RECORDED_FROST = '2027-10-23';

type Spaces = Awaited<ReturnType<typeof loadSpaceFiles>>;

async function tomatoSeason(
  planted: (spaces: Spaces) => Spaces = (spaces) => spaces,
  weathered: (days: readonly ForecastDay[]) => readonly ForecastDay[] = (days) => days,
): Promise<SeasonResult> {
  const spaces = planted(await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']));
  const [account] = spaces;
  assert.ok(account);
  const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
  const climate = await loadClimate(account, FIRST_DAY);
  return simulateSeason({
    spaces,
    crops: await loadCropIndex(),
    climate,
    recording: { ...recording, days: [...weathered(recording.days)] },
    units: unitPreferencesFrom(account),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
  });
}

await test('a tender plant is picked until the recorded frost and asked for everything before it', async () => {
  const season = await tomatoSeason();
  const lastPickings = season.resolutions.filter(
    (entry) => entry.task.template_id === 'frost.protect.last_picking',
  );
  assert.ok(lastPickings.length > 0);
  for (const entry of lastPickings) {
    assert.equal(lastUsableDate(entry.task), EVENING_BEFORE_THE_RECORDED_FROST);
    assert.doesNotMatch(entry.task.card_body, /\bthe your\b/);
  }
  const pickings = season.resolutions
    .filter((entry) => entry.family === 'harvest')
    .map((entry) => entry.releasedOn);
  const last = pickings.at(-1);
  assert.ok(last !== undefined && last <= RECORDED_FROST_NIGHT && last >= '2027-10-22');
});

function withBasilBesideTheTomato([bed, ...rest]: Spaces): Spaces {
  const basiled = {
    ...bed,
    plantings: [
      ...bed.plantings,
      plantingSchema.parse({
        id: 'planting-basil',
        container_id: 'tomato-bed',
        crop_slug: 'basil',
        quantity: 6,
        source: 'seed',
        status: 'active',
        current_stage_key: 'vegetative',
        stage_entered_on: '2027-10-15',
        started_on: '2027-09-15',
      }),
    ],
  };
  return [basiled, ...rest];
}

await test('a bed with something else to cover still gets its cover card on the last-picking night', async () => {
  const season = await tomatoSeason(withBasilBesideTheTomato);
  const onTheFrost = season.resolutions.filter(
    (entry) =>
      entry.family === 'frost.protect' &&
      lastUsableDate(entry.task) === EVENING_BEFORE_THE_RECORDED_FROST,
  );
  const basilCover = onTheFrost.filter(
    (entry) =>
      entry.task.template_id === 'frost.protect.cover' &&
      entry.task.planting_id === 'planting-basil',
  );
  assert.ok(basilCover.length > 0);
  assert.ok(onTheFrost.some((entry) => entry.task.template_id === 'frost.protect.last_picking'));
});

async function minneapolisAutumn(): Promise<{
  readonly climate: ClimateCell;
  readonly days: readonly ForecastDay[];
}> {
  const account = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const recording = await loadSeasonRecording(MINNEAPOLIS_RECORDING);
  const climate = await loadClimate(account, FIRST_DAY);
  return { climate, days: recording.days };
}

function changedOn(
  days: readonly ForecastDay[],
  date: string,
  change: Record<string, unknown>,
): readonly ForecastDay[] {
  return days.map((day) => (day.date === date ? dayAndItsNight(day, { ...change }) : day));
}

function without(days: readonly ForecastDay[], from: string, to: string): readonly ForecastDay[] {
  return days.filter((day) => day.date < from || day.date > to);
}

await test('a tender plant ends after the last clear night when the unanswered nights run past the average', async () => {
  const { climate, days } = await minneapolisAutumn();
  const endOf = (days: readonly ForecastDay[], forecastFrom: string, awaySince: string | null) =>
    firstAutumnFrostNight({
      season: {
        climate,
        weather: forecastDays(days),
        forecastFrom: calendarDay(forecastFrom),
        awaySince: awaySince === null ? null : calendarDay(awaySince),
      },
      regime: 'outdoor',
      year: 2027,
    });

  const away = endOf(without(days, '2027-10-10', '2027-11-05'), '2027-11-06', '2027-10-03');
  assert.equal(away.lastClearNight, '2027-10-09');
  assert.ok(away.night < '2027-11-06');

  const silent = changedOn(days, '2027-10-20', {
    frost_band: null,
    frost_probability: null,
    frost_member_count: 0,
  });
  assert.deepEqual(endOf(silent, '2027-10-15', null), {
    night: RECORDED_FROST_NIGHT,
    lastClearNight: null,
    frostSeen: true,
  });

  assert.deepEqual(endOf(without(days, '2027-09-20', '2027-10-05'), '2027-10-06', '2027-09-13'), {
    night: RECORDED_FROST_NIGHT,
    lastClearNight: null,
    frostSeen: true,
  });
});

await test('a row missing from the current forecast is silence, not a night the gardener was away', async () => {
  const { climate, days } = await minneapolisAutumn();
  const end = firstAutumnFrostNight({
    season: {
      climate,
      weather: forecastDays(without(days, '2027-10-17', '2027-10-17')),
      forecastFrom: calendarDay('2027-10-15'),
      awaySince: null,
    },
    regime: 'outdoor',
    year: 2027,
  });
  assert.deepEqual(end, {
    night: RECORDED_FROST_NIGHT,
    lastClearNight: null,
    frostSeen: true,
  });
});

await test('a dropped night the gardener opened the app through is still silence once it is past', async () => {
  const { climate, days } = await minneapolisAutumn();
  const endOn18October = (awaySince: string | null) =>
    firstAutumnFrostNight({
      season: {
        climate,
        weather: forecastDays(without(days, '2027-10-17', '2027-10-17')),
        forecastFrom: calendarDay('2027-10-18'),
        awaySince: awaySince === null ? null : calendarDay(awaySince),
      },
      regime: 'outdoor',
      year: 2027,
    });

  assert.deepEqual(endOn18October(null), {
    night: RECORDED_FROST_NIGHT,
    lastClearNight: null,
    frostSeen: true,
  });
  assert.deepEqual(endOn18October('2027-10-08'), {
    night: '2027-10-17',
    lastClearNight: '2027-10-16',
    frostSeen: false,
  });
});

await test('a one-in-four frost night does not end a tender plant, but a past night forecast at freezing does', async () => {
  const { climate, days } = await minneapolisAutumn();
  const endOf = (temperature: number, forecastFrom: string) =>
    firstAutumnFrostNight({
      season: {
        climate,
        weather: forecastDays(
          changedOn(days, '2027-10-18', {
            frost_band: 'elevated',
            frost_probability: 0.25,
            temperature_min_c: temperature,
          }),
        ),
        forecastFrom: calendarDay(forecastFrom),
        awaySince: null,
      },
      regime: 'outdoor',
      year: 2027,
    });

  assert.equal(endOf(3, '2027-10-15').night, RECORDED_FROST_NIGHT);
  assert.equal(endOf(-0.5, '2027-10-20').night, '2027-10-18');
});

await test('a one-in-four frost night still covers a tender plant beside its last-picking card', async () => {
  const season = await tomatoSeason(undefined, (days) =>
    changedOn(days, '2027-10-18', {
      frost_band: 'elevated',
      frost_probability: 0.25,
      temperature_min_c: 1,
    }),
  );
  const onThatNight = season.resolutions.filter(
    (entry) => entry.family === 'frost.protect' && lastUsableDate(entry.task) === '2027-10-18',
  );
  const picking = onThatNight.filter(
    (entry) => entry.task.template_id === 'frost.protect.last_picking',
  );
  const cover = onThatNight.filter((entry) => entry.task.template_id === 'frost.protect.cover');
  assert.ok(picking.length > 0);
  assert.ok(cover.length > 0);
  const coverIds = new Set(cover.map((entry) => entry.task.id));
  assert.ok(picking.every((entry) => !coverIds.has(entry.task.id)));
});

await test('an absence that began before the autumn still ends a tender plant past the average', async () => {
  const { climate, days } = await minneapolisAutumn();
  const end = firstAutumnFrostNight({
    season: {
      climate,
      weather: forecastDays(without(days, '2027-07-02', '2027-11-04')),
      forecastFrom: calendarDay('2027-11-05'),
      awaySince: calendarDay('2027-07-01'),
    },
    regime: 'outdoor',
    year: 2027,
  });
  assert.ok(end.night < '2027-11-05');
  assert.equal(end.lastClearNight, '2027-07-01');
});

await test('a tender plant left in fruit for the summer ends unseen from the night the gardener went away', async () => {
  const { climate, days } = await minneapolisAutumn();
  const bed = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const fruiting = {
    ...bed,
    plantings: bed.plantings.map((planting) => ({
      ...planting,
      status: 'active' as const,
      current_stage_key: 'fruiting' as const,
      stage_entered_on: calendarDay('2027-06-20'),
      started_on: calendarDay('2027-05-25'),
    })),
  };
  const settled = settledSpace(
    fruiting,
    await loadCropIndex(),
    {
      climate,
      weather: forecastDays(without(days, '2027-06-24', '2027-10-19')),
      forecastFrom: calendarDay('2027-10-20'),
      awaySince: calendarDay('2027-06-23'),
    },
    calendarDay('2027-10-20'),
  );
  const [tomato] = settled.plantings;
  assert.ok(tomato);
  assert.notEqual(tomato.status, 'active');
  assert.equal(tomato.ending_awaits_answer, true);
  assert.equal(tomato.last_clear_night, '2027-06-23');
});

await test('a forecast that stops short ends a tender plant after the last answered night even when the gardener was not away', async () => {
  const { climate, days } = await minneapolisAutumn();
  const end = firstAutumnFrostNight({
    season: {
      climate,
      weather: forecastDays(without(days, '2027-10-10', '2027-12-31')),
      forecastFrom: calendarDay('2027-09-25'),
      awaySince: null,
    },
    regime: 'outdoor',
    year: 2027,
  });
  assert.equal(end.lastClearNight, '2027-10-09');
  assert.ok(end.night > '2027-10-09');
  assert.ok(end.night < RECORDED_FROST_NIGHT);
});

await test('a frost the forecast showed is a seen ending, and a night the average stood in for is not', async () => {
  const { climate, days } = await minneapolisAutumn();
  const endWith = (weather: readonly ForecastDay[]) =>
    firstAutumnFrostNight({
      season: {
        climate,
        weather: forecastDays(weather),
        forecastFrom: calendarDay('2027-09-25'),
        awaySince: null,
      },
      regime: 'outdoor',
      year: 2027,
    });

  const seen = endWith(days);
  assert.equal(seen.night, RECORDED_FROST_NIGHT);
  assert.equal(seen.frostSeen, true);

  const standIn = endWith([]);
  assert.equal(standIn.lastClearNight, null);
  assert.equal(standIn.frostSeen, false);

  const afterLastClear = endWith(without(days, '2027-10-10', '2027-12-31'));
  assert.equal(afterLastClear.lastClearNight, '2027-10-09');
  assert.equal(afterLastClear.frostSeen, false);
});

await test('a planting stores that its frost was seen only when the forecast showed one', async () => {
  const { climate, days } = await minneapolisAutumn();
  const bed = await loadSpaceFile('fixtures/minneapolis-cherry-tomato-alone.yaml');
  const fruiting = {
    ...bed,
    plantings: bed.plantings.map((planting) => ({
      ...planting,
      status: 'active' as const,
      current_stage_key: 'fruiting' as const,
      stage_entered_on: calendarDay('2027-06-20'),
      started_on: calendarDay('2027-05-25'),
    })),
  };
  const crops = await loadCropIndex();
  const settledWith = (weather: readonly ForecastDay[]) =>
    settledSpace(
      fruiting,
      crops,
      {
        climate,
        weather: forecastDays(weather),
        forecastFrom: calendarDay('2027-09-25'),
        awaySince: null,
      },
      calendarDay('2027-11-05'),
    ).plantings[0];

  const seen = settledWith(days);
  assert.ok(seen);
  assert.equal(seen.ended_on, RECORDED_FROST_NIGHT);
  assert.equal(seen.ended_on_seen, true);

  const standIn = settledWith([]);
  assert.ok(standIn);
  assert.equal(standIn.ending_awaits_answer, true);
  assert.notEqual(standIn.ended_on, undefined);
  assert.equal(standIn.ended_on_seen, undefined);
});
