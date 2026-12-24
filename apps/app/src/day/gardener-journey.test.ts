import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  defaultUnitPreferences,
  TIME_INVESTMENT_UNTIL_ASKED,
  type CalendarDay,
  type Location,
  type Task,
} from '@trellis/domain';

import { builtSpace } from '../garden/setup/built-space';
import type { CompletedAnswers } from '../garden/setup/space-from-answers';
import { SEEDED_SEASON } from '../generated/seeded-season';
import { stamp, withAnswerLogged, type AnswerLog } from '../model/answer-log';
import type { DeviceInstant } from '../model/calendar';
import { NO_ANSWERS, type ContainerPlan } from '../model/onboarding-answers';
import { seasonFromWire } from '../model/season';
import { dayScreenModel } from './day-screen-model';

const TODAY = calendarDay('2026-08-18');
const TOMORROW = calendarDay('2026-08-19');
const NOON = new Date('2026-08-18T12:00:00.000Z') as DeviceInstant;
const TOMORROW_NOON = new Date('2026-08-19T12:00:00.000Z') as DeviceInstant;
const UNITS = defaultUnitPreferences('US');
const REST = { offer: null, comingBack: null };

const MINNEAPOLIS: Location = {
  label: 'Minneapolis, Minnesota',
  latitude: 44.98,
  longitude: -93.26,
  timezone: 'America/Chicago',
  country: 'US',
  source: 'manual',
};

const SETUP: CompletedAnswers = {
  ...NO_ANSWERS,
  place: { location: MINNEAPOLIS, climate: SEEDED_SEASON.climate },
  exposure: 'outdoor',
  sunHours: 'over_8h',
  timeInvestment: TIME_INVESTMENT_UNTIL_ASKED,
  picks: ['radish'],
};

const RADISH_POT: ContainerPlan = {
  key: 'pot',
  slugs: ['radish'],
  kind: 'container',
  type: 'pot',
  planterSize: 'medium',
  depthBandId: null,
  lengthBandId: null,
  widthBandId: null,
  alreadyFilled: null,
  count: 1,
  name: null,
};

function screenOn(day: CalendarDay, clock: DeviceInstant, log: AnswerLog) {
  return dayScreenModel({
    season: seasonFromWire(SEEDED_SEASON),
    today: day,
    clock,
    units: UNITS,
    log,
    reachability: 'reachable',
    saveFailed: false,
    refusedJob: null,
    away: null,
    rest: REST,
    listed: null,
  });
}

function firstOpen(day: CalendarDay, clock: DeviceInstant, log: AnswerLog): Task {
  const screen = screenOn(day, clock, log);
  assert.ok(screen.stage.kind === 'list', 'the day lists tasks');
  assert.ok(screen.stage.first, 'the day lists a task');
  return screen.stage.first;
}

function sameJob(task: Task, other: Task): boolean {
  if (task.template_id !== other.template_id) return false;
  return task.planting_id === other.planting_id;
}

void test('setup builds a space, today lists a task, and Done moves the next task up', () => {
  const space = builtSpace({
    answers: SETUP,
    plans: [RADISH_POT],
    units: UNITS,
    spaces: [],
    at: NOON,
  });
  assert.ok(space, 'setup makes a space');
  assert.equal(space.plantings[0]?.crop_slug, 'radish');

  const first = firstOpen(TODAY, NOON, []);
  const afterDone = firstOpen(
    TODAY,
    NOON,
    withAnswerLogged(
      [],
      stamp(
        {
          answer: 'done',
          taskId: first.id,
          effectiveOn: TODAY,
          answeredOn: TODAY,
          source: 'just-now',
        },
        NOON,
      ),
    ),
  );
  assert.notEqual(afterDone.id, first.id);
});

void test('Not today moves on, and the same job is asked again tomorrow', () => {
  const first = firstOpen(TODAY, NOON, []);
  const deferred = withAnswerLogged(
    [],
    stamp({ answer: 'not-today', taskId: first.id, answeredOn: TODAY }, NOON),
  );
  assert.notEqual(firstOpen(TODAY, NOON, deferred).id, first.id);

  const tomorrow = screenOn(TOMORROW, TOMORROW_NOON, deferred);
  assert.ok(tomorrow.stage.kind === 'list', 'tomorrow lists tasks');
  const askedAgain = tomorrow.stage.rows.find(
    (row) => row.answer === null && sameJob(row.task, first),
  );
  assert.ok(askedAgain, 'tomorrow asks the deferred job again');
});
