import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { GardenSpace } from '@trellis/domain';

import { goalScreenModel } from './goal';
import { GROWING_FOR } from '../copy';
import { PURPOSE_LABEL, WHAT_TO_GROW } from '../setup/onboarding-copy';
import { spaceSettings } from '../space-settings';

function space(fields: Partial<GardenSpace>): GardenSpace {
  return {
    id: 's1',
    name: 'Bed',
    exposure: 'outdoor',
    location: { label: 'Flagstaff' },
    containers: [],
    plantings: [],
    ...fields,
  } as unknown as GardenSpace;
}

function listOf(space: GardenSpace): { options: readonly string[]; standing: string | null } {
  const screen = goalScreenModel(space);
  assert.ok(screen);
  assert.equal(screen.title, WHAT_TO_GROW);
  const { answered } = screen;
  if (answered.kind !== 'list') assert.fail('the goal is a list');
  return { options: answered.options.map((option) => option.label), standing: answered.standing };
}

void test('the goal question is the setup question with the goal standing', () => {
  const listed = listOf(space({ purpose: 'flowers' }));
  assert.deepEqual(listed.options, [PURPOSE_LABEL.food, PURPOSE_LABEL.flowers, PURPOSE_LABEL.both]);
  assert.equal(listed.standing, 'flowers');
});

void test('a space whose goal was never said stands on nothing', () => {
  assert.equal(listOf(space({})).standing, null);
});

void test('an indoor space is not asked for a goal', () => {
  const indoors = space({ exposure: 'indoor', purpose: 'food' });
  assert.equal(goalScreenModel(indoors), null);
  const rows = spaceSettings(indoors, 1).flatMap((group) => group.rows);
  assert.equal(
    rows.some((row) => row.kind === 'goal'),
    false,
  );
});

void test('the settings row shows the goal in the setup words', () => {
  const rows = spaceSettings(space({ purpose: 'both' }), 1).flatMap((group) => group.rows);
  const row = rows.find((one) => one.kind === 'goal');
  assert.deepEqual(row, { kind: 'goal', label: GROWING_FOR, value: PURPOSE_LABEL.both });
});
