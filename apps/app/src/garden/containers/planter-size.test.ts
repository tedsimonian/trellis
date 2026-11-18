import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  containerSchema,
  defaultUnitPreferences,
  planterAcrossCm,
  planterSides,
  planterSizeOf,
  type Container,
  type Planting,
} from '@trellis/domain';
import { plantCountFor, plantsPerContainerFor } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import type { WireSeededSeason } from '../../model/wire-season';
import type { ContainerPlan } from '../../model/onboarding-answers';
import {
  withContainerQuantity,
  withContainerSize,
  withContainerType,
} from '../../model/season-changes';
import { containerAsk, containerSizeAfter } from './container-model';
import { plansFor, plantRowsOf } from '../shortlist/recommend';
import { plantCountIn } from '../setup/space-from-answers';
import { NO_ANSWERS } from '../../model/onboarding-answers';

const THE_POT = { spaceId: 's1', containerId: 'c1' };

const units = defaultUnitPreferences('US');

function potPlan(size: ContainerPlan['planterSize'], slugs: readonly string[]): ContainerPlan {
  return {
    key: 'pot',
    slugs,
    kind: 'container',
    type: 'pot',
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
    assert.ok(medium >= small, `${slug} medium ${String(medium)} small ${String(small)}`);
    assert.ok(large > medium, `${slug} large ${String(large)} medium ${String(medium)}`);
  }
  assert.ok(countOf('medium', 'radish') > 1);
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
    ...planterSides('medium', 'pot'),
    quantity: 1,
  });
  const crop = CROP_CATALOGUE['radish'];
  assert.equal(
    plantCountIn(plan, crop, units),
    plantsPerContainerFor({ container: stored, crop, sharing: 1 }),
  );
});

void test('changing the size of a stored planter changes what it holds and its volume', () => {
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
  assert.equal(size.lengthCm, planterSides('large', 'pot').length_cm);
  assert.equal(size.widthCm, planterSides('large', 'pot').width_cm);
  const { length_cm: side } = planterSides('large', 'pot');
  assert.equal(size.volumeL, (side * side * 25) / 1000);
  const bigger = containerSchema.parse({ ...stored, ...planterSides('large', 'pot') });
  assert.equal(planterSizeOf(bigger), 'large');
  const deeper = containerSizeAfter(bigger, 'depth', '12in-24in', units);
  assert.equal(deeper.volumeL, (side * side * (deeper.depthCm ?? 0)) / 1000);
  const crop = CROP_CATALOGUE['lettuce'];
  assert.ok(plantsPerContainerFor({ container: bigger, crop, sharing: 1 }) > 1);
  assert.equal(plantsPerContainerFor({ container: stored, crop, sharing: 1 }), 1);
});

void test('a round planter holds what its circle holds, and a tray what its square holds', () => {
  const across = planterAcrossCm('medium');
  const pot = planterSides('medium', 'pot');
  assert.ok(Math.abs(pot.length_cm * pot.width_cm - (Math.PI * across * across) / 4) < across);
  assert.deepEqual(planterSides('medium', 'tray'), { length_cm: across, width_cm: across });
  const crop = CROP_CATALOGUE['lettuce'];
  const sized = (type: 'pot' | 'tray'): Container =>
    containerSchema.parse({
      id: 'c1',
      kind: 'container',
      type,
      label: 'Planter',
      depth_cm: 25,
      ...planterSides('medium', type),
      quantity: 1,
    });
  assert.equal(planterSizeOf(sized('pot')), 'medium');
  assert.equal(planterSizeOf(sized('tray')), 'medium');
  assert.ok(
    plantsPerContainerFor({ container: sized('pot'), crop, sharing: 1 }) <
      plantsPerContainerFor({ container: sized('tray'), crop, sharing: 1 }),
  );
});

