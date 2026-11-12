import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CalendarDay } from './brands.js';
import { SENSOR_DAY_COVERAGE_FLOOR } from './constants.js';
import {
  bestSensorRainDays,
  readForecast,
  recentRainAsOf,
  withSensorDays,
} from './forecast-reading.js';
import type { Forecast } from './weather.js';

const day = (date: string): CalendarDay => date as CalendarDay;

const GRID_RAIN_MM = 12;
const GAUGE_RAIN_MM = 0;

function forecastWithGridRain(): Forecast {
  return {
    cell_key: 'cell',
    latitude: 0,
    longitude: 0,
    timezone: 'UTC',
    issued_at: '2026-06-10T00:00:00Z',
    provenance: 'test',
    days: [],
    recent_rain: [
      { date: day('2026-06-08'), precipitation_mm: GRID_RAIN_MM },
      { date: day('2026-06-09'), precipitation_mm: GRID_RAIN_MM },
    ],
  };
}

function rainOn(forecast: ReturnType<typeof readForecast>, date: string): number | undefined {
  return recentRainAsOf(forecast, day('2026-06-10')).find((row) => row.date === date)
    ?.precipitation_mm;
}

void test('a whole sensor day replaces the grid value for its date', () => {
  const overlaid = withSensorDays(readForecast(forecastWithGridRain()), [
    { date: day('2026-06-08'), precipitation_mm: GAUGE_RAIN_MM, coverage: 1 },
  ]);
  assert.equal(rainOn(overlaid, '2026-06-08'), GAUGE_RAIN_MM);
  assert.equal(rainOn(overlaid, '2026-06-09'), GRID_RAIN_MM);
});

void test('a partial sensor day leaves the grid value', () => {
  const overlaid = withSensorDays(readForecast(forecastWithGridRain()), [
    {
      date: day('2026-06-08'),
      precipitation_mm: GAUGE_RAIN_MM,
      coverage: SENSOR_DAY_COVERAGE_FLOOR - 0.01,
    },
  ]);
  assert.equal(rainOn(overlaid, '2026-06-08'), GRID_RAIN_MM);
});

void test('a sensor day for a date the grid left out is added', () => {
  const forecast = forecastWithGridRain();
  forecast.recent_rain = [];
  const overlaid = withSensorDays(readForecast(forecast), [
    { date: day('2026-06-09'), precipitation_mm: 4, coverage: 1 },
  ]);
  assert.equal(rainOn(overlaid, '2026-06-09'), 4);
});

void test('the forecast it was given is not changed', () => {
  const reading = readForecast(forecastWithGridRain());
  withSensorDays(reading, [{ date: day('2026-06-08'), precipitation_mm: 1, coverage: 1 }]);
  assert.equal(rainOn(reading, '2026-06-08'), GRID_RAIN_MM);
});

void test('two whole gauges on one day give the larger reading in either order', () => {
  const light = { date: day('2026-06-08'), precipitation_mm: 3, coverage: 1 };
  const heavy = { date: day('2026-06-08'), precipitation_mm: 9, coverage: 1 };
  assert.deepEqual(bestSensorRainDays([light, heavy]), [heavy]);
  assert.deepEqual(bestSensorRainDays([heavy, light]), [heavy]);
});
