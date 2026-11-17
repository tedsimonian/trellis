import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  type ClimateCell,
  DAYS_PER_WEEK,
  dayOfYear,
  forecastSchema,
  fromDayOfYear,
  parseIsoDate,
  readForecast,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { runDay, sowingOutlookFor } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const FIRST_DAY = calendarDay('2027-03-01');
const APRIL_19 = parseIsoDate('2027-04-19');
const SOIL_WARMS_IN_JULY = 190;
const SOIL_WARMS_IN_LATE_AUGUST = 240;
const FIRST_DAY_OF_THE_YEAR = 1;
const OUTDOORS = { exposure: 'outdoor' } as const;

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(bed);
const { cell } = await loadGuardedCell(bed, FIRST_DAY);
const crops = indexCropsBySlug(await loadValidatedCrops());
const lateCell = {
  ...cell,
  soil_temp_10c_day_of_year: SOIL_WARMS_IN_JULY,
  warm_soil_day_of_year: null,
  warm_soil_never: null,
};
const warmSoilComesLateCell = { ...cell, warm_soil_day_of_year: SOIL_WARMS_IN_JULY };
const warmSoilNeverCell = { ...cell, warm_soil_day_of_year: null, warm_soil_never: true };

await test('sweet corn is not offered when the soil warms after its sowing window closes', () => {
  const corn = crops.get('sweetcorn');
  assert.ok(corn);
  assert.notEqual(
    sowingOutlookFor({ crop: corn, climate: cell, place: OUTDOORS }, APRIL_19).kind,
    'soil_warms_too_late',
  );
  assert.deepEqual(sowingOutlookFor({ crop: corn, climate: lateCell, place: OUTDOORS }, APRIL_19), {
    kind: 'soil_warms_too_late',
    warms_on: fromDayOfYear(2027, SOIL_WARMS_IN_JULY),
  });
});

await test('sweet corn waits for the warm soil day when the ten-degree day is early', () => {
  const corn = crops.get('sweetcorn');
  assert.ok(corn);
  assert.deepEqual(
    sowingOutlookFor({ crop: corn, climate: warmSoilComesLateCell, place: OUTDOORS }, APRIL_19),
    {
      kind: 'soil_warms_too_late',
      warms_on: fromDayOfYear(2027, SOIL_WARMS_IN_JULY),
    },
  );
});

function cornOutdoorsClose(): Date {
  const corn = crops.get('sweetcorn');
  assert.ok(corn);
  const outlook = sowingOutlookFor({ crop: corn, climate: cell, place: OUTDOORS }, APRIL_19);
  assert.ok(outlook.kind === 'available' && outlook.outdoors !== null);
  return outlook.outdoors.closes;
}

await test('sweet corn is held when the warm soil day leaves under a week of its window', () => {
  const corn = crops.get('sweetcorn');
  assert.ok(corn);
  const dayBeforeTheClose = dayOfYear(cornOutdoorsClose()) - 1;
  assert.deepEqual(
    sowingOutlookFor(
      {
        crop: corn,
        climate: { ...cell, warm_soil_day_of_year: dayBeforeTheClose },
        place: OUTDOORS,
      },
      APRIL_19,
    ),
    { kind: 'soil_warms_too_late', warms_on: fromDayOfYear(2027, dayBeforeTheClose) },
  );
});

await test('sweet corn is offered when the warm soil day leaves a full week of its window', () => {
  const corn = crops.get('sweetcorn');
  assert.ok(corn);
  const aWeekBeforeTheEnd = dayOfYear(cornOutdoorsClose()) - (DAYS_PER_WEEK - 1);
  assert.equal(
    sowingOutlookFor(
      {
        crop: corn,
        climate: { ...cell, warm_soil_day_of_year: aWeekBeforeTheEnd },
        place: OUTDOORS,
      },
      APRIL_19,
    ).kind,
    'available',
  );
});

