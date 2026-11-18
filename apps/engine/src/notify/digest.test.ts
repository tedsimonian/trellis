import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  calendarDay,
  defaultUnitPreferences,
  type CalendarDay,
  type Task,
} from '@trellis/domain';
import { retell, type JobGround, type PhoneAnswer } from '@trellis/task-engine';

import { composeDigest } from './digest.js';

const SPACE = 'space-greenhouse';
const TODAY = calendarDay('2027-05-10');
const YESTERDAY = calendarDay('2027-05-09');
const AT = new Date('2027-05-10T13:00:00Z');
const OPENED = new Date('2027-05-10T00:00:00Z');
const TIME_ZONE = 'America/Chicago';
const units = defaultUnitPreferences('US');

const ground: JobGround = {
  id: SPACE,
  containers: [{ id: 'bench', kind: 'plot' }],
  plantings: [
    { id: 'tomato', container_id: 'bench', crop_slug: 'cherry-tomato' },
    { id: 'basil', container_id: 'bench', crop_slug: 'basil' },
  ],
};

function released(
  task: Pick<Task, 'id' | 'planting_id' | 'template_id' | 'headline' | 'urgency'> & {
    readonly days: number;
  },
): Task {
  const { days, ...named } = task;
  return {
    ...named,
    garden_space_id: SPACE,
    subject_task_id: null,
    candidate_id: task.id,
    slot_values: {},
    crop_version: 1,
    card_body: 'Before dark.',
    instructions: 'Before dark.',
    success_criterion: 'It is done.',
    diary_headline: null,
    diary_note: null,
    weather_dependent: true,
    window_start: OPENED,
    window_end: addDays(OPENED, days),
    status: 'released',
    created_at: new Date('2027-05-09T10:00:00Z'),
  };
}

const frost = released({
  id: 'frost',
  planting_id: 'tomato',
  template_id: 'frost.protect.cover',
  headline: 'Cover the tomatoes tonight',
  urgency: 5,
  days: 1,
});

const water = released({
  id: 'water',
  planting_id: 'basil',
  template_id: 'water.greenhouse.under_cover',
  headline: 'Water the basil',
  urgency: 3,
  days: 2,
});

function frostAnswer(answer: PhoneAnswer['answer'], on: CalendarDay): PhoneAnswer {
  return {
    task_key: `phone-space:phone-basil:frost.protect:${YESTERDAY}`,
    answer,
    answered_on: on,
    occurred_at: new Date(`${on}T15:00:00Z`),
    card: {
      garden_space_id: SPACE,
      planting_id: 'basil',
      template_id: 'frost.protect.cover',
      window_start: new Date('2027-05-09T00:00:00Z'),
      window_end: new Date('2027-05-11T00:00:00Z'),
    },
  };
}

function digestWith(answers: readonly PhoneAnswer[], tasks: readonly Task[] = [frost, water]) {
  return composeDigest({
    tasks,
    answers,
    grounds: new Map([[SPACE, ground]]),
    at: AT,
    timeZone: TIME_ZONE,
    units,
    dateOrder: 'month_first',
  });
}

function headlineOf(task: Task): string {
  return retell(task, { units, dateOrder: 'month_first' }).headline;
}

await test('the daily message names the nearest task nobody has answered', () => {
  assert.equal(digestWith([]).title, headlineOf(frost));
});

await test('a task answered on the phone is left out of the daily message', () => {
  for (const answer of ['done', 'declined', 'not-yet'] as const) {
    const message = digestWith([frostAnswer(answer, YESTERDAY)]);
    assert.equal(message.title, headlineOf(water), `named after a ${answer} answer`);
    assert.doesNotMatch(message.body ?? '', /\d+ more/, `counted after a ${answer} answer`);
  }
});

await test('not today keeps a task out of that day’s message only', () => {
  assert.equal(digestWith([frostAnswer('not-today', TODAY)]).title, headlineOf(water));
  assert.equal(digestWith([frostAnswer('not-today', YESTERDAY)]).title, headlineOf(frost));
});

