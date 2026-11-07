import assert from 'node:assert/strict';
import { test } from 'node:test';

import { NO_ANSWERS } from '../../model/onboarding-answers';
import { indoorLightAnswered } from './light';

const indoors = { ...NO_ANSWERS, exposure: 'indoor' } as const;

void test('an indoor gardener with a grow light is lit once that one question is answered', () => {
  assert.equal(indoorLightAnswered({ ...indoors, growLight: 'yes' })?.growLight, 'supplemental');
});

void test('an indoor gardener without a grow light gets none', () => {
  assert.equal(indoorLightAnswered({ ...indoors, growLight: 'no' })?.growLight, 'none');
});

void test('an indoor light with no grow light answer is not said', () => {
  assert.equal(indoorLightAnswered(indoors), undefined);
});
