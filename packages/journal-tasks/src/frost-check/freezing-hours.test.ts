import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { climateCellKey } from '@trellis/climate';
import { DATA_DIR } from '@trellis/config';
import { type CalendarDay, calendarDay, lastUsableDate, readForecast } from '@trellis/domain';
import { fetchForecast, multiModelProvider } from '@trellis/weather/pure';
import { z } from 'zod';

import { gardenAfterPage, MINNEAPOLIS, SAMPLE_GARDEN } from '../sample-journal.js';
import type { StoredGarden } from '../stored-garden.js';
import { rowsOnThePage } from './covers.js';
import { type HourlyTruth, withWeatherService } from './weather-service.js';

const MILLISECONDS_PER_HOUR = 3_600_000;
const REQUEST_TIMEOUT_MS = 5000;
const MILD_C = 9;
const FROST_C = -2;

const recorded = z
  .object({ first_hour: z.coerce.date(), celsius_by_utc_day: z.array(z.array(z.number())) })
  .parse(
    JSON.parse(
      readFileSync(path.join(DATA_DIR, 'fixtures/frost-nights/minneapolis-2025-10.json'), 'utf8'),
    ),
  );

const recordedHours = recorded.celsius_by_utc_day.flat();

const october2025: HourlyTruth = (hour) =>
  recordedHours[(hour.getTime() - recorded.first_hour.getTime()) / MILLISECONDS_PER_HOUR] ?? MILD_C;

/** Gives mild hours everywhere but from `from` up to `to`, where every hour reads `celsius`. */
function mildBut(celsius: number | null, from: string, to: string): HourlyTruth {
  return (hour) => (hour >= new Date(from) && hour < new Date(to) ? celsius : MILD_C);
}

function youngSweetcornAddedOn(added: string): StoredGarden {
  const [planting] = SAMPLE_GARDEN.plantings;
  assert.ok(planting);
  const corn = { ...planting, started_as: 'young_plant', added_on: calendarDay(added) } as const;
  return { ...SAMPLE_GARDEN, plantings: [corn], tasks: [] };
}

interface PageAt {
  readonly at: string;
  readonly today: string;
  readonly truth: HourlyTruth;
}

/** Reads the forecast through the real request, plans the page and stores it. */
async function afterPageAt(garden: StoredGarden, page: PageAt): Promise<StoredGarden> {
  const now = new Date(page.at);
  const forecast = await withWeatherService({ now, truth: page.truth }, async (host) =>
    fetchForecast(
      {
        host,
        ...MINNEAPOLIS,
        timezone: 'America/Chicago',
        cellKey: climateCellKey(MINNEAPOLIS.latitude, MINNEAPOLIS.longitude),
        timeoutMs: REQUEST_TIMEOUT_MS,
        provider: multiModelProvider,
      },
      now,
    ),
  );
  return gardenAfterPage(garden, { today: page.today, forecast: readForecast(forecast) });
}

function nightsNamedOn(garden: StoredGarden, today: string): readonly CalendarDay[] {
  const nights = rowsOnThePage(garden, calendarDay(today)).map((row) =>
    lastUsableDate(row.candidate),
  );
  return [...new Set(nights)].sort();
}

async function nightsAskedAbout(garden: StoredGarden, page: PageAt): Promise<readonly string[]> {
  return nightsNamedOn(await afterPageAt(garden, page), page.today);
}

const OCTOBER_CORN = youngSweetcornAddedOn('2025-08-10');

void test('the frost of 24 October 2025 is covered on the evening of the 23rd', async () => {
  for (const [at, today] of [
    ['2025-10-22T20:00:00Z', '2025-10-22'],
    ['2025-10-23T20:00:00Z', '2025-10-23'],
  ] as const) {
    const nights = await nightsAskedAbout(OCTOBER_CORN, { at, today, truth: october2025 });
    assert.deepEqual(nights, ['2025-10-23'], `the page of ${today}`);
  }
});

void test('no cover is asked for the mild night after the frost has gone', async () => {
  const page = { at: '2025-10-24T20:00:00Z', today: '2025-10-24', truth: october2025 };
  assert.deepEqual(await nightsAskedAbout(OCTOBER_CORN, page), []);
});

void test('a frost late in the evening is covered that same evening', async () => {
  const truth = mildBut(FROST_C, '2025-10-24T03:00:00Z', '2025-10-24T05:00:00Z');
  const page = { at: '2025-10-23T20:00:00Z', today: '2025-10-23', truth };
  assert.deepEqual(await nightsAskedAbout(OCTOBER_CORN, page), ['2025-10-23']);
});

void test('a shown cover stays when the hours of its night have no reading', async () => {
  const shown = await afterPageAt(OCTOBER_CORN, {
    at: '2025-10-22T13:00:00Z',
    today: '2025-10-22',
    truth: october2025,
  });
  const before = nightsNamedOn(shown, '2025-10-22');
  assert.equal(before.length, 1);
  for (const [from, to] of [
    ['2025-10-23T00:00:00Z', '2025-10-24T17:00:00Z'],
    ['2025-10-24T08:00:00Z', '2025-10-24T14:00:00Z'],
  ] as const) {
    const truth = mildBut(null, from, to);
    const page = { at: '2025-10-22T20:00:00Z', today: '2025-10-22', truth };
    assert.deepEqual(await nightsAskedAbout(shown, page), before, `no reading from ${from}`);
  }
});

void test('tonight with no reading does not hide the frost of tomorrow night', async () => {
  const frost = mildBut(FROST_C, '2025-10-25T08:00:00Z', '2025-10-25T13:00:00Z');
  const unread = mildBut(null, '2025-10-23T22:00:00Z', '2025-10-24T17:00:00Z');
  const truth: HourlyTruth = (hour) => (unread(hour) === null ? null : frost(hour));
  const page = { at: '2025-10-23T20:00:00Z', today: '2025-10-23', truth };
  assert.deepEqual(await nightsAskedAbout(OCTOBER_CORN, page), ['2025-10-24']);
});

void test('a frost in the hour a clock change moves is covered the evening before', async () => {
  const autumn = mildBut(FROST_C, '2025-11-02T14:00:00Z', '2025-11-02T15:00:00Z');
  const page = { at: '2025-10-31T20:00:00Z', today: '2025-10-31', truth: autumn };
  assert.deepEqual(await nightsAskedAbout(OCTOBER_CORN, page), ['2025-11-01']);
});