void test('sizing a stored planter recounts the plants not yet sown in it', () => {
  const pot = containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 25,
    quantity: 1,
  });
  const planting = (id: string, status: Planting['status']): Planting =>
    ({ id, container_id: 'c1', crop_slug: 'radish', quantity: 1, status }) as unknown as Planting;
  const wire = {
    spaces: [
      {
        id: 's1',
        containers: [pot],
        plantings: [
          planting('p1', 'planned'),
          planting('p2', 'active'),
          planting('p3', 'harvested'),
        ],
      },
    ],
    crops: { radish: CROP_CATALOGUE['radish'] },
  } as unknown as WireSeededSeason;
  const size = containerSizeAfter(pot, 'planterSize', 'large', units);
  const [space] = withContainerSize(wire, THE_POT, size).spaces;
  assert.ok(space);
  const [planned, sown] = space.plantings;
  assert.ok(planned && sown);
  const room = plantsPerContainerFor({
    container: containerSchema.parse({ ...pot, ...planterSides('large', 'pot') }),
    crop: CROP_CATALOGUE['radish'],
    sharing: 2,
  });
  assert.ok(room > 1);
  assert.equal(planned.quantity, room);
  assert.equal(sown.quantity, 1);
});

void test('a size edit that leaves the room alone keeps a count the gardener set', () => {
  const pot = containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 25,
    ...planterSides('large', 'pot'),
    quantity: 1,
  });
  const planting = {
    id: 'p1',
    container_id: 'c1',
    crop_slug: 'radish',
    quantity: 3,
    status: 'planned',
  } as unknown as Planting;
  const wire = {
    spaces: [{ id: 's1', containers: [pot], plantings: [planting] }],
    crops: { radish: CROP_CATALOGUE['radish'] },
  } as unknown as WireSeededSeason;
  const size = containerSizeAfter(pot, 'depth', '12in-24in', units);
  const [space] = withContainerSize(wire, THE_POT, size).spaces;
  assert.equal(space?.containers[0]?.depth_cm === pot.depth_cm, false);
  assert.equal(space?.plantings[0]?.quantity, 3);
});

void test('raising a planter count recounts a count left at what fit, and keeps one the gardener changed', () => {
  const pot = containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 25,
    ...planterSides('large', 'pot'),
    quantity: 1,
  });
  const crop = CROP_CATALOGUE['radish'];
  const roomBefore = plantCountFor({ container: pot, crop, sharing: 1 });
  const roomAfter = plantCountFor({
    container: containerSchema.parse({ ...pot, quantity: 3 }),
    crop,
    sharing: 1,
  });
  assert.notEqual(roomAfter, roomBefore);
  const plannedWith = (quantity: number): WireSeededSeason =>
    ({
      spaces: [
        {
          id: 's1',
          containers: [pot],
          plantings: [
            { id: 'p1', container_id: 'c1', crop_slug: 'radish', quantity, status: 'planned' },
          ],
        },
      ],
      crops: { radish: crop },
    }) as unknown as WireSeededSeason;
  const countAfterRaising = (quantity: number): number | undefined =>
    withContainerQuantity(plannedWith(quantity), THE_POT, 3 as never).spaces[0]?.plantings[0]
      ?.quantity;
  assert.equal(countAfterRaising(roomBefore), roomAfter);
  const said = roomBefore - 1;
  assert.equal(countAfterRaising(said), said);
});

void test('a sized planter holds a volume so an unfilled one needs potting mix', () => {
  const pot = containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 25,
    quantity: 1,
  });
  const size = containerSizeAfter(pot, 'planterSize', 'large', units);
  const { length_cm, width_cm } = planterSides('large', 'pot');
  assert.equal(size.volumeL, (length_cm * width_cm * 25) / 1000);
});

void test('changing a planter between a pot and a tray keeps its size answer and redraws its sides', () => {
  const pot = containerSchema.parse({
    id: 'c1',
    kind: 'container',
    type: 'pot',
    label: 'Pot',
    depth_cm: 25,
    ...planterSides('large', 'pot'),
    quantity: 1,
  });
  const wire = {
    spaces: [{ id: 's1', containers: [pot], plantings: [] }],
    crops: {},
  } as unknown as WireSeededSeason;
  const tray = withContainerType(wire, THE_POT, 'tray').spaces[0]?.containers[0];
  assert.ok(tray);
  assert.equal(tray.type, 'tray');
  assert.equal(planterSizeOf(tray), 'large');
  assert.deepEqual(
    { length_cm: tray.length_cm, width_cm: tray.width_cm },
    planterSides('large', 'tray'),
  );
  assert.notEqual(tray.volume_l, pot.volume_l);
});
