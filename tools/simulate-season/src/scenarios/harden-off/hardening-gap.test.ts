import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  CARD_BODY_MAX_CHARS,
  calendarDay,
  type CalendarDay,
  defaultUnitPreferences,
  type ForecastDay,
  forecastDaySchema,
  forecastDays,
  forecastSchema,
  FORECAST_HORIZON_DAYS,
  type GardenSpace,
  type Planting,
  plantingSchema,
  readForecast,
  type TaskCandidate,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import {
  hardeningRunLength,
  plantingHardenedOff,
  replaySeason,
  runDay,
  type WeatherBefore,
} from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

const [account] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(account);
const garden: GardenSpace = account;
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(account, calendarDay('2027-03-01'));

const warmNights: ForecastDay[] = recording.days.map((day) =>
  forecastDaySchema.parse({
    ...day,
    temperature_min_c: 15,
    temperature_max_c: 24,
    frost_probability: 0,
    frost_band: 'none',
  }),
);

function plantingIn(id: string, containerId: string, slug: string, change: object): Planting {
  return plantingSchema.parse({
    id,
    container_id: containerId,
    crop_slug: slug,
    quantity: 3,
    source: 'seed',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-05-01',
    started_on: '2027-03-15',
    raised_under_cover: true,
    ...change,
  });
}

function released(
  plantings: readonly Planting[],
  days: readonly ForecastDay[],
  from: CalendarDay,
): readonly (TaskCandidate & { readonly on: string })[] {
  const space: GardenSpace = { ...garden, plantings: [...plantings] };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: [...days] }),
    from,
  });
  return season.days.flatMap((day) =>
    day.released.map((candidate) => ({ ...candidate, on: day.date })),
  );
}

const LAST_STEP = { hardening_off_days_done: 4, last_hardened_off_on: '2027-05-10' };

function harden(from: string, change: object = LAST_STEP): Map<string, string> {
  const cards = released(
    [plantingIn('tomato', 'grow-bags', 'cherry-tomato', change)],
    warmNights,
    calendarDay(from),
  ).filter((card) => card.family === 'harden_off');
  return new Map(cards.map((card) => [card.on, card.template_id]));
}

await test('hardening off asks whether the plants kept going once more than 3 days were missed', () => {
  const days = harden('2027-05-12');
  assert.match(days.get('2027-05-13') ?? '', /^harden_off\.(sheltered|open_sun)/);
  assert.match(days.get('2027-05-14') ?? '', /^harden_off\.(sheltered|open_sun)/);
  assert.equal(days.get('2027-05-15'), 'harden_off.check_in');
});

await test('the question does not wait on the weather', () => {
  const frosty = warmNights.map((day) =>
    forecastDaySchema.parse({
      ...day,
      temperature_max_c: day.date >= '2027-05-20' ? 2 : day.temperature_max_c,
    }),
  );
  const cards = released(
    [plantingIn('tomato', 'grow-bags', 'cherry-tomato', LAST_STEP)],
    frosty,
    calendarDay('2027-05-20'),
  ).filter((card) => card.family === 'harden_off');
  assert.ok(cards.length > 0);
  for (const card of cards) assert.match(card.template_id, /^harden_off\.check_in/);
});

await test('a gap that has slid planting out far past its date also offers "already in the ground"', () => {
  const [late] = [...harden('2027-05-30', { ...LAST_STEP, last_hardened_off_on: '2027-05-20' })];
  assert.ok(late);
  assert.match(late[1], /^harden_off\.check_in_slid/);
});

await test('days run on as usual when nothing was missed', () => {
  const days = harden('2027-05-12', { ...LAST_STEP, last_hardened_off_on: '2027-05-11' });
  assert.doesNotMatch(days.get('2027-05-12') ?? '', /check_in/);
  assert.doesNotMatch(days.get('2027-05-14') ?? '', /check_in/);
});

await test('a slid check-in names a plant-out date that has not passed', () => {
  const cards = released(
    [
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', {
        ...LAST_STEP,
        last_hardened_off_on: '2027-05-20',
      }),
    ],
    warmNights,
    calendarDay('2027-05-30'),
  ).filter((card) => card.template_id.startsWith('harden_off.check_in_slid'));
  const [late] = cards;
  assert.ok(late);
  const planting_out_date = late.slot_values['planting_out_date'];
  assert.equal(typeof planting_out_date, 'string');
  assert.ok(String(planting_out_date) >= late.on);
});

