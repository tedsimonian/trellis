import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type CalendarDay } from '@trellis/domain';
import { TOO_LATE_TEMPLATE_ID } from '@trellis/task-engine';

import { SEEDED_SEASON } from '../generated/seeded-season';
import { seasonFromWire, type Season } from '../model/season';
import { WHEN_LATE } from './copy';
import { seasonSheet, type SeasonSheetRow } from './sheet';

const TODAY = calendarDay('2026-08-18');
const LATER = calendarDay('2026-09-03');
const AT = new Date(`${TODAY}T12:00:00Z`);
const OBSERVATION_TEMPLATE = 'observe.confirm.harvest';

function sheetRows(season: Season): readonly SeasonSheetRow[] {
  return seasonSheet({
    season,
    date: TODAY,
    at: AT,
    units: { length: 'metric', temperature: 'celsius' },
    log: [],
  }).groups.flatMap((group) => group.rows);
}

function withTooLateOn(day: CalendarDay): Season {
  const season = seasonFromWire(SEEDED_SEASON);
  const source = season.days.find((item) => item.date === day)?.released[0];
  assert.ok(source);
  const notice = { ...source, id: `too-late:${day}`, template_id: TOO_LATE_TEMPLATE_ID };
  return {
    ...season,
    days: season.days.map((item) =>
      item.date === day ? { ...item, released: [...item.released, notice] } : item,
    ),
  };
}

function tooLateRows(season: Season): readonly SeasonSheetRow[] {
  return sheetRows(season).filter((row) => row.task.template_id === TOO_LATE_TEMPLATE_ID);
}

void test('a too-late notice projected onto a future day is left off the sheet', () => {
  assert.equal(tooLateRows(withTooLateOn(LATER)).length, 0);
});

void test('a too-late notice released today stays on the sheet', () => {
  assert.equal(tooLateRows(withTooLateOn(TODAY)).length, 1);
});

void test('an observation that has not opened is dated by its start', () => {
  const rows = sheetRows(seasonFromWire(SEEDED_SEASON)).filter(
    (row) => row.task.template_id === OBSERVATION_TEMPLATE && row.task.window_start > AT,
  );
  assert.ok(rows.length > 0);
  for (const row of rows) {
    assert.match(row.when, /^From /);
  }
});

void test('an observation that has opened is dated today', () => {
  const rows = sheetRows(seasonFromWire(SEEDED_SEASON)).filter(
    (row) =>
      row.task.template_id === OBSERVATION_TEMPLATE &&
      row.task.window_start <= AT &&
      row.task.window_end > AT,
  );
  assert.ok(rows.length > 0);
  for (const row of rows) {
    assert.equal(row.today, true);
  }
});

const OPENED = new Date(`${calendarDay('2026-08-01')}T00:00:00Z`);
const CLOSED = new Date(`${calendarDay('2026-08-10')}T00:00:00Z`);

function withClosedObservationOn(day: CalendarDay): Season {
  const season = seasonFromWire(SEEDED_SEASON);
  const source = season.days
    .flatMap((item) => item.released)
    .find((candidate) => candidate.template_id === OBSERVATION_TEMPLATE);
  assert.ok(source);
  const closed = {
    ...source,
    id: `closed:${day}`,
    planting_id: `closed:${day}`,
    window_start: OPENED,
    window_end: CLOSED,
  };
  return {
    ...season,
    days: season.days.map((item) =>
      item.date === day ? { ...item, released: [...item.released, closed] } : item,
    ),
  };
}

void test('an observation whose window has closed reads late', () => {
  const row = sheetRows(withClosedObservationOn(TODAY)).find(
    (item) => item.task.id === `closed:${TODAY}`,
  );
  assert.ok(row);
  assert.equal(row.when, WHEN_LATE);
  assert.equal(row.today, false);
});
