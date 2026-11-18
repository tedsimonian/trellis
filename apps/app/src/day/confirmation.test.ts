import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type Task, type TaskCandidate, type UnitPreferences } from '@trellis/domain';

import type { Season } from '../model/season';
import { confirmationOf } from './confirmation';

const NIGHT = calendarDay('2027-10-20');

const UNITS: UnitPreferences = { length: 'metric', temperature: 'celsius' };

const missedCard = (templateId: string): TaskCandidate =>
  ({
    id: `s1:lettuce:${templateId}:${NIGHT}`,
    garden_space_id: 's1',
    planting_id: 'lettuce',
    subject_task_id: null,
    family: 'frost.protect',
    template_id: templateId,
    slot_values: {},
    justification: { crop_version: 1 },
    window_start: new Date(`${NIGHT}T00:00:00.000Z`),
    window_end: new Date('2027-10-21T00:00:00.000Z'),
  }) as unknown as TaskCandidate;

const questionAbout = (card: TaskCandidate): Task =>
  ({
    id: `question:${card.id}`,
    garden_space_id: 's1',
    planting_id: 'lettuce',
    subject_task_id: card.id,
    template_id: 'observe.confirm.missed_job',
    slot_values: {},
  }) as unknown as Task;

const seasonWith = (card: TaskCandidate): Season =>
  ({ days: [{ date: NIGHT, released: [card] }] }) as unknown as Season;

function coveredAnswersFor(templateId: string): readonly boolean[] {
  const card = missedCard(templateId);
  const asked = confirmationOf({
    task: questionAbout(card),
    season: seasonWith(card),
    units: UNITS,
    today: NIGHT,
  });
  assert.ok(asked);
  return asked.degrees
    .filter((degree) => degree.settles === 'done')
    .map((degree) => degree.covered === true);
}

void test('a missed bring-in card is answered Brought in or Covered, as on the card', () => {
  assert.deepEqual(coveredAnswersFor('frost.protect.bring_in'), [false, true]);
});

void test('a missed cover card keeps its single answer', () => {
  assert.deepEqual(coveredAnswersFor('frost.protect.cover'), [false]);
});
