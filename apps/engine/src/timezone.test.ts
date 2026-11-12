import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MILLISECONDS_PER_HOUR } from '@trellis/domain';

import { calendarDayIn, localHourIn, localTimestampIn, zonedDayBounds } from './timezone.js';

function hoursInDay(timeZone: string, at: string): number {
  const { start, end } = zonedDayBounds(timeZone, new Date(at));
  return (end.getTime() - start.getTime()) / MILLISECONDS_PER_HOUR;
}

await test('the local day can differ from the UTC day', () => {
  assert.equal(calendarDayIn('Pacific/Auckland', new Date('2027-04-01T12:00:00Z')), '2027-04-02');
});

await test('the local hour in a half-hour zone', () => {
  assert.equal(localHourIn('Asia/Kolkata', new Date('2026-06-01T00:00:00Z')), 5);
});

await test('a day is 25 hours when the clocks go back', () => {
  assert.equal(hoursInDay('America/New_York', '2026-11-01T12:00:00Z'), 25);
});

await test('a day is 23 hours when the clocks go forward', () => {
  assert.equal(hoursInDay('America/New_York', '2026-03-08T12:00:00Z'), 23);
});

await test('a day is 24.5 hours at a half-hour clock change', () => {
  assert.equal(hoursInDay('Australia/Lord_Howe', '2026-04-05T00:00:00Z'), 24.5);
});

await test('the day before a skipped midnight is 24 hours', () => {
  assert.equal(hoursInDay('America/Havana', '2026-03-07T12:00:00Z'), 24);
  assert.equal(hoursInDay('America/Santiago', '2026-09-05T12:00:00Z'), 24);
});

await test('a day with a skipped midnight starts at the jump', () => {
  const { start, end } = zonedDayBounds('America/Havana', new Date('2026-03-08T12:00:00Z'));
  assert.equal(start.toISOString(), '2026-03-08T05:00:00.000Z');
  assert.equal(end.toISOString(), '2026-03-09T04:00:00.000Z');
});

await test('a local timestamp reads in the zone and in 24 hours', () => {
  assert.equal(
    localTimestampIn('America/Denver', new Date('2026-11-11T07:05:09Z')),
    '2026-11-11 00:05:09',
  );
});
