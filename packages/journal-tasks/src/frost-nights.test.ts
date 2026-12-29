import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  type CalendarDay,
  calendarDay,
  formatIsoDate,
  parseIsoDate,
} from '@trellis/domain';
import type { RecordedNight } from '@trellis/task-engine';

import { coldNightsOver } from './cold-nights.js';
import { isFrostJob } from './job-history.js';
import {
  forecastFrom,
  gardenAfterAnswer,
  gardenAfterPage,
  type Nights,
  openRows,
  pageFor,
  SAMPLE_GARDEN,
} from './sample-journal.js';
import type { StoredGarden, StoredTask } from './stored-garden.js';

const PLANTED = calendarDay('2027-06-10');

const IN_SPRING = '2027-06-20';

const IN_AUTUMN = '2027-10-20';

const TOMATO = 'tomato';

const LOW_A_COVER_HOLDS_OFF_C = -3;

const LOW_NO_COVER_HOLDS_OFF_C = -5;

const TOMATO_GARDEN: StoredGarden = {
  ...SAMPLE_GARDEN,
  plantings: SAMPLE_GARDEN.plantings
    .filter((planting) => planting.id === 'corn')
    .map((planting) => ({
      ...planting,
      id: TOMATO,
      plant_id: 'cherry-tomato',
      started_as: 'young_plant',
      added_on: PLANTED,
    })),
};

function daysAfter(day: string, days: number): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(calendarDay(day)), days));
}

function everyJobDoneUntil(until: string): StoredGarden {
  let garden = TOMATO_GARDEN;
  for (let today = PLANTED; today < until; today = daysAfter(today, 1)) {
    garden = gardenAfterPage(garden, { today });
    garden = gardenAfterAnswer(garden, 'done', (row) => row.local_date === today);
  }
  return garden;
}

const SPRING_TOMATO = everyJobDoneUntil(IN_SPRING);

const AUTUMN_TOMATO = everyJobDoneUntil(IN_AUTUMN);

function isFrostRow(row: StoredTask): boolean {
  return isFrostJob(row.candidate);
}

function nightsTold(garden: StoredGarden, today: string, nights: Nights): readonly string[] {
  return pageFor(garden, { today, nights })
    .tasks.filter((task) => isFrostJob(task.candidate) && task.withdrawn_reason === null)
    .map((task) => String(task.candidate.slot_values['frost_night']));
}

function jobsAfter(garden: StoredGarden, coldNights: readonly RecordedNight[]) {
  const evenings = coldNights.map((night) => night.evening).sort();
  const today = daysAfter(evenings.at(-1) ?? IN_AUTUMN, 5);
  const { tasks, withheld } = pageFor(garden, { today, coldNights });
  return {
    jobs: tasks.filter((task) => task.withdrawn_reason === null).length,
    stopped: withheld.map(({ because }) => because),
  };
}

const TOMORROW = daysAfter(IN_SPRING, 1);

void test('a day missing from the forecast never hides the frost on the day after it', () => {
  const nights: Nights = { [IN_SPRING]: 'no_row', [TOMORROW]: 'frosty' };

  assert.equal(nightsTold(SPRING_TOMATO, IN_SPRING, nights).length, 1);
});

void test('both of two frosty nights are told at once, so later silence hides neither', () => {
  const second = daysAfter(IN_SPRING, 2);
  const both: Nights = { [TOMORROW]: 'frosty', [second]: 'frosty' };
  const told = gardenAfterPage(SPRING_TOMATO, { today: IN_SPRING, nights: both });
  const covered = gardenAfterAnswer(
    told,
    'done',
    (row) => isFrostRow(row) && row.candidate.window_end <= parseIsoDate(second),
  );
  const silent = gardenAfterPage(covered, { today: TOMORROW, nights: 'the_read_failed' });
  const onTheSecond = gardenAfterPage(silent, { today: second, nights: 'the_read_failed' });

  assert.equal(openRows(told, IN_SPRING).filter(isFrostRow).length, 2);
  assert.equal(openRows(silent, TOMORROW).filter(isFrostRow).length, 1);
  assert.equal(openRows(onTheSecond, second).filter(isFrostRow).length, 1);
});