await test('a plant answered still growing is not asked about a run that began before the answer', () => {
  const crop = crops.get('cherry-tomato');
  assert.ok(crop);
  const asked = plantingIn('tomato', 'grow-bags', 'cherry-tomato', LAST_STEP);
  const answeredOn = calendarDay('2027-05-20');
  const answered = plantingHardenedOff(asked, answeredOn, hardeningRunLength(crop));
  const before = released([asked], warmNights, answeredOn);
  const after = released([answered], warmNights, answeredOn);
  assert.ok(before.some((card) => card.template_id.startsWith('harden_off.check_in')));
  assert.deepEqual(
    after.filter((card) => card.family === 'harden_off'),
    [],
  );
});

await test('a check-in over too many plants to name in its headline asks about these plants and lists them', () => {
  const cards = released(
    ['basil', 'cherry-tomato', 'cucumber'].map((slug) =>
      plantingIn(slug, 'grow-bags', slug, LAST_STEP),
    ),
    warmNights,
    calendarDay('2027-05-20'),
  ).filter((card) => card.template_id.startsWith('harden_off.check_in'));
  const [first] = cards;
  assert.ok(first);
  assert.equal(first.slot_values['hardening_asked'], 'these plants');
  assert.equal(
    first.slot_values['hardening_crops'],
    'These plants: basil, cherry tomato and cucumber.',
  );
  assert.match(
    String(first.slot_values['hardening_face']),
    /^These plants: basil, cherry tomato and cucumber\. I haven't heard about the last \d+ days\.$/,
  );
});

await test('a check-in over eight plants keeps its card face within the card', () => {
  const slugs = [
    'basil',
    'sweet-pepper',
    'cherry-tomato',
    'aubergine',
    'courgette',
    'cucumber',
    'watermelon',
    'squash',
  ];
  const [first] = released(
    slugs.map((slug) => plantingIn(slug, 'grow-bags', slug, LAST_STEP)),
    warmNights,
    calendarDay('2027-05-20'),
  ).filter((card) => card.template_id.startsWith('harden_off.check_in'));
  assert.ok(first);
  const face = String(first.slot_values['hardening_face']);
  assert.ok(face.length <= CARD_BODY_MAX_CHARS, face);
  assert.match(face, /^Basil, /);
  for (const name of ['bell pepper', 'eggplant', 'winter squash']) {
    assert.match(String(first.slot_values['hardening_crops']), new RegExp(name));
  }
});

function coldDaysOn(coldDates: readonly string[]): ForecastDay[] {
  return warmNights.map((day) =>
    coldDates.includes(day.date) ? forecastDaySchema.parse({ ...day, temperature_max_c: 5 }) : day,
  );
}

function hardenIn(days: readonly ForecastDay[], from: string): Map<string, string> {
  const cards = released(
    [plantingIn('tomato', 'grow-bags', 'cherry-tomato', LAST_STEP)],
    days,
    calendarDay(from),
  ).filter((card) => card.family === 'harden_off');
  return new Map(cards.map((card) => [card.on, card.template_id]));
}

await test('days held for weather are not counted as missed', () => {
  const coldDates = ['2027-05-11', '2027-05-12', '2027-05-13', '2027-05-14'];
  const days = hardenIn(coldDaysOn(coldDates), '2027-05-11');
  assert.equal(days.get('2027-05-15'), 'harden_off.sheltered');
});

await test('days that were not held still count as missed', () => {
  const days = hardenIn(coldDaysOn(['2027-05-11']), '2027-05-11');
  assert.equal(days.get('2027-05-15'), 'harden_off.sheltered');
  assert.equal(days.get('2027-05-16'), 'harden_off.check_in');
});

await test('a day the forecast left out between two rows is not counted as missed', () => {
  const rows = coldDaysOn(['2027-05-09', '2027-05-11']).filter((day) => day.date !== '2027-05-10');
  const cards = released(
    [
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', {
        ...LAST_STEP,
        last_hardened_off_on: '2027-05-04',
      }),
    ],
    rows,
    calendarDay('2027-05-12'),
  ).filter((card) => card.family === 'harden_off' && card.on === '2027-05-12');
  const [checkIn] = cards;
  assert.ok(checkIn);
  assert.match(checkIn.template_id, /^harden_off\.check_in/);
  assert.equal(checkIn.slot_values['missed_days'], 4);
});

