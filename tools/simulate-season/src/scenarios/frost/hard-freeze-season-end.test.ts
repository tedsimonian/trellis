import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type CalendarDay,
  formatIsoDate,
  forecastDaySchema,
  fromDayOfYear,
  forecastDays,
  type ForecastDay,
  forecastSchema,
  parseIsoDate,
  plantingSchema,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { firstKillingFreezeNight } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason, type SeasonResult } from '../../simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');
const LAST_RECORDED_DAY = calendarDay('2027-10-31');
const LAST_WINTER_DAY = calendarDay('2028-02-28');
const MILD_WINTER_LOW_C = -5;
const HARD_WINTER_LOW_C = -12;
const HARD_WINTER_BEGINS = calendarDay('2027-12-01');

async function recording(): Promise<ReturnType<typeof forecastSchema.parse>> {
  return forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  );
}

function winterAfter(days: readonly ForecastDay[]): readonly ForecastDay[] {
  const last = days.at(-1);
  assert.ok(last);
  assert.equal(last.date, LAST_RECORDED_DAY);
  const winter: ForecastDay[] = [];
  for (
    let at = addDays(parseIsoDate(last.date), 1);
    formatIsoDate(at) <= LAST_WINTER_DAY;
    at = addDays(at, 1)
  ) {
    const date = formatIsoDate(at);
    winter.push(
      forecastDaySchema.parse({
        ...last,
        date,
        temperature_min_c: date < HARD_WINTER_BEGINS ? MILD_WINTER_LOW_C : HARD_WINTER_LOW_C,
        frost_probability: 1,
        frost_band: 'high',
      }),
    );
  }
  return [...days, ...winter];
}

function plantedWith(slugs: readonly string[]) {
  return (spaces: Awaited<ReturnType<typeof loadSpaceFiles>>) => {
    const [bed, ...rest] = spaces;
    assert.ok(bed);
    return [
      {
        ...bed,
        plantings: slugs.map((slug) =>
          plantingSchema.parse({
            id: `planting-${slug}`,
            container_id: 'lettuce-bed',
            crop_slug: slug,
            quantity: 4,
            source: 'seed',
            status: 'active',
            current_stage_key: 'vegetative',
            stage_entered_on: '2027-09-15',
            started_on: '2027-08-15',
          }),
        ),
      },
      ...rest,
    ];
  };
}

async function winterSeason(slugs: readonly string[]): Promise<SeasonResult> {
  const spaces = plantedWith(slugs)(
    await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']),
  );
  const [account] = spaces;
  assert.ok(account);
  const recorded = await recording();
  const { cell: climate } = await loadGuardedCell(account, FIRST_DAY);
  return simulateSeason({
    spaces,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording: { ...recorded, days: [...winterAfter(recorded.days)] },
    units: unitPreferencesFrom(account),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
  });
}

function plantingOf(season: SeasonResult, slug: string) {
  const planting = season.spaces
    .flatMap((space) => space.plantings)
    .find((entry) => entry.crop_slug === slug);
  assert.ok(planting);
  return planting;
}

function lastCardFor(season: SeasonResult, slug: string): CalendarDay | undefined {
  return season.resolutions
    .filter((entry) => entry.task.planting_id === `planting-${slug}`)
    .map((entry) => entry.releasedOn)
    .sort()
    .at(-1);
}

await test('an annual ends at the freeze its stage cannot survive and gets no card after it', async () => {
  const season = await winterSeason(['lettuce', 'kale']);

  const lettuce = plantingOf(season, 'lettuce');
  assert.notEqual(lettuce.status, 'active');
  assert.ok(lettuce.ended_on !== undefined && lettuce.ended_on <= '2027-11-01');
  const lettuceLast = lastCardFor(season, 'lettuce');
  assert.ok(lettuceLast === undefined || lettuceLast <= lettuce.ended_on);

  const kale = plantingOf(season, 'kale');
  assert.notEqual(kale.status, 'active');
  assert.equal(kale.ended_on, HARD_WINTER_BEGINS);
  const kaleLast = lastCardFor(season, 'kale');
  assert.ok(kaleLast === undefined || kaleLast <= HARD_WINTER_BEGINS);
});

await test('no card of any kind comes between the freeze and the end of the recorded winter', async () => {
  const season = await winterSeason(['lettuce', 'kale']);
  const lastEnd = HARD_WINTER_BEGINS;
  const late = season.resolutions.filter((entry) => entry.releasedOn > lastEnd);
  assert.deepEqual(
    late.map((entry) => `${entry.releasedOn} ${entry.task.headline}`),
    [],
  );
});

await test('a place whose coldest night never reaches the killing low ends nothing on a hard freeze', async () => {
  const [account] = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
  assert.ok(account);
  const { cell } = await loadGuardedCell(account, FIRST_DAY);
  const recorded = await recording();
  const season = {
    climate: cell,
    weather: forecastDays(winterAfter(recorded.days)),
    forecastFrom: calendarDay('2027-11-15'),
    awaySince: null,
  };
  const mild = { ...cell, mean_annual_extreme_min_c: 0.9 };
  assert.equal(
    firstKillingFreezeNight(
      { season: { ...season, climate: mild }, regime: 'outdoor', year: 2027 },
      'half_hardy',
    ),
    null,
  );
  assert.equal(
    firstKillingFreezeNight({ season, regime: 'outdoor', year: 2027 }, 'very_hardy')?.night,
    HARD_WINTER_BEGINS,
  );
});

await test('with no weather past the average first frost a hardy annual ends three weeks after it', async () => {
  const [account] = await loadSpaceFiles(['fixtures/minneapolis-lettuce-alone.yaml']);
  assert.ok(account);
  const { cell } = await loadGuardedCell(account, FIRST_DAY);
  const season = {
    climate: cell,
    weather: forecastDays([]),
    forecastFrom: calendarDay('2027-11-30'),
    awaySince: null,
  };
  const end = firstKillingFreezeNight({ season, regime: 'outdoor', year: 2027 }, 'hardy');
  const average = fromDayOfYear(2027, cell.first_autumn_frost.p50_day_of_year);
  assert.equal(end?.night, formatIsoDate(addDays(average, 21)));
});
