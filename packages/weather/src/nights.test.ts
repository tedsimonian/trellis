import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { DATA_DIR } from '@trellis/config';
import { calendarDay, MILLISECONDS_PER_HOUR } from '@trellis/domain';

import { MULTI_MODEL_MEMBERS, multiModelProvider } from './frost.js';
import { type HourlyBlock, nightsByEvening } from './nights.js';
import { median, toForecastDays } from './open-meteo.js';

const MINNEAPOLIS = 'America/Chicago';

const MINNEAPOLIS_FROST_HOURS = path.join(
  DATA_DIR,
  'fixtures/weather/hourly/44.98_-93.26_2025-10-23.json',
);

interface RecordedHours {
  readonly timezone: string;
  readonly hourly: Record<string, number[]>;
  readonly daily: Record<string, number[]>;
}

const recorded = JSON.parse(await readFile(MINNEAPOLIS_FROST_HOURS, 'utf8')) as RecordedHours;

function nightsFrom(
  hourly: HourlyBlock,
  { timezone, models }: { timezone: string; models: readonly string[] } = {
    timezone: MINNEAPOLIS,
    models: MULTI_MODEL_MEMBERS,
  },
) {
  return nightsByEvening({ hourly, timezone, models, toLow: median, provider: multiModelProvider });
}

type LowAt = (at: string) => number | null;

/** Builds hours for every model from one UTC instant to another, both included. */
function hoursBetween(from: string, to: string, lowAt: LowAt): Record<string, (number | null)[]> {
  const time: number[] = [];
  for (let at = Date.parse(from); at <= Date.parse(to); at += MILLISECONDS_PER_HOUR) {
    time.push(at / 1000);
  }
  const series = time.map((seconds) => lowAt(new Date(seconds * 1000).toISOString()));
  const byModel = MULTI_MODEL_MEMBERS.map((model) => [`temperature_2m_${model}`, series] as const);
  return { time, ...Object.fromEntries(byModel) };
}

const MILD_C = 8;

void test('the Minneapolis frost of 24 October 2025 belongs to the night that began on the 23rd', () => {
  const nights = nightsFrom(recorded.hourly);
  const before = nights.get(calendarDay('2025-10-23'));
  const after = nights.get(calendarDay('2025-10-24'));
  assert.ok(before);
  assert.ok(after);
  assert.equal(before.frost_band, 'high');
  assert.ok(before.temperature_min_c < 0);
  assert.equal(after.frost_band, 'none');
  assert.ok(after.temperature_min_c > 5);
});

void test('the forecast keeps the low of the day apart from the low of the night ahead', () => {
  const time = ['2025-10-23', '2025-10-24'].map((date) => calendarDay(date));
  const days = toForecastDays(
    {
      latitude: 44.98,
      longitude: -93.26,
      timezone: recorded.timezone,
      daily: {
        time,
        temperature_2m_min: [0.1, -1.3],
        temperature_2m_max: [10, 13],
        precipitation_sum: [0, 0],
      },
    },
    recorded,
    multiModelProvider,
  );
  const [thursday, friday] = days;
  assert.equal(thursday?.night_ahead?.frost_band, 'high');
  assert.equal(friday?.frost_band, 'high');
  assert.equal(friday.night_ahead?.frost_band, 'none');
});

void test('a frost late in the evening belongs to the evening it comes on', () => {
  const nights = nightsFrom(
    hoursBetween('2025-10-10T18:00:00Z', '2025-10-12T18:00:00Z', (at) =>
      at.startsWith('2025-10-11T04') ? -1 : MILD_C,
    ),
  );
  assert.equal(nights.get(calendarDay('2025-10-10'))?.frost_band, 'high');
  assert.equal(nights.get(calendarDay('2025-10-11'))?.frost_band, 'none');
});

void test('a night with an hour missing is unanswered, never clear', () => {
  const nights = nightsFrom(
    hoursBetween('2025-10-10T18:00:00Z', '2025-10-12T18:00:00Z', (at) =>
      at.startsWith('2025-10-11T09') ? null : MILD_C,
    ),
  );
  assert.equal(nights.has(calendarDay('2025-10-10')), false);
  assert.equal(nights.get(calendarDay('2025-10-11'))?.frost_band, 'none');
});

