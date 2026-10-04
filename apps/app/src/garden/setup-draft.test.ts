import assert from 'node:assert/strict';
import { test } from 'node:test';

import { draftFrom } from './setup-draft';

const answers = {
  place: null,
  exposure: null,
  greenhouseStructure: null,
  containerEdits: {},
  sunHours: null,
  name: null,
  timeInvestment: null,
  picks: ['tomato'],
};

function draftWith(route: Record<string, unknown>): unknown {
  return {
    cursor: { route: 'Route', question: 0 },
    town: 'Minneapolis',
    answers: { ...answers, routes: [route] },
  };
}

void test('a saved draft keeps how far along a started plant is', () => {
  const draft = draftFrom(
    draftWith({ slug: 'tomato', route: 'bought_plants', asked: true, along: 'flowering' }),
  );
  assert.equal(draft?.answers.routes[0]?.along, 'flowering');
});

void test('a draft saved before the answer existed still loads, with no answer', () => {
  const draft = draftFrom(draftWith({ slug: 'tomato', route: 'bought_plants', asked: true }));
  assert.equal(draft?.answers.routes[0]?.along, null);
});
