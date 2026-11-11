import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarDay,
  containerSchema,
  planterSides,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { capacityFor } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { changeCountForm } from './change-count';
import type { Garden } from './garden';

const KALE = CROP_CATALOGUE['kale'];
const STANDING = 2;

const POT = containerSchema.parse({
  id: 'c1',
  kind: 'container',
  type: 'pot',
  label: 'Pot',
  depth_cm: 30,
  ...planterSides('large', 'pot'),
  quantity: 1,
});

const PLANTING = {
  id: 'p1',
  container_id: 'c1',
  crop_slug: 'kale',
  quantity: STANDING,
  status: 'active',
  started_on: calendarDay('2027-04-10'),
  jobs_done: [],
  supply_marks: [],
} as unknown as Planting;

const SPACE = {
  id: 's1',
  name: 'Balcony',
  containers: [POT],
  plantings: [PLANTING],
} as unknown as GardenSpace;

const GARDEN = { spaces: [SPACE], crops: new Map([['kale', KALE]]) } as unknown as Garden;

void test('over room, the change-count note names the total that fits, not the room left', () => {
  const fits = capacityFor({ container: POT, crop: KALE, sharing: 1 }).count;
  assert.ok(fits > STANDING);
  const note = changeCountForm(SPACE, GARDEN, 'p1', fits + 1)?.note?.sentence;
  assert.equal(note, `Only ${String(fits)} plants fit here. You can plant here anyway.`);
});