void test('a night with an hour missing still counts the freezing hours it holds', () => {
  const nights = nightsFrom(
    hoursBetween('2025-10-10T18:00:00Z', '2025-10-11T18:00:00Z', (at) => {
      if (at.startsWith('2025-10-11T09')) return null;
      return at.startsWith('2025-10-11T11') ? -2 : MILD_C;
    }),
  );
  assert.equal(nights.get(calendarDay('2025-10-10'))?.temperature_min_c, -2);
});

void test('hours that stop before morning leave the night unanswered', () => {
  const nights = nightsFrom(
    hoursBetween('2025-10-10T18:00:00Z', '2025-10-11T06:00:00Z', () => MILD_C),
  );
  assert.equal(nights.size, 0);
});

void test('one model alone may warn of a frost but may not call a night clear', () => {
  const lowForTheFirstModel = (low: number): HourlyBlock => {
    const hours = hoursBetween('2025-10-10T18:00:00Z', '2025-10-11T18:00:00Z', () => low);
    const [first] = MULTI_MODEL_MEMBERS;
    return Object.fromEntries(
      Object.entries(hours).filter(([key]) => key === 'time' || key.endsWith(String(first))),
    );
  };
  assert.equal(nightsFrom(lowForTheFirstModel(MILD_C)).size, 0);
  assert.equal(
    nightsFrom(lowForTheFirstModel(-2)).get(calendarDay('2025-10-10'))?.frost_band,
    'high',
  );
});

void test('a frost at the edge of a night stays in that night on each side of a clock change', () => {
  const eveningsWithAFrostAt = (instant: string): readonly string[] => {
    const at = Date.parse(instant);
    const day = 24 * MILLISECONDS_PER_HOUR;
    const nights = nightsFrom(
      hoursBetween(
        new Date(at - 3 * day).toISOString(),
        new Date(at + 3 * day).toISOString(),
        (hour) => (Date.parse(hour) === at ? -1 : MILD_C),
      ),
    );
    return [...nights].filter(([, night]) => night.frost_band === 'high').map(([on]) => on);
  };
  assert.deepEqual(eveningsWithAFrostAt('2025-10-31T23:00:00Z'), ['2025-10-31']);
  assert.deepEqual(eveningsWithAFrostAt('2025-11-01T14:00:00Z'), ['2025-10-31']);
  assert.deepEqual(eveningsWithAFrostAt('2025-11-03T00:00:00Z'), ['2025-11-02']);
  assert.deepEqual(eveningsWithAFrostAt('2025-11-03T15:00:00Z'), ['2025-11-02']);
  assert.deepEqual(eveningsWithAFrostAt('2026-03-07T00:00:00Z'), ['2026-03-06']);
  assert.deepEqual(eveningsWithAFrostAt('2026-03-07T15:00:00Z'), ['2026-03-06']);
  assert.deepEqual(eveningsWithAFrostAt('2026-03-08T23:00:00Z'), ['2026-03-08']);
  assert.deepEqual(eveningsWithAFrostAt('2026-03-09T14:00:00Z'), ['2026-03-08']);
});

void test('the clocks going back or forward leaves no night short and moves no frost', () => {
  const back = nightsFrom(
    hoursBetween('2025-11-01T12:00:00Z', '2025-11-03T18:00:00Z', (at) =>
      at.startsWith('2025-11-02T15') ? -1 : MILD_C,
    ),
  );
  assert.equal(back.get(calendarDay('2025-11-01'))?.frost_band, 'high');
  assert.equal(back.get(calendarDay('2025-11-02'))?.frost_band, 'none');

  const forward = nightsFrom(
    hoursBetween('2026-03-07T12:00:00Z', '2026-03-09T18:00:00Z', (at) =>
      at.startsWith('2026-03-08T14') ? -1 : MILD_C,
    ),
  );
  assert.equal(forward.get(calendarDay('2026-03-07'))?.frost_band, 'high');
  assert.equal(forward.get(calendarDay('2026-03-08'))?.frost_band, 'none');
});
