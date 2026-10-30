import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import { batchRowLabel, plantRowLabel, rowStageWord } from './copy';
import type { DoneJob } from '../model/planting-jobs';
import { plantTimeline } from './timeline';

const SOWN = calendarDay('2027-04-17');
const UP = calendarDay('2027-04-22');
const READY = calendarDay('2027-05-12');

const sowing: DoneJob = { family: 'sow.direct', templateId: 'sow.direct.row', on: SOWN };
const cameUp: DoneJob = {
  family: 'observe.confirm',
  templateId: 'observe.confirm.germinated',
  on: UP,
};

void test('the stage word names where the plant is, and only for a plant in the ground', () => {
  assert.equal(rowStageWord('germinated', 'growing', false), 'Up');
  assert.equal(rowStageWord('flowering', 'growing', false), 'Flowering');
  assert.equal(rowStageWord('harvest', 'growing', false), 'Ready to pick');
  assert.equal(rowStageWord('sown', 'sown', false), 'Sown');
  assert.equal(rowStageWord('sown', 'planned', false), null);
  assert.equal(rowStageWord('harvest', 'finished', false), null);
});

void test('a sown row says sown once', () => {
  assert.equal(plantRowLabel('Radish', 'sown'), 'Radish');
  assert.match(batchRowLabel('Radish', '2027-05-25', 2), /^Radish, sown (May 25|25 May)$/);
  assert.equal(rowStageWord('sown', 'sown', true), null);
  assert.equal(rowStageWord('germinated', 'growing', true), 'Up');
});

void test('the timeline puts answered jobs in the past and later stages ahead', () => {
  const timeline = plantTimeline({
    source: 'seed',
    startedOn: SOWN,
    done: [cameUp, sowing],
    stagesAhead: ['vegetative', 'harvest'],
    readyAbout: READY,
    ended: false,
  });
  assert.deepEqual(
    timeline.past.map((row) => [row.label, row.on]),
    [
      ['Seeds sown', SOWN],
      ['Came up', UP],
    ],
  );
  assert.deepEqual(
    timeline.ahead.map((row) => [row.label, row.on]),
    [
      ['Growing', null],
      ['Ready to pick', READY],
    ],
  );
});

void test('a plant set up as already growing still shows when it started', () => {
  const timeline = plantTimeline({
    source: 'seedling',
    startedOn: SOWN,
    done: [],
    stagesAhead: [],
    readyAbout: null,
    ended: false,
  });
  assert.deepEqual(
    timeline.past.map((row) => row.label),
    ['Planted'],
  );
});

void test('an ended plant shows no future', () => {
  const timeline = plantTimeline({
    source: 'seed',
    startedOn: SOWN,
    done: [sowing],
    stagesAhead: ['harvest'],
    readyAbout: READY,
    ended: true,
  });
  assert.equal(timeline.ahead.length, 0);
});

void test('a stage already seen is not listed again as still to come', () => {
  const timeline = plantTimeline({
    source: 'seed',
    startedOn: SOWN,
    done: [sowing, { ...cameUp, templateId: 'observe.confirm.harvest', on: READY }],
    stagesAhead: ['harvest'],
    readyAbout: null,
    ended: false,
  });
  assert.equal(timeline.ahead.length, 0);
});
