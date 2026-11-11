import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type StageKey } from '@trellis/domain';

import { batchRowLabel } from '../../day/copy';
import { plantRowLabel } from '../copy';
import type { DoneJob } from '../../model/planting-jobs';
import { plantTimeline } from './plant-timeline';

const SOWN = calendarDay('2027-04-17');
const UP = calendarDay('2027-04-22');
const READY = calendarDay('2027-05-12');

const SPINE: readonly StageKey[] = ['sown', 'germinated', 'seedling', 'vegetative', 'harvest'];

const sowing: DoneJob = { family: 'sow.direct', templateId: 'sow.direct.row', on: SOWN };
const cameUp: DoneJob = {
  family: 'observe.confirm',
  templateId: 'observe.confirm.germinated',
  on: UP,
};

void test('a sown row says sown once', () => {
  assert.equal(plantRowLabel('Radish', 'sown'), 'Radish');
  assert.match(
    batchRowLabel('Radish', '2027-05-25', 2),
    /^Radish, sown (May\u00A025|25\u00A0May)$/,
  );
});

void test('the timeline puts answered jobs in the past and later stages ahead', () => {
  const timeline = plantTimeline({
    source: 'seed',
    alreadyGrowing: false,
    startedOn: SOWN,
    done: [cameUp, sowing],
    spine: SPINE,
    standing: null,
    setting: null,
    stagesAhead: ['vegetative', 'harvest'],
    readyAbout: READY,
    ended: false,
  });
  assert.deepEqual(
    timeline.past.map((row) => [row.label, row.on]),
    [
      ['Seeds sown', SOWN],
      ['Up', UP],
    ],
  );
  assert.deepEqual(
    timeline.ahead.map((row) => [row.label, row.on]),
    [
      ['Growing', null],
      ['Ready', READY],
    ],
  );
});

void test('a plant set up as already growing still shows when it started', () => {
  const timeline = plantTimeline({
    source: 'seedling',
    alreadyGrowing: true,
    startedOn: SOWN,
    done: [],
    spine: SPINE,
    standing: null,
    setting: null,
    stagesAhead: [],
    readyAbout: null,
    ended: false,
  });
  assert.deepEqual(
    timeline.past.map((row) => row.label),
    ['Already growing'],
  );
});

void test('a bought plant says planted', () => {
  const timeline = plantTimeline({
    source: 'seedling',
    alreadyGrowing: false,
    startedOn: SOWN,
    done: [],
    spine: SPINE,
    standing: null,
    setting: null,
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
    alreadyGrowing: false,
    startedOn: SOWN,
    done: [sowing],
    spine: SPINE,
    standing: null,
    setting: null,
    stagesAhead: ['harvest'],
    readyAbout: READY,
    ended: true,
  });
  assert.equal(timeline.ahead.length, 0);
});

void test('a stage already seen is not listed again as still to come', () => {
  const timeline = plantTimeline({
    source: 'seed',
    alreadyGrowing: false,
    startedOn: SOWN,
    done: [sowing, { ...cameUp, templateId: 'observe.confirm.harvest', on: READY }],
    spine: SPINE,
    standing: null,
    setting: null,
    stagesAhead: ['harvest'],
    readyAbout: null,
    ended: false,
  });
  assert.equal(timeline.ahead.length, 0);
});
