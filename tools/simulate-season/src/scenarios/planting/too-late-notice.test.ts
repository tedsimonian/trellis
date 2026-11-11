import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  calendarDay,
  defaultUnitPreferences,
  forecastSchema,
  parseIsoDate,
  plantingSchema,
  readForecast,
  type CalendarDay,
  type GardenSpace,
  type Planting,
  type Task,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { plantingsToldTooLate, runDay, TOO_LATE_TEMPLATE_ID } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const HOT_HIGH_C = 38;

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-succession-bed.yaml']);
const [bought] = await loadSpaceFiles(['fixtures/minneapolis-bought-plants.yaml']);
assert.ok(bed);
assert.ok(bought);
const [firstPlanting] = bed.plantings;
assert.ok(firstPlanting);
const template: Planting = firstPlanting;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const mild = readForecast(recording);
const hot = readForecast({
  ...recording,
  days: recording.days.map((day) => ({ ...day, temperature_max_c: HOT_HIGH_C })),
});
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(bed, calendarDay('2027-03-01'));
const units = defaultUnitPreferences(bed.location.country);

interface DayOptions {
  readonly climate: typeof climate;
  readonly forecast: typeof mild;
  readonly openTasks: readonly Task[];
  readonly toldTooLate: readonly Task[];
  readonly unanswered: readonly Task[];
}

const QUIET: DayOptions = {
  climate,
  forecast: mild,
  openTasks: [],
  toldTooLate: [],
  unanswered: [],
};

function runOn(space: GardenSpace, today: CalendarDay, options: Partial<DayOptions> = {}) {
  const day = { ...QUIET, ...options };
  return runDay({
    at: parseIsoDate(today),
    today,
    units,
    space,
    crops,
    climate: day.climate,
    forecast: day.forecast,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: day.openTasks,
    recentlyReleased: [],
    answered: new Set(),
    unanswered: day.unanswered,
    toldTooLate: plantingsToldTooLate(day.toldTooLate),
    releasedThisWeek: 0,
  });
}

function unsown(cropSlug: string, plannedOn: CalendarDay): GardenSpace {
  assert.ok(bed);
  return {
    ...bed,
    plantings: [
      {
        ...template,
        crop_slug: cropSlug,
        cultivar: undefined,
        status: 'planned',
        current_stage_key: 'sown',
        stage_entered_on: plannedOn,
        raised_under_cover: false,
        started_on: undefined,
      },
    ],
  };
}

function boughtTomato(on: CalendarDay): GardenSpace {
  assert.ok(bought);
  const planting = plantingSchema.parse({
    id: 'tomato',
    container_id: 'bought-grow-bags',
    crop_slug: 'cherry-tomato',
    quantity: 2,
    source: 'seedling',
    current_stage_key: 'seedling',
    stage_entered_on: on,
    status: 'planned',
  });
  return { ...bought, plantings: [planting] };
}

function templates(outcome: ReturnType<typeof runOn>): readonly string[] {
  return outcome.tasks.map((task) => task.template_id);
}

function notices(outcome: ReturnType<typeof runOn>): readonly Task[] {
  return outcome.tasks.filter((task) => task.template_id === TOO_LATE_TEMPLATE_ID);
}

const PLANNED = calendarDay('2027-03-01');

void test('a direct sowing that shut with nothing sown gets one notice and then stops', () => {
  const space = unsown('carrot', PLANNED);
  assert.deepEqual(notices(runOn(space, calendarDay('2027-06-22'))), []);

  const first = runOn(space, calendarDay('2027-07-07'));
  assert.equal(notices(first).length, 1);
  assert.deepEqual(
    templates(first).filter((id) => id !== TOO_LATE_TEMPLATE_ID),
    [],
  );

  const open = notices(first);
  assert.deepEqual(notices(runOn(space, calendarDay('2027-07-08'), { openTasks: open })), []);
});

void test('a planting held for good weeks ago and never told still gets its notice', () => {
  const outcome = runOn(unsown('carrot', PLANNED), calendarDay('2027-08-20'));
  assert.equal(notices(outcome).length, 1);
});

void test('a plant chosen after the sowing shut gets no notice', () => {
  const space = unsown('carrot', calendarDay('2027-12-10'));
  assert.deepEqual(notices(runOn(space, calendarDay('2027-12-10'))), []);
});

void test('a few hot days do not hold back the seed the sowing will need', () => {
  const outcome = runOn(unsown('carrot', PLANNED), calendarDay('2027-05-10'), { forecast: hot });
  assert.ok(templates(outcome).some((id) => id.startsWith('acquire.seed')));
});