await test('a later not today stands over an earlier done', () => {
  const done = { ...frostAnswer('done', YESTERDAY), occurred_at: new Date('2027-05-09T10:00:00Z') };
  assert.equal(digestWith([done, frostAnswer('not-today', YESTERDAY)]).title, headlineOf(frost));
});

function alsoOpen(id: string): Task {
  return { ...water, id, candidate_id: id };
}

await test('the daily message counts only the tasks the day screen lists', () => {
  const crowd = ['a', 'b', 'c', 'd', 'e', 'f'].map(alsoOpen);
  const message = digestWith([], [frost, ...crowd]);
  assert.match(message.body ?? '', /(^|\. )(Plus 3 more\.|3 more for today\.)$/);
});

await test('the daily message counts every frost card the day screen lists', () => {
  const frosts = ['f1', 'f2', 'f3', 'f4', 'f5'].map((id) => ({ ...frost, id, candidate_id: id }));
  const message = digestWith([], [frost, ...frosts, water]);
  assert.match(message.body ?? '', /(^|\. )(Plus 5 more\.|5 more for today\.)$/);
});

await test('the daily message names the task the day screen puts first', () => {
  const sowing = {
    ...released({
      id: 'sowing',
      planting_id: 'basil',
      template_id: 'water.greenhouse.under_cover',
      headline: 'Sow the basil',
      urgency: 3,
      days: 1,
    }),
    weather_dependent: false,
  };
  assert.equal(digestWith([], [sowing, water]).title, headlineOf(water));
});

await test('the daily message names the seeds before the sowing they serve', () => {
  const quiet = { weather_dependent: false };
  const sowing = {
    ...released({
      id: 'sowing',
      planting_id: 'basil',
      template_id: 'sow.direct.open_window',
      headline: 'Sow the basil',
      urgency: 3,
      days: 1,
    }),
    ...quiet,
  };
  const seeds = {
    ...released({
      id: 'seeds',
      planting_id: 'basil',
      template_id: 'acquire.seed.sowing_open',
      headline: 'Buy basil seed',
      urgency: 3,
      days: 3,
    }),
    ...quiet,
  };
  assert.equal(digestWith([], [sowing, seeds]).title, headlineOf(seeds));
});

await test('the quiet message says tomorrow when the next task opens tomorrow', () => {
  const later = {
    ...water,
    window_start: addDays(OPENED, 1),
    window_end: addDays(OPENED, 3),
  };
  assert.equal(digestWith([], [later]).body, 'Next task: tomorrow.');
  const afterThat = { ...later, window_start: addDays(OPENED, 3), window_end: addDays(OPENED, 5) };
  assert.equal(digestWith([], [afterThat]).body, 'Next task: Thursday.');
});

await test('the quiet message never says nothing to do while tasks are open', () => {
  const lowUrgency = (id: string): Task => ({ ...alsoOpen(id), urgency: 2 });
  const message = digestWith([], [lowUrgency('a'), lowUrgency('b'), lowUrgency('c')]);
  assert.equal(message.channel, 'digest.quiet');
  assert.equal(message.title, '3 tasks today');
  assert.match(message.body ?? '', /, and 2 more\.$/);
});

await test('a lone bring-in card keeps its frost reason when the whole body is too long', () => {
  const bringIn: Task = {
    ...frost,
    template_id: 'frost.protect.bring_in',
    headline: 'Bring the basil in',
    card_body:
      'Frost is likely tonight, low about 32°F. Bring them in before dark, or cover a heavy planter with frost cloth.',
    slot_values: {
      plant_names: 'basil',
      carried_plant_names: 'basil',
      planting_ids: 'basil',
      frost_night: 'tonight',
      frost_probability_percent: 80,
      temperature_min: 0,
    },
  };
  assert.equal(digestWith([], [bringIn]).body, 'Frost is likely tonight, low about 32°F.');
});
