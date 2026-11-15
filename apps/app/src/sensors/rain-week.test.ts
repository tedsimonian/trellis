import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type SensorRainDay } from '@trellis/domain';

import { NOT_A_FULL_DAY } from './copy';
import { rainWeek } from './sensor';

const TODAY = calendarDay('2027-06-10');
const METRIC = { length: 'metric', temperature: 'celsius' } as const;
const IMPERIAL = { length: 'imperial', temperature: 'fahrenheit' } as const;

function day(date: string, precipitation_mm: number, coverage: number): SensorRainDay {
  return { date: calendarDay(date), precipitation_mm, coverage };
}

const DAYS = [day('2027-06-09', 12.7, 1), day('2027-06-08', 30, 0.2)];

void test('a whole day shows its amount and a partial or missing day says the forecast was used', () => {
  const week = rainWeek(DAYS, TODAY, METRIC);
  assert.deepEqual(
    week.lines.map((line) => [line.day, line.amount]),
    [
      ['2027-06-09', '13 mm'],
      ['2027-06-08', NOT_A_FULL_DAY],
      ['2027-06-07', NOT_A_FULL_DAY],
      ['2027-06-06', NOT_A_FULL_DAY],
      ['2027-06-05', NOT_A_FULL_DAY],
      ['2027-06-04', NOT_A_FULL_DAY],
      ['2027-06-03', NOT_A_FULL_DAY],
    ],
  );
  assert.deepEqual(
    week.lines.slice(0, 2).map((line) => line.name),
    ['Yesterday', 'Tuesday'],
  );
  assert.equal(week.total, '13 mm');
  assert.equal(week.forecastDays, 6);
});

void test('imperial shows inches', () => {
  assert.equal(rainWeek(DAYS, TODAY, IMPERIAL).total, '1/2 in');
});

void test('no whole day gives no total rather than zero', () => {
  assert.equal(rainWeek([], TODAY, METRIC).total, null);
  assert.equal(rainWeek([], TODAY, METRIC).forecastDays, 7);
  assert.equal(rainWeek([day('2027-06-09', 5, 0.1)], TODAY, METRIC).total, null);
});
