import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  defaultUnitPreferences,
  forecastSchema,
  formatIsoDate,
  parseIsoDate,
  positiveInt,
  readForecast,
  type ClimateCell,
  type GardenSpace,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-succession-bed.yaml']);
assert.ok(bed);
const [firstPlanting] = bed.plantings;
assert.ok(firstPlanting);
function bushBeansStartedOn(
  startedOn: string,
  stage: GardenSpace['plantings'][number]['current_stage_key'],
  stageEnteredOn: string,
): GardenSpace {
  assert.ok(bed);
  assert.ok(firstPlanting);
  return {
    ...bed,
    plantings: [
      {
        ...firstPlanting,
        crop_slug: 'bush-bean',
        cultivar: undefined,
        quantity: positiveInt(12),
        current_stage_key: stage,
        stage_entered_on: calendarDay(stageEnteredOn),
        started_on: calendarDay(startedOn),
        last_watered_on: calendarDay(stageEnteredOn),
      },
    ],
  };
}
const sownLastJune = bushBeansStartedOn('2027-06-01', 'vegetative', '2027-06-15');
const startedIndoorsInApril = bushBeansStartedOn('2027-04-10', 'seedling', '2027-04-20');
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const forecast = readForecast({ ...recording, days: [] });
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(bed, calendarDay('2027-03-01'));
const units = defaultUnitPreferences(bed.location.country);

function successionCardsFrom(
  space: GardenSpace,
  first: string,
  dayCount: number,
  cell: ClimateCell = climate,
): readonly string[] {
  const cards: string[] = [];
  for (let index = 0; index < dayCount; index += 1) {
    const today = calendarDay(formatIsoDate(addDays(parseIsoDate(calendarDay(first)), index)));
    const outcome = runDay({
      at: parseIsoDate(today),
      today,
      units,
      space,
      crops,
      climate: cell,
      forecast,
      forecastReach: 'stops_short_of_today',
      minutesAWeek: null,
      openTasks: [],
      recentlyReleased: [],
      answered: new Set(),
      unanswered: [],
      toldTooLate: new Set(),
      releasedThisWeek: 0,
    });
    if (outcome.tasks.some((task) => task.template_id.startsWith('sow.succession')))
      cards.push(today);
  }
  return cards;
}

void test('no another-batch sowing card anchors on a sowing from last year, before or after the spring window opens', () => {
  assert.deepEqual(successionCardsFrom(sownLastJune, '2027-12-20', 240), []);
});

void test('the next batch is offered once it falls due inside the open window', () => {
  assert.notDeepEqual(successionCardsFrom(sownLastJune, calendarDay('2027-06-15'), 45), []);
});

void test('a sowing started indoors before the outdoor window opens still anchors the next batch', () => {
  const cards = successionCardsFrom(startedIndoorsInApril, '2027-04-10', 90);
  assert.notDeepEqual(cards, []);
});

const TAMPA_CLIMATE: ClimateCell = {
  ...climate,
  hardiness_zone: '9b',
  mean_annual_extreme_min_c: -3.5,
  last_spring_frost: { p10_day_of_year: 20, p50_day_of_year: 40, p90_day_of_year: 60 },
  first_autumn_frost: { p10_day_of_year: 330, p50_day_of_year: 349, p90_day_of_year: 365 },
  growing_season_days: 309,
  soil_temp_10c_day_of_year: 1,
  warm_nights_day_of_year: null,
};

void test('where no hard freeze comes, a hardy crop sown this spring still gets its next batch', () => {
  assert.ok(bed);
  assert.ok(firstPlanting);
  const radishSownInMarch: GardenSpace = {
    ...bed,
    plantings: [
      {
        ...firstPlanting,
        current_stage_key: 'seedling',
        stage_entered_on: calendarDay('2027-03-08'),
        started_on: calendarDay('2027-03-01'),
        last_watered_on: calendarDay('2027-03-08'),
      },
    ],
  };
  assert.notDeepEqual(successionCardsFrom(radishSownInMarch, '2027-03-08', 14, TAMPA_CLIMATE), []);
});

void test('where no hard freeze comes, a hardy crop sown in January still gets its next batch after spring opens', () => {
  assert.ok(bed);
  assert.ok(firstPlanting);
  const radishSownInJanuary: GardenSpace = {
    ...bed,
    plantings: [
      {
        ...firstPlanting,
        current_stage_key: 'seedling',
        stage_entered_on: calendarDay('2028-01-13'),
        started_on: calendarDay('2028-01-10'),
        last_watered_on: calendarDay('2028-01-13'),
      },
    ],
  };
  assert.notDeepEqual(
    successionCardsFrom(radishSownInJanuary, '2028-01-13', 30, TAMPA_CLIMATE),
    [],
  );
});

void test('where no hard freeze comes, a hardy crop sown in December gets its next batch before New Year', () => {
  assert.ok(bed);
  assert.ok(firstPlanting);
  const radishSownInDecember: GardenSpace = {
    ...bed,
    plantings: [
      {
        ...firstPlanting,
        current_stage_key: 'seedling',
        stage_entered_on: calendarDay('2027-12-14'),
        started_on: calendarDay('2027-12-10'),
        last_watered_on: calendarDay('2027-12-14'),
      },
    ],
  };
  const springOpensBeforeNewYear: ClimateCell = {
    ...TAMPA_CLIMATE,
    last_spring_frost: { p10_day_of_year: 5, p50_day_of_year: 20, p90_day_of_year: 40 },
  };
  const cards = successionCardsFrom(
    radishSownInDecember,
    '2027-12-20',
    12,
    springOpensBeforeNewYear,
  );
  assert.ok(cards.includes('2027-12-31'));
});