void test('a seed is not bought for a sowing held for good', () => {
  const outcome = runOn(unsown('carrot', PLANNED), calendarDay('2027-07-07'));
  assert.equal(
    templates(outcome).some((id) => id.startsWith('acquire.')),
    false,
  );
});

void test('a plant bought too late to crop gets a notice and nothing else', () => {
  const outcome = runOn(boughtTomato(calendarDay('2027-08-20')), calendarDay('2027-08-20'));
  assert.deepEqual(templates(outcome), [TOO_LATE_TEMPLATE_ID]);
});

void test('a plant bought in time gets no notice', () => {
  const outcome = runOn(boughtTomato(calendarDay('2027-04-20')), calendarDay('2027-04-20'));
  assert.deepEqual(notices(outcome), []);
});

function tomatoStillInItsTray(): GardenSpace {
  assert.ok(bought);
  const planting = plantingSchema.parse({
    id: 'tomato',
    container_id: 'bought-grow-bags',
    crop_slug: 'cherry-tomato',
    quantity: 2,
    source: 'seed',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-04-20',
    started_on: '2027-04-20',
    status: 'active',
    raised_under_cover: true,
    last_watered_on: '2027-04-20',
  });
  return { ...bought, plantings: [planting] };
}

void test('a tray plant that cannot go out in time gets one notice and stops asking for water', () => {
  const space = tomatoStillInItsTray();
  assert.deepEqual(
    templates(runOn(space, calendarDay('2027-06-25'))).filter((id) => id.startsWith('water.')),
    ['water.indoor.until_it_drains'],
  );

  const first = runOn(space, calendarDay('2027-07-05'));
  assert.deepEqual(templates(first), [TOO_LATE_TEMPLATE_ID]);
  assert.deepEqual(
    templates(runOn(space, calendarDay('2027-08-10'), { toldTooLate: notices(first) })),
    [],
  );
});

void test('a tray plant started in time is not told it is too late', () => {
  const outcome = runOn(tomatoStillInItsTray(), calendarDay('2027-05-25'));
  assert.deepEqual(notices(outcome), []);
});

void test('a planting taken out after its notice gets no notice again', () => {
  const removed = (space: GardenSpace): GardenSpace => ({
    ...space,
    plantings: space.plantings.map((planting) => ({ ...planting, status: 'removed' as const })),
  });
  assert.deepEqual(
    notices(runOn(removed(unsown('carrot', PLANNED)), calendarDay('2027-07-08'))),
    [],
  );
  assert.deepEqual(
    templates(runOn(removed(tomatoStillInItsTray()), calendarDay('2027-07-21'))),
    [],
  );
});

void test('a notice already answered is never sent again, and the planting it kept gets no cards', () => {
  const carrot = unsown('carrot', PLANNED);
  const carrotNotice = notices(runOn(carrot, calendarDay('2027-07-07')));
  assert.equal(carrotNotice.length, 1);
  assert.deepEqual(
    templates(runOn(carrot, calendarDay('2027-07-08'), { toldTooLate: carrotNotice })),
    [],
  );

  const tray = tomatoStillInItsTray();
  const trayNotice = notices(runOn(tray, calendarDay('2027-07-05')));
  assert.equal(trayNotice.length, 1);
  assert.deepEqual(
    templates(runOn(tray, calendarDay('2027-07-21'), { toldTooLate: trayNotice })),
    [],
  );
});

void test('a tray plant told it is too late gets no cards for the rest of the year', () => {
  const tray = tomatoStillInItsTray();
  const trayNotice = notices(runOn(tray, calendarDay('2027-07-05')));
  assert.equal(trayNotice.length, 1);
  for (const day of [
    '2027-09-30',
    '2027-10-15',
    '2027-10-30',
    '2028-01-15',
    '2028-03-01',
  ] as const) {
    assert.deepEqual(templates(runOn(tray, calendarDay(day), { toldTooLate: trayNotice })), []);
  }
});

void test("a planting kept after last year's notice gets its cards again this year", () => {
  const carrotNotice = notices(runOn(unsown('carrot', PLANNED), calendarDay('2027-07-07')));
  assert.equal(carrotNotice.length, 1);
  const sown = unsown('carrot', PLANNED);
  const growing: GardenSpace = {
    ...sown,
    plantings: sown.plantings.map((planting) => ({
      ...planting,
      status: 'active' as const,
      stage_entered_on: calendarDay('2028-05-01'),
      started_on: calendarDay('2028-05-01'),
    })),
  };
  const outcome = runOn(growing, calendarDay('2028-06-15'), { toldTooLate: carrotNotice });
  assert.ok(templates(outcome).length > 0);
  assert.deepEqual(notices(outcome), []);
});

