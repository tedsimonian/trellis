import assert from 'node:assert/strict';
import { test } from 'node:test';

import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import { calendarDay, gardenSpaceSchema } from '@trellis/domain';
import { standingOn, type PhoneAnswer } from '@trellis/task-engine';

import { spaceAfterLookAnswers } from './looks.js';

const crops = indexCropsBySlug((await loadCropRecords()).records);
const dill = (() => {
  const record = crops.get('dill');
  if (record === undefined) throw new Error('no dill record');
  return record;
})();

const space = gardenSpaceSchema.parse({
  id: 'space',
  name: 'Bed',
  exposure: 'outdoor',
  placement: 'backyard',
  location: {
    label: 'Minneapolis, MN',
    latitude: 44.98,
    longitude: -93.26,
    timezone: 'America/Chicago',
    country: 'US',
    admin1: 'Minnesota',
    source: 'manual',
  },
  aspect_degrees: 180,
  sun_hours_estimate: 6,
  shade_level: 'none',
  grow_light: 'none',
  containers: [{ id: 'bed', kind: 'plot', label: 'Bed', quantity: 1 }],
  plantings: [
    {
      id: 'dill',
      container_id: 'bed',
      crop_slug: 'dill',
      quantity: 1,
      source: 'seed',
      status: 'active',
      current_stage_key: 'sown',
      stage_entered_on: '2027-05-01',
    },
  ],
});

function answerTo(
  answer: PhoneAnswer['answer'],
  templateId: string,
  on: string,
  card = on,
): PhoneAnswer {
  return {
    task_key: `look:${card}`,
    answer,
    answered_on: calendarDay(on),
    occurred_at: new Date(`${on}T12:00:00Z`),
    card: {
      garden_space_id: 'space',
      planting_id: 'dill',
      template_id: templateId,
      window_start: new Date(`${card}T00:00:00Z`),
      window_end: new Date(`${card}T00:00:00Z`),
    },
  };
}

function notYetTo(templateId: string, on: string): PhoneAnswer {
  return answerTo('not-yet', templateId, on);
}

function stageOn(day: string, answers: readonly PhoneAnswer[]): string {
  const [planting] = spaceAfterLookAnswers(space, crops, answers).plantings;
  assert.ok(planting);
  return standingOn(dill, planting, calendarDay(day)).stageKey;
}

await test('the stage is taken as seen after its longest stay when nothing was said', () => {
  assert.equal(stageOn('2027-06-05', []), 'germinated');
});

await test('a Not yet to the look restarts the window', () => {
  const said = [notYetTo('observe.confirm.germinated', '2027-06-04')];
  assert.equal(stageOn('2027-06-05', said), 'sown');
  assert.equal(stageOn('2027-07-08', said), 'sown');
  assert.equal(stageOn('2027-07-09', said), 'germinated');
});

await test('only the latest Not yet sets the window', () => {
  const said = [
    notYetTo('observe.confirm.germinated', '2027-06-10'),
    notYetTo('observe.confirm.germinated', '2027-06-04'),
  ];
  assert.equal(stageOn('2027-07-09', said), 'sown');
});

await test('a Not yet to a card that is not the stage look changes nothing', () => {
  assert.equal(
    stageOn('2027-06-05', [notYetTo('observe.assumed.germinated', '2027-06-04')]),
    'germinated',
  );
});

await test('a later Yes to the look ends the Not yet', () => {
  const said = [
    notYetTo('observe.confirm.germinated', '2027-06-04'),
    answerTo('done', 'observe.confirm.germinated', '2027-06-10'),
  ];
  assert.equal(stageOn('2027-06-05', said), 'germinated');
});

await test('a Not yet changed to Done on the same card no longer holds', () => {
  const said = [
    notYetTo('observe.confirm.germinated', '2027-06-04'),
    answerTo('done', 'observe.confirm.germinated', '2027-06-06', '2027-06-04'),
  ];
  assert.equal(stageOn('2027-06-05', said), 'germinated');
});