function shortWindowCorn() {
  const corn = crops.get('sweetcorn');
  assert.ok(corn);
  return {
    ...corn,
    sowing: {
      ...corn.sowing,
      sow_outdoor_weeks_relative_to_last_frost: { min: 0, max: 0 },
      late_sowing_habit: 'none' as const,
    },
  };
}

await test('a window shorter than a week is offered when the soil is warm before it opens', () => {
  const corn = shortWindowCorn();
  const warmAllYear = { ...cell, warm_soil_day_of_year: FIRST_DAY_OF_THE_YEAR };
  const outlook = sowingOutlookFor({ crop: corn, climate: warmAllYear, place: OUTDOORS }, APRIL_19);
  assert.ok(outlook.kind === 'available' && outlook.outdoors !== null);
  const opens = dayOfYear(outlook.outdoors.opens);
  assert.ok(dayOfYear(outlook.outdoors.closes) - opens < DAYS_PER_WEEK);
  for (const warmDay of [opens - 1, opens]) {
    const warm = { ...cell, warm_soil_day_of_year: warmDay };
    assert.equal(
      sowingOutlookFor({ crop: corn, climate: warm, place: OUTDOORS }, APRIL_19).kind,
      'available',
    );
  }
  const warmsInside = { ...cell, warm_soil_day_of_year: opens + 1 };
  assert.equal(
    sowingOutlookFor({ crop: corn, climate: warmsInside, place: OUTDOORS }, APRIL_19).kind,
    'soil_warms_too_late',
  );
});

await test('sweet corn is not offered where the soil never reaches the warm line', () => {
  const corn = crops.get('sweetcorn');
  assert.ok(corn);
  assert.deepEqual(
    sowingOutlookFor({ crop: corn, climate: warmSoilNeverCell, place: OUTDOORS }, APRIL_19),
    {
      kind: 'soil_warms_too_late',
      warms_on: null,
    },
  );
});

await test('a crop that germinates in cool soil keeps its window when the soil warms late', () => {
  const lettuce = crops.get('lettuce');
  assert.ok(lettuce);
  assert.equal(
    sowingOutlookFor({ crop: lettuce, climate: lateCell, place: OUTDOORS }, APRIL_19).kind,
    'available',
  );
  assert.equal(
    sowingOutlookFor({ crop: lettuce, climate: warmSoilComesLateCell, place: OUTDOORS }, APRIL_19)
      .kind,
    'available',
  );
  assert.equal(
    sowingOutlookFor({ crop: lettuce, climate: warmSoilNeverCell, place: OUTDOORS }, APRIL_19).kind,
    'available',
  );
});

const bagCourgette = {
  ...bed,
  plantings: bed.plantings.filter((planting) => planting.crop_slug === 'courgette'),
};
const recording = readForecast(
  forecastSchema.parse(
    JSON.parse(
      await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8'),
    ),
  ),
);

function seedCardsFor(climate: ClimateCell) {
  const today = calendarDay('2027-04-19');
  const outcome = runDay({
    at: APRIL_19,
    today,
    units: unitPreferencesFrom(bagCourgette),
    space: bagCourgette,
    crops,
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(today, today) },
    forecastReach: 'stops_short_of_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.tasks.filter((task) => task.template_id.startsWith('acquire.seed'));
}

await test('no seed card for a courgette sown in the bag when the soil warms after every outdoor window', () => {
  assert.equal(seedCardsFor(cell).length, 1);
  assert.deepEqual(seedCardsFor({ ...cell, warm_soil_day_of_year: SOIL_WARMS_IN_LATE_AUGUST }), []);
});

await test('no seed card for a courgette where the soil never reaches the warm line', () => {
  assert.deepEqual(seedCardsFor(warmSoilNeverCell), []);
});

await test('a cell whose warm soil nobody has worked out is checked against the ten-degree day', () => {
  const unknown = { ...cell, warm_soil_day_of_year: null, warm_soil_never: null };
  assert.equal(seedCardsFor(unknown).length, 1);
  assert.deepEqual(
    seedCardsFor({ ...unknown, soil_temp_10c_day_of_year: SOIL_WARMS_IN_LATE_AUGUST }),
    [],
  );
});
