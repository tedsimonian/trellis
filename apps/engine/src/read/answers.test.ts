import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type Task } from '@trellis/domain';
import { settlingAnswer, type JobGround } from '@trellis/task-engine';

import { ownersAnswers, type AnswerRow } from './answers.js';

const SPACE = '6f1b2c3d-0000-4000-8000-000000000001';
const OWNER = '6f1b2c3d-0000-4000-8000-0000000000aa';
const STRANGER = '6f1b2c3d-0000-4000-8000-0000000000bb';
const OPENED = new Date('2027-05-10T00:00:00Z');
const CLOSES = new Date('2027-05-11T00:00:00Z');

const ground: JobGround = {
  id: SPACE,
  containers: [{ id: 'bench', kind: 'plot' }],
  plantings: [{ id: 'tomato', container_id: 'bench', crop_slug: 'cherry-tomato' }],
};

const frost: Task = {
  id: 'frost',
  garden_space_id: SPACE,
  planting_id: 'tomato',
  template_id: 'frost.protect.cover',
  subject_task_id: null,
  candidate_id: 'frost',
  slot_values: {},
  crop_version: 1,
  headline: 'Cover the tomatoes tonight',
  card_body: 'Before dark.',
  instructions: 'Before dark.',
  success_criterion: 'It is done.',
  diary_headline: null,
  diary_note: null,
  urgency: 5,
  weather_dependent: true,
  window_start: OPENED,
  window_end: CLOSES,
  status: 'released',
  created_at: new Date('2027-05-09T10:00:00Z'),
};

function declinedBy(profileId: string): AnswerRow {
  return {
    profile_id: profileId,
    task_key: `phone-space:phone-tomato:frost.protect:2027-05-10`,
    answer: 'declined',
    answered_on: calendarDay('2027-05-10'),
    occurred_at: '2027-05-10T12:00:00Z',
    garden_space_id: SPACE,
    planting_id: 'tomato',
    template_id: 'frost.protect.cover',
    window_start: OPENED.toISOString(),
    window_end: CLOSES.toISOString(),
  };
}

const owners = new Map([[SPACE, OWNER]]);

await test("another profile's answer naming the space does not settle the owner's task", () => {
  const answers = ownersAnswers([declinedBy(STRANGER)], owners);
  assert.deepEqual(answers, []);
  assert.equal(settlingAnswer(ground, frost, answers), null);
});

await test("the owner's own answer settles the task", () => {
  const answers = ownersAnswers([declinedBy(STRANGER), declinedBy(OWNER)], owners);
  assert.equal(answers.length, 1);
  assert.equal(settlingAnswer(ground, frost, answers)?.answer, 'declined');
});
