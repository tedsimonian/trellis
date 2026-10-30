import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  containerSchema,
  defaultUnitPreferences,
  planterAcrossCm,
  planterSides,
  planterSizeOf,
  type Container,
} from '@trellis/domain';
import { plantsPerContainerFor } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import type { ContainerPlan } from '../model/answers';
import { containerAsk, containerSizeAfter } from './containers';
import { plansFor, plantRowsOf } from './recommend';
import { plantCountIn } from './space';
import { NO_ANSWERS } from '../model/answers';

const units = defaultUnitPreferences('US');

function potPlan(size: ContainerPlan['planterSize'], slugs: readonly string[]): ContainerPlan {
  return {
    key: 'pot',
    slugs,
    kind: 'container',
    type: 'pot',
    material: null,
    planterSize: size,
    depthBandId: '8in-12in',
    lengthBandId: null,
    widthBandId: null,
    alreadyFilled: null,
    count: 1,
    name: null,
  };
}

function countOf(size: ContainerPlan['planterSize'], slug: string): number {
  return plantCountIn(potPlan(size, [slug]), CROP_CATALOGUE[slug], units);
}

void test('a bigger planter holds more radishes and lettuces', () => {
  for (const slug of ['radish', 'lettuce']) {
    const small = countOf('small', slug);
    const medium = countOf('medium', slug);
    const large = countOf('large', slug);
    assert.ok(small >= 1);
    assert.ok(medium > 1, `${slug} medium ${String(medium)}`);
    assert.ok(large > medium, `${slug} large ${String(large)} medium ${String(medium)}`);
  }
});

void test('a planter nobody sized still holds one plant', () => {
  assert.equal(countOf(null, 'radish'), 1);
});

void test('setup plans a planter as medium until the gardener changes it', () => {
  const answers = { ...NO_ANSWERS, exposure: 'outdoor' as const, picks: ['radish'] };
  const plans = plansFor(answers, units, null);
  const [plan] = plans;
  assert.ok(plan);
  assert.equal(plan.kind, 'container');
  assert.equal(plan.planterSize, 'medium');
  const [row] = plantRowsOf(plans, units);
  assert.ok(row && row.total > 1);
  const changed = {
    ...answers,
    containerEdits: { [plan.key]: { planterSize: 'large' as const } },
  };
  const [bigger] = plantRowsOf(plansFor(changed, units, null), units);
  assert.ok(bigger && bigger.total > row.total);
});

void test('the setup count, the stored count and the engine count agree', () => {
  const plan = potPlan('medium', ['radish']);
  const stored: Container = containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 25,
    ...planterSides('medium'),
    quantity: 1,
  });
  const crop = CROP_CATALOGUE['radish'];
  assert.equal(
    plantCountIn(plan, crop, units),
    plantsPerContainerFor({ container: stored, crop, sharing: 1 }),
  );
});

void test('changing the size of a stored planter changes what it holds, and never its volume', () => {
  const stored: Container = containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 25,
    quantity: 1,
  });
  assert.equal(planterSizeOf(stored), null);
  const ask = containerAsk(stored, 'planterSize', units);
  assert.ok(ask);
  assert.equal(ask.answered.kind, 'list');
  const size = containerSizeAfter(stored, 'planterSize', 'large', units);
  assert.equal(size.lengthCm, planterAcrossCm('large'));
  assert.equal(size.widthCm, planterAcrossCm('large'));
  assert.equal(size.volumeL, null);
  const bigger = containerSchema.parse({ ...stored, ...planterSides('large') });
  assert.equal(planterSizeOf(bigger), 'large');
  const deeper = containerSizeAfter(bigger, 'depth', '12in-24in', units);
  assert.equal(deeper.volumeL, null);
  const crop = CROP_CATALOGUE['lettuce'];
  assert.ok(plantsPerContainerFor({ container: bigger, crop, sharing: 1 }) > 1);
  assert.equal(plantsPerContainerFor({ container: stored, crop, sharing: 1 }), 1);
});
