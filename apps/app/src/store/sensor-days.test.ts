import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import {
  NO_STORED_SENSOR_DAYS,
  rainDaysFrom,
  sensorDaysAfterMove,
  sensorDaysFrom,
  sensorDaysMovedOn,
  sensorDaysMovePlan,
  sensorDaysSince,
} from './sensor-days';

void test('two sensors on one day leave the day the fuller one read', () => {
  const days = rainDaysFrom(
    [
      { local_date: '2026-08-17', value: 3, coverage: 0.5 },
      { local_date: '2026-08-17', value: 9, coverage: 1 },
      { local_date: '2026-08-16', value: 0, coverage: 1 },
    ],
    null,
  );
  assert.deepEqual(days, [
    { date: calendarDay('2026-08-16'), precipitation_mm: 0, coverage: 1 },
    { date: calendarDay('2026-08-17'), precipitation_mm: 9, coverage: 1 },
  ]);
});

void test('a row the phone cannot read is no answer at all', () => {
  assert.equal(rainDaysFrom([{ local_date: '2026-08-17', value: -1, coverage: 1 }], null), null);
  assert.equal(rainDaysFrom(null, null), null);
});

void test('stored days that cannot be read leave the phone with none', () => {
  assert.deepEqual(sensorDaysFrom('{'), NO_STORED_SENSOR_DAYS);
  assert.deepEqual(sensorDaysFrom(null), NO_STORED_SENSOR_DAYS);
});

void test('the read reaches back two weeks from today', () => {
  assert.equal(sensorDaysSince(calendarDay('2026-08-18')), '2026-08-04');
});

void test('only a whole gauge day, stored or read, moves the plan', () => {
  const partial = { date: calendarDay('2026-08-17'), precipitation_mm: 9, coverage: 0.5 };
  const whole = { date: calendarDay('2026-08-17'), precipitation_mm: 9, coverage: 1 };
  assert.equal(sensorDaysMovePlan([], []), false);
  assert.equal(sensorDaysMovePlan([partial], [partial]), false);
  assert.equal(sensorDaysMovePlan([], [whole]), true);
  assert.equal(sensorDaysMovePlan([whole], []), true);
  assert.equal(sensorDaysMovePlan([whole], [whole]), true);
});

void test('a gauge that came along gives none of the old place rain to the next read', () => {
  const read = [
    { date: calendarDay('2026-08-14'), precipitation_mm: 30, coverage: 1 },
    { date: calendarDay('2026-08-15'), precipitation_mm: 12, coverage: 1 },
    { date: calendarDay('2026-08-16'), precipitation_mm: 0, coverage: 1 },
  ];
  const moved = sensorDaysFrom(JSON.stringify(sensorDaysMovedOn(calendarDay('2026-08-15'))));
  assert.deepEqual(sensorDaysAfterMove(moved, read), [
    { date: calendarDay('2026-08-16'), precipitation_mm: 0, coverage: 1 },
  ]);
  assert.deepEqual(sensorDaysAfterMove(NO_STORED_SENSOR_DAYS, read), read);
});

void test('a phone with no move of its own still drops the rain from before the stamped move', () => {
  const rows = [
    { local_date: '2026-08-14', value: 30, coverage: 1 },
    { local_date: '2026-08-15', value: 12, coverage: 1 },
    { local_date: '2026-08-16', value: 0, coverage: 1 },
  ];
  assert.deepEqual(rainDaysFrom(rows, calendarDay('2026-08-15')), [
    { date: calendarDay('2026-08-16'), precipitation_mm: 0, coverage: 1 },
  ]);
});