await test('a gardener away past the stored forecast is still asked, and asked again the next day', () => {
  const rows = warmNights.filter((day) => day.date <= '2027-05-07' || day.date >= '2027-05-17');
  const cards = released(
    [
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', {
        ...LAST_STEP,
        last_hardened_off_on: '2027-05-07',
      }),
    ],
    rows,
    calendarDay('2027-05-17'),
  ).filter((card) => card.family === 'harden_off');
  const back = cards.find((card) => card.on === '2027-05-17');
  assert.match(back?.template_id ?? '', /^harden_off\.check_in/);
  const nextDay = cards.filter((one) => one.on === '2027-05-18');
  assert.ok(nextDay.length > 0);
  for (const card of nextDay) assert.match(card.template_id, /^harden_off\.check_in/);
});

await test("yesterday's day left out of the forecast is not counted as missed today", () => {
  const rows = coldDaysOn(['2027-05-09', '2027-05-10']).filter((day) => day.date !== '2027-05-11');
  const cards = released(
    [
      plantingIn('tomato', 'grow-bags', 'cherry-tomato', {
        ...LAST_STEP,
        last_hardened_off_on: '2027-05-03',
      }),
    ],
    rows,
    calendarDay('2027-05-12'),
  ).filter((card) => card.family === 'harden_off' && card.on === '2027-05-12');
  const [checkIn] = cards;
  assert.ok(checkIn);
  assert.match(checkIn.template_id, /^harden_off\.check_in/);
  assert.equal(checkIn.slot_values['missed_days'], 5);
});

const FROST_UNKNOWN_NIGHTS = ['2027-05-11', '2027-05-12', '2027-05-13', '2027-05-14'];

const frostUnknown = warmNights.map((day) =>
  FROST_UNKNOWN_NIGHTS.includes(day.date)
    ? forecastDaySchema.parse({
        ...day,
        frost_probability: null,
        frost_band: null,
        frost_member_count: 0,
      })
    : day,
);

const AT_THE_NIGHTS_OUT = { hardening_off_days_done: 12, last_hardened_off_on: '2027-05-10' };

await test('a night out held because the forecast said nothing of frost is not counted as missed', () => {
  const cards = released(
    [plantingIn('tomato', 'grow-bags', 'cherry-tomato', AT_THE_NIGHTS_OUT)],
    frostUnknown,
    calendarDay('2027-05-11'),
  ).filter((card) => card.family === 'harden_off');
  const days = new Map(cards.map((card) => [card.on, card.template_id]));
  assert.equal(days.get('2027-05-15'), 'harden_off.overnight');
});

await test('a night out held because the forecast said nothing of frost says why on the day', () => {
  const space: GardenSpace = {
    ...garden,
    plantings: [plantingIn('tomato', 'grow-bags', 'cherry-tomato', AT_THE_NIGHTS_OUT)],
  };
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast({ ...recording, days: [...frostUnknown] }),
    from: calendarDay('2027-05-11'),
  });
  const day = season.days.find((one) => one.date === '2027-05-12');
  assert.ok(day);
  assert.ok(
    day.held.some(
      (note) =>
        note.planting_id === 'tomato' &&
        note.reason.kind === 'hardening_waits_for_weather' &&
        note.reason.cause === 'frost_unknown',
    ),
  );
});

function hardeningCardOn15May(rows: WeatherBefore['rows']): string | undefined {
  const pastMild = warmNights
    .filter((day) => day.date >= '2027-05-11' && day.date <= '2027-05-14')
    .map((day) => forecastDaySchema.parse({ ...day, temperature_max_c: 9 }));
  const reading = readForecast({ ...recording, days: [...warmNights] });
  const today = calendarDay('2027-05-15');
  const outcome = runDay({
    at: new Date('2027-05-15T12:00:00Z'),
    today,
    units: defaultUnitPreferences(garden.location.country),
    space: {
      ...garden,
      plantings: [plantingIn('tomato', 'grow-bags', 'cherry-tomato', LAST_STEP)],
    },
    crops,
    climate,
    forecast: {
      ...reading,
      days: reading.days.narrowedTo(
        today,
        calendarDay(`2027-05-${String(14 + FORECAST_HORIZON_DAYS)}`),
      ),
    },
    forecastReach: 'reaches_today',
    weatherBefore: { days: forecastDays(pastMild), rows },
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.released.find((card) => card.family === 'harden_off')?.template_id;
}

await test('on the server, a measured day just above the cold-day line is not counted as missed', () => {
  assert.match(hardeningCardOn15May('as_measured') ?? '', /^harden_off\.sheltered/);
});

await test('on the phone, the same day as issued still counts as missed', () => {
  assert.equal(hardeningCardOn15May('as_issued'), 'harden_off.check_in');
});