void test('a cover done on an old page is not asked for by the job made after a clear reading', () => {
  const night = daysAfter(IN_SPRING, 2);
  const frosty: Nights = { [night]: 'frosty' };
  const told = gardenAfterPage(SPRING_TOMATO, { today: IN_SPRING, nights: frosty });
  const cleared = gardenAfterPage(told, { today: TOMORROW, nights: {} });
  const back = gardenAfterPage(cleared, { today: night, nights: frosty });
  const doneLate = gardenAfterAnswer(
    back,
    'done',
    (row) => isFrostRow(row) && row.local_date === IN_SPRING,
  );
  const after = gardenAfterPage(doneLate, { today: night, nights: frosty });

  assert.equal(openRows(back, night).filter(isFrostRow).length, 1);
  assert.deepEqual(openRows(after, night).filter(isFrostRow), []);
});

void test('a tender plant left out in a hard autumn frost gets no more jobs, and the page says why', () => {
  const cold = [{ evening: calendarDay(IN_AUTUMN), low_c: LOW_NO_COVER_HOLDS_OFF_C }];

  assert.deepEqual(jobsAfter(AUTUMN_TOMATO, cold), { jobs: 0, stopped: ['a_hard_frost_came'] });
});

void test('a frost a cover holds off, or one the gardener covered against, ends no plant', () => {
  const lightly = [{ evening: calendarDay(IN_AUTUMN), low_c: LOW_A_COVER_HOLDS_OFF_C }];
  const hard = [{ evening: calendarDay(IN_AUTUMN), low_c: LOW_NO_COVER_HOLDS_OFF_C }];
  const told = gardenAfterPage(AUTUMN_TOMATO, {
    today: IN_AUTUMN,
    nights: { [IN_AUTUMN]: 'likely' },
  });
  const covered = gardenAfterAnswer(told, 'done', isFrostRow);

  assert.deepEqual(jobsAfter(AUTUMN_TOMATO, lightly).stopped, []);
  assert.ok(openRows(told, IN_AUTUMN).some(isFrostRow));
  assert.deepEqual(jobsAfter(covered, hard).stopped, []);
});

void test('a spring frost that a cover could hold off never silences the season', () => {
  const cold = [{ evening: calendarDay(IN_SPRING), low_c: LOW_NO_COVER_HOLDS_OFF_C }];

  assert.deepEqual(jobsAfter(SPRING_TOMATO, cold).stopped, []);
});

void test('last night is not a recorded frost until its morning is over', () => {
  const frosty: Nights = { '2027-10-17': 'frosty', '2027-10-18': 'frosty', '2027-10-19': 'frosty' };
  const pastDays = [...forecastFrom(calendarDay('2027-10-16'), frosty).days.inDateOrder()];

  assert.deepEqual(
    coldNightsOver(pastDays, calendarDay(IN_AUTUMN)).map((night) => night.evening),
    ['2027-10-17', '2027-10-18'],
  );
});

void test('every day of hardening off counts, so a young aubergine is planted out', () => {
  const added = calendarDay('2027-04-20');
  let garden: StoredGarden = {
    ...TOMATO_GARDEN,
    plantings: TOMATO_GARDEN.plantings.map((planting) => ({
      ...planting,
      plant_id: 'aubergine',
      added_on: added,
    })),
  };
  for (let today = added; today < '2027-06-15'; today = daysAfter(today, 1)) {
    garden = gardenAfterPage(garden, { today });
    garden = gardenAfterAnswer(garden, 'done', (row) => row.local_date === today);
  }

  assert.ok(garden.tasks.some((row) => row.candidate.family === 'transplant'));
});
