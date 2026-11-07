import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, type TaskCandidate } from '@trellis/domain';
import type { SeededDay } from '@trellis/task-engine';

import { calendarDayAndShortMonth } from '../model/calendar';
import {
  nextStepAfter,
  sowDateOf,
  stageLineOf,
  stageMomentOf,
  type StageCrop,
  type StageCandidate,
} from './stage-line';

const d = (day: string) => calendarDayAndShortMonth(calendarDay(day));

const lettuce: StageCrop = {
  common_name: 'Lettuce',
  sowing: {
    days_to_maturity: { min: 40, max: 80 },
    days_to_maturity_basis: 'sowing',
    sow_indoor_weeks_before_transplant: undefined,
  },
};

const tomato: StageCrop = {
  common_name: 'Tomato',
  sowing: {
    days_to_maturity: { min: 60, max: 85 },
    days_to_maturity_basis: 'transplant',
    sow_indoor_weeks_before_transplant: { min: 6, max: 8 },
  },
};

const candidate = (family: string, templateId: string): StageCandidate =>
  ({ family, template_id: templateId, planting_id: 'p1' }) as StageCandidate;

void test('shoots seen: sow date, up date, next step and first food', () => {
  const line = stageLineOf({
    moment: 'shoots',
    crop: lettuce,
    sown: calendarDay('2027-04-17'),
    on: calendarDay('2027-04-24'),
    next: { headline: 'Thin the lettuce', opens: calendarDay('2027-04-30') },
  });
  assert.equal(line.title, 'Shoots are up on your lettuce.');
  assert.equal(
    line.detail,
    `Sown ${d('2027-04-17')}. Up ${d('2027-04-24')}. Next: thin the lettuce from ${d('2027-04-30')}. First pick about ${d('2027-05-27')}.`,
  );
});

void test('a crop counted from transplant waits for the plant-out date', () => {
  const sown = calendarDay('2027-03-01');
  const shoots = stageLineOf({
    moment: 'shoots',
    crop: tomato,
    sown,
    on: calendarDay('2027-03-08'),
    next: null,
  });
  assert.match(shoots.detail, new RegExp(`First pick about ${d('2027-06-11')}\\.$`));
  const out = stageLineOf({
    moment: 'planted-out',
    crop: tomato,
    sown,
    on: calendarDay('2027-05-10'),
    next: null,
  });
  assert.equal(out.title, 'You planted out your tomato.');
  assert.match(out.detail, new RegExp(`First pick about ${d('2027-07-09')}\\.$`));
});

void test('no sow date and no lead time leaves the food date out rather than guessing', () => {
  const noLead: StageCrop = {
    ...tomato,
    sowing: { ...tomato.sowing, sow_indoor_weeks_before_transplant: undefined },
  };
  const line = stageLineOf({
    moment: 'shoots',
    crop: noLead,
    sown: calendarDay('2027-03-01'),
    on: calendarDay('2027-03-08'),
    next: null,
  });
  assert.doesNotMatch(line.detail, /First pick/);
  const bought = stageLineOf({
    moment: 'planted-out',
    crop: lettuce,
    sown: null,
    on: calendarDay('2027-05-10'),
    next: null,
  });
  assert.doesNotMatch(bought.detail, /Sown/);
});

void test('a first pick says how many days from seed', () => {
  const line = stageLineOf({
    moment: 'first-pick',
    crop: { ...lettuce, common_name: 'Radish' },
    sown: calendarDay('2027-04-01'),
    on: calendarDay('2027-04-30'),
    next: null,
  });
  assert.deepEqual(line, { title: 'First radish picked.', detail: '29 days from seed.' });
});

void test('only shoots, plant-out and the first pick are moments', () => {
  assert.equal(
    stageMomentOf(candidate('observe.confirm', 'observe.confirm.germinated'), false),
    'shoots',
  );
  assert.equal(
    stageMomentOf(candidate('observe.confirm', 'observe.confirm.seedling'), false),
    null,
  );
  assert.equal(stageMomentOf(candidate('transplant', 'transplant.outdoor'), false), 'planted-out');
  assert.equal(stageMomentOf(candidate('harvest', 'harvest.leaf'), true), 'first-pick');
  assert.equal(stageMomentOf(candidate('harvest', 'harvest.leaf'), false), null);
  assert.equal(stageMomentOf(candidate('water.outdoor', 'water.outdoor'), true), null);
});

void test("the next step is the planting's next one-off job after the answer", () => {
  const at = (date: string, family: string, planting: string): SeededDay => ({
    date: calendarDay(date),
    released: [
      {
        id: `${family}-${date}`,
        family,
        planting_id: planting,
        window_start: new Date(`${date}T00:00:00.000Z`),
        window_end: new Date('2027-05-20T23:00:00.000Z'),
      } as TaskCandidate,
    ],
    held: [],
    heldByBudget: [],
    withdrawn: [],
  });
  const days = [
    at('2027-04-24', 'thin', 'p1'),
    at('2027-04-26', 'water.outdoor', 'p1'),
    at('2027-04-27', 'thin', 'p2'),
    at('2027-04-28', 'thin', 'p1'),
  ];
  const next = nextStepAfter(days, 'p1', calendarDay('2027-04-24'), (found) => found.id);
  assert.deepEqual(next, { headline: 'thin-2027-04-28', opens: calendarDay('2027-04-28') });
  assert.equal(
    nextStepAfter(days, 'p1', calendarDay('2027-04-28'), () => 'x'),
    null,
  );
});

void test('a bought seedling has no sow date, so no Sown line and no days from seed', () => {
  const started_on = calendarDay('2027-05-10');
  assert.equal(sowDateOf({ source: 'seed', started_on }), started_on);
  const sown = sowDateOf({ source: 'seedling', started_on });
  assert.equal(sown, null);
  const out = stageLineOf({
    moment: 'planted-out',
    crop: tomato,
    sown,
    on: calendarDay('2027-05-20'),
    next: null,
  });
  assert.equal(out.detail, `Planted out ${d('2027-05-20')}. First pick about ${d('2027-07-19')}.`);
  const picked = stageLineOf({
    moment: 'first-pick',
    crop: tomato,
    sown,
    on: calendarDay('2027-07-20'),
    next: null,
  });
  assert.deepEqual(picked, { title: 'First tomato picked.', detail: '' });
});
