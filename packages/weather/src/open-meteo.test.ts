import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDaySchema } from '@trellis/domain';
import {
  PRECIPITATION_PROBABILITY_VARIABLE,
  PRECIPITATION_VARIABLE,
  TEMPERATURE_MAX_VARIABLE,
  TEMPERATURE_MIN_VARIABLE,
} from '@trellis/open-meteo';

import { multiModelProvider } from './frost.js';
import { median, toForecastDays } from './open-meteo.js';

const FIRST_DAY = calendarDaySchema.parse('2026-03-01');
const SECOND_DAY = calendarDaySchema.parse('2026-03-02');

const MINIMUM_MEMBERS = [
  `${TEMPERATURE_MIN_VARIABLE}_gfs_seamless`,
  `${TEMPERATURE_MIN_VARIABLE}_ecmwf_ifs025`,
  `${TEMPERATURE_MIN_VARIABLE}_icon_seamless`,
  `${TEMPERATURE_MIN_VARIABLE}_gem_seamless`,
];

const MAXIMUM_MEMBERS = [
  `${TEMPERATURE_MAX_VARIABLE}_gfs_seamless`,
  `${TEMPERATURE_MAX_VARIABLE}_ecmwf_ifs025`,
  `${TEMPERATURE_MAX_VARIABLE}_icon_seamless`,
  `${TEMPERATURE_MAX_VARIABLE}_gem_seamless`,
];

const NO_MEMBERS = { daily: {} };

interface DailyColumns {
  time: (typeof FIRST_DAY)[];
  minimum: (number | null)[];
  maximum: (number | null)[];
  precipitation: (number | null)[];
  probability: (number | null)[];
}

const ONE_DAY: DailyColumns = {
  time: [FIRST_DAY],
  minimum: [1],
  maximum: [11],
  precipitation: [2],
  probability: [],
};

function aggregateOf(overrides: Partial<DailyColumns> = {}) {
  const columns = { ...ONE_DAY, ...overrides };
  return {
    latitude: 0,
    longitude: 0,
    timezone: 'UTC',
    daily: {
      time: columns.time,
      [TEMPERATURE_MIN_VARIABLE]: columns.minimum,
      [TEMPERATURE_MAX_VARIABLE]: columns.maximum,
      [PRECIPITATION_VARIABLE]: columns.precipitation,
      [PRECIPITATION_PROBABILITY_VARIABLE]: columns.probability,
    },
  };
}

function membersOf(names: readonly string[], readings: readonly number[]) {
  return {
    daily: Object.fromEntries(names.map((name, index) => [name, [readings[index] ?? null]])),
  };
}

void test('the median of an odd count is the middle value', () => {
  assert.equal(median([9, 1, 5]), 5);
});

void test('the median of an even count is the mean of the middle two', () => {
  assert.equal(median([4, 1, 3, 2]), 2.5);
});

void test('the median of nothing is null rather than zero', () => {
  assert.equal(median([]), null);
});

void test('member readings give the median and name the multi-model source', () => {
  const [day] = toForecastDays(
    aggregateOf(),
    {
      daily: {
        ...membersOf(MINIMUM_MEMBERS, [-4, 0, 2, 6]).daily,
        ...membersOf(MAXIMUM_MEMBERS, [10, 12, 14, 20]).daily,
      },
    },
    multiModelProvider,
  );
  assert.ok(day);
  assert.equal(day.temperature_min_c, 1);
  assert.equal(day.temperature_max_c, 13);
  assert.equal(day.temperature_min_source, 'multi_model_median');
  assert.equal(day.temperature_max_source, 'multi_model_median');
});

void test('with no member reading the aggregate is stated and named as the source', () => {
  const [day] = toForecastDays(aggregateOf(), NO_MEMBERS, multiModelProvider);
  assert.ok(day);
  assert.equal(day.temperature_min_c, 1);
  assert.equal(day.temperature_max_c, 11);
  assert.equal(day.temperature_min_source, 'aggregate');
  assert.equal(day.temperature_max_source, 'aggregate');
  assert.equal(day.frost_probability, null);
  assert.equal(day.frost_member_count, 0);
});

void test('rain probability arrives as a percentage and leaves as a fraction', () => {
  const [day] = toForecastDays(aggregateOf({ probability: [35] }), NO_MEMBERS, multiModelProvider);
  assert.ok(day);
  assert.equal(day.precipitation_probability, 0.35);
});

void test('an absent rain probability stays null rather than becoming zero', () => {
  const [day] = toForecastDays(aggregateOf(), NO_MEMBERS, multiModelProvider);
  assert.ok(day);
  assert.equal(day.precipitation_probability, null);
});

void test('a day missing any of minimum, maximum or precipitation is dropped', () => {
  const days = toForecastDays(
    aggregateOf({
      time: [FIRST_DAY, SECOND_DAY],
      minimum: [null, 1],
      maximum: [11, 11],
      precipitation: [2, 2],
    }),
    NO_MEMBERS,
    multiModelProvider,
  );
  assert.deepEqual(
    days.map((day) => day.date),
    [SECOND_DAY],
  );
});
