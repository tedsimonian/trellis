import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { GardenIdentities } from '../model/identities';
import {
  nameablePlantings,
  namingFor,
  type AccountSpace,
  type SpaceOfPlantings,
} from './planting-naming';

const lettuce = (id: string) => ({ id, container_id: 'phone-bed' });

const phoneSpace: SpaceOfPlantings<ReturnType<typeof lettuce>> = {
  id: 'phone-space',
  plantings: [lettuce('phone-lettuce-1'), lettuce('phone-lettuce-2')],
};

const accountRow = (id: string, deviceId: string | null) => ({
  id,
  container_id: 'account-bed',
  device_id: deviceId,
});

const minted = { space: 'account-space', containers: { 'phone-bed': 'account-bed' } };

function identities(containers: Readonly<Record<string, string>>): GardenIdentities {
  return { 'phone-space': { space: 'account-space', containers } };
}

void test('a plant whose container has no account id does not hold its answers', () => {
  const held: readonly AccountSpace[] = [{ id: 'account-space', plantings: [] }];
  const nameable = nameablePlantings([phoneSpace], identities({}), held);
  assert.equal(nameable.has('phone-lettuce-1'), false);
});

void test('plants beside account rows written before device ids do not hold their answers', () => {
  const held: readonly AccountSpace[] = [
    { id: 'account-space', plantings: [accountRow('row-1', null), accountRow('row-2', null)] },
  ];
  const nameable = nameablePlantings([phoneSpace], identities(minted.containers), held);
  assert.equal(nameable.has('phone-lettuce-1'), false);
  assert.equal(nameable.has('phone-lettuce-2'), false);
});

void test('a write whose reply was lost is linked, however far the plant has grown since', () => {
  const held: readonly AccountSpace[] = [
    { id: 'account-space', plantings: [accountRow('row-1', 'phone-lettuce-1')] },
  ];
  const sown = { ...lettuce('phone-lettuce-1'), status: 'active' };
  assert.deepEqual(namingFor(minted, sown, held, new Set()), { kind: 'linked', id: 'row-1' });
});

void test('a new plant is not linked to an old plant another phone wrote in its bed', () => {
  const held: readonly AccountSpace[] = [
    { id: 'account-space', plantings: [accountRow('row-1', 'old-phone-lettuce')] },
  ];
  const naming = namingFor(minted, lettuce('phone-lettuce-1'), held, new Set());
  assert.deepEqual(naming, { kind: 'absent' });
});
