import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  lacksOnlySowingDates,
  type ConditionReport,
  type ConditionVerdict,
} from './shortlist/conditions';

const noSowingDates: ConditionVerdict = {
  condition: 'sowing_window',
  mark: 'unmet',
  struggle: { kind: 'no_sowing_to_stand_behind', reason: 'no dates' },
};

const tooShady: ConditionVerdict = {
  condition: 'sunlight',
  mark: 'unmet',
  struggle: { kind: 'not_enough_sun', reason: 'too shady' },
};

const sunMet: ConditionVerdict = { condition: 'sunlight', mark: 'met', struggle: null };

void test('a crop missing only its sowing dates cannot be planned yet', () => {
  const report: ConditionReport = { verdicts: [noSowingDates, sunMet], status: 'cannot_grow_here' };
  assert.equal(lacksOnlySowingDates(report), true);
});

void test('a crop that also fails another condition keeps its real verdict', () => {
  const report: ConditionReport = {
    verdicts: [noSowingDates, tooShady],
    status: 'cannot_grow_here',
  };
  assert.equal(lacksOnlySowingDates(report), false);
});

void test('a crop with sowing dates is never called unplannable', () => {
  const report: ConditionReport = { verdicts: [tooShady], status: 'will_struggle' };
  assert.equal(lacksOnlySowingDates(report), false);
});