void test('a planting told it is too late is not asked about the jobs it missed', () => {
  const space = unsown('carrot', PLANNED);
  const missed = runOn(space, calendarDay('2027-06-22')).tasks.filter((task) =>
    task.template_id.startsWith('sow.'),
  );
  assert.ok(missed.length > 0);
  const notice = notices(runOn(space, calendarDay('2027-07-07')));
  assert.equal(notice.length, 1);
  for (const day of ['2027-07-07', '2027-07-08', '2027-07-10', '2027-07-14'] as const) {
    const outcome = runOn(space, calendarDay(day), { unanswered: missed, toldTooLate: notice });
    assert.deepEqual(templates(outcome), [], day);
  }
});

void test('a carrot reported sown after its notice gets its cards again', () => {
  const carrot = unsown('carrot', PLANNED);
  const notice = notices(runOn(carrot, calendarDay('2027-07-07')));
  assert.equal(notice.length, 1);
  const sown: GardenSpace = {
    ...carrot,
    plantings: carrot.plantings.map((planting) => ({
      ...planting,
      status: 'active' as const,
      stage_entered_on: calendarDay('2027-07-10'),
      started_on: calendarDay('2027-07-10'),
      last_watered_on: calendarDay('2027-07-10'),
    })),
  };
  const outcome = runOn(sown, calendarDay('2027-07-20'), { toldTooLate: notice });
  assert.ok(templates(outcome).length > 0);
  assert.deepEqual(notices(outcome), []);
});

void test('a tray plant reported planted out after its notice gets its cards again', () => {
  const tray = tomatoStillInItsTray();
  const notice = notices(runOn(tray, calendarDay('2027-07-05')));
  assert.equal(notice.length, 1);
  const plantedOut: GardenSpace = {
    ...tray,
    plantings: tray.plantings.map((planting) => ({
      ...planting,
      current_stage_key: 'vegetative' as const,
      stage_entered_on: calendarDay('2027-07-25'),
      raised_under_cover: false,
      last_watered_on: calendarDay('2027-07-25'),
    })),
  };
  const outcome = runOn(plantedOut, calendarDay('2027-08-01'), { toldTooLate: notice });
  assert.ok(templates(outcome).length > 0);
});

function boughtAndCollected(on: CalendarDay): GardenSpace {
  assert.ok(bought);
  const planting = plantingSchema.parse({
    id: 'tomato',
    container_id: 'bought-grow-bags',
    crop_slug: 'cherry-tomato',
    quantity: 2,
    source: 'seedling',
    current_stage_key: 'seedling',
    stage_entered_on: on,
    started_on: on,
    status: 'active',
    supply_marks: [{ supply: 'plant', mark: 'have_it' }],
  });
  return { ...bought, plantings: [planting] };
}

void test('a bought plant with no time left to harden off is told so the first day and gets no watering', () => {
  const space = boughtAndCollected(calendarDay('2027-07-03'));
  assert.deepEqual(notices(runOn(space, calendarDay('2027-07-03'))), []);

  const first = runOn(space, calendarDay('2027-07-04'));
  assert.deepEqual(templates(first), [TOO_LATE_TEMPLATE_ID]);
});

const FAIRBANKS_FROSTS = {
  last_spring_frost: { p10_day_of_year: 128, p50_day_of_year: 140, p90_day_of_year: 152 },
  first_autumn_frost: { p10_day_of_year: 225, p50_day_of_year: 237, p90_day_of_year: 248 },
};

void test('a squash with too short a season is told so and never sown indoors', () => {
  assert.ok(bought);
  const planting = plantingSchema.parse({
    id: 'squash',
    container_id: 'bought-raised-bed',
    crop_slug: 'squash',
    quantity: 1,
    source: 'seed',
    current_stage_key: 'sown',
    stage_entered_on: '2027-03-01',
    status: 'planned',
    raised_under_cover: true,
  });
  const space = { ...bought, plantings: [planting] };
  const outcome = runOn(space, calendarDay('2027-04-25'), {
    climate: { ...climate, ...FAIRBANKS_FROSTS },
  });
  assert.deepEqual(templates(outcome), [TOO_LATE_TEMPLATE_ID]);
});
