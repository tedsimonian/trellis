import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  calendarDay,
  parseIsoDate,
  readForecast,
  PASS_SAFETY_LIMITS,
  type Task,
} from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const SOWN_ON = calendarDay('2027-05-01');
const FIVE_DAYS_AFTER_SOWING = calendarDay('2027-05-06');
const OPEN_FOR_DAYS = 30;
const SHOOTS_CHECK_IN = 'observe.confirm.germinated';
const CARROT_CAME_UP_ON = calendarDay('2027-04-26');
const THIN_CARD = 'thin.seedlings';
const WATERING_AND_THINNING_CARDS = 2;
const SUPPLY_LEAVING_ROOM = PASS_SAFETY_LIMITS.maxOpenPerSpace - WATERING_AND_THINNING_CARDS;

async function carrotUpAndRadishSown() {
  const loaded = await loadSpaceFile('fixtures/minneapolis-lettuce-alone.yaml');
  const sown = loaded.plantings.map((planting) => ({
    ...planting,
    status: 'active' as const,
    stage_entered_on: SOWN_ON,
    started_on: SOWN_ON,
  }));
  const radishes = sown.map((planting) => ({
    ...planting,
    id: 'planting-radish',
    crop_slug: 'radish',
    current_stage_key: 'sown' as const,
  }));
  const carrots = sown.map((planting) => ({
    ...planting,
    id: 'planting-carrot',
    crop_slug: 'carrot',
    current_stage_key: 'germinated' as const,
    stage_entered_on: CARROT_CAME_UP_ON,
  }));
  return { ...loaded, plantings: [...radishes, ...carrots] };
}

async function recordedForecast() {
  return readForecast(await loadSeasonRecording(MINNEAPOLIS_RECORDING));
}

interface OpenCards {
  readonly supply: number;
  readonly checkIns: number;
}

async function templatesOn(open: OpenCards): Promise<readonly string[]> {
  const space = await carrotUpAndRadishSown();
  const today = FIVE_DAYS_AFTER_SOWING;
  const recording = await recordedForecast();
  const climate = await loadClimate(space, today);
  const context = {
    at: parseIsoDate(today),
    today,
    units: unitPreferencesFrom(space),
    space,
    crops: await loadCropIndex(),
    climate,
    forecast: { ...recording, days: recording.days.narrowedTo(today, today) },
    forecastReach: 'stops_short_of_today' as const,
    minutesAWeek: null,
    recentlyReleased: [],
    answered: new Set<string>(),
    unanswered: [],
    toldTooLate: new Set<string>(),
    releasedThisWeek: 0,
  };
  const bare = runDay({ ...context, openTasks: [] });
  const [anyCard] = bare.tasks.filter((task) => !task.template_id.startsWith('observe.'));
  assert.ok(anyCard);
  const openCard = (id: string, template_id: string, planting_id: string | null): Task => ({
    ...anyCard,
    id,
    planting_id,
    template_id,
    window_start: parseIsoDate(today),
    window_end: addDays(parseIsoDate(today), OPEN_FOR_DAYS),
  });
  const openTasks: readonly Task[] = [
    ...Array.from({ length: open.supply }, (_, index) =>
      openCard(`open-supply-${String(index)}`, 'acquire.seed', null),
    ),
    ...Array.from({ length: open.checkIns }, (_, index) =>
      openCard(
        `open-check-in-${String(index)}`,
        SHOOTS_CHECK_IN,
        `planting-earlier-${String(index)}`,
      ),
    ),
  ];
  return runDay({ ...context, openTasks }).tasks.map((task) => task.template_id);
}

await test('a radish sown 5 days ago is asked about shoots with the space full of open cards', async () => {
  assert.ok((await templatesOn({ supply: 0, checkIns: 0 })).includes(SHOOTS_CHECK_IN));
  assert.ok(
    (await templatesOn({ supply: PASS_SAFETY_LIMITS.maxOpenPerSpace, checkIns: 0 })).includes(
      SHOOTS_CHECK_IN,
    ),
  );
});

await test('a check-in released today leaves room under the open cap for a thinning card', async () => {
  const released = await templatesOn({ supply: SUPPLY_LEAVING_ROOM, checkIns: 0 });
  assert.ok(released.includes(SHOOTS_CHECK_IN));
  assert.ok(released.includes(THIN_CARD));
});

await test('an open check-in leaves room under the open cap for a thinning card', async () => {
  const released = await templatesOn({ supply: SUPPLY_LEAVING_ROOM, checkIns: 1 });
  assert.ok(released.includes(THIN_CARD));
});
