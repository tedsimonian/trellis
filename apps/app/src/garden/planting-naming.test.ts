import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { GardenIdentities } from '../model/identities';
import {
  nameablePlantings,
  namingFor,
  type AccountSpace,
  type SpaceOfPlantings,
} from './planting-naming';

const lettuce = (id: string, status: 'active' | 'harvested' = 'active') => ({
  id,
  container_id: 'phone-bed',
  crop_slug: 'lettuce',
  status,
});

const phoneSpace: SpaceOfPlantings<ReturnType<typeof lettuce>> = {
  id: 'phone-space',
  plantings: [lettuce('phone-lettuce-1'), lettuce('phone-lettuce-2')],
};

const accountRow = (id: string) => ({
  id,
  container_id: 'account-bed',
  status: 'active',
  crops: { slug: 'lettuce' },
});

function identities(containers: Readonly<Record<string, string>>): GardenIdentities {
  return { 'phone-space': { space: 'account-space', containers } };
}

void test('a plant whose container has no account id does not hold its answers', () => {
  const held: readonly AccountSpace[] = [{ id: 'account-space', plantings: [] }];
  const nameable = nameablePlantings([phoneSpace], identities({}), held);
  assert.equal(nameable.has('phone-lettuce-1'), false);
});

void test('two alike plants against two alike account rows do not hold their answers', () => {
  const held: readonly AccountSpace[] = [
    { id: 'account-space', plantings: [accountRow('row-1'), accountRow('row-2')] },
  ];
  const nameable = nameablePlantings(
    [phoneSpace],
    identities({ 'phone-bed': 'account-bed' }),
    held,
  );
  assert.equal(nameable.has('phone-lettuce-1'), false);
  assert.equal(nameable.has('phone-lettuce-2'), false);
});

void test('a plant the account holds once, even ended, holds its answers until it is linked', () => {
  const held: readonly AccountSpace[] = [
    { id: 'account-space', plantings: [{ ...accountRow('row-1'), status: 'harvested' }] },
  ];
  const space = { id: 'phone-space', plantings: [lettuce('phone-lettuce-1', 'harvested')] };
  const nameable = nameablePlantings([space], identities({ 'phone-bed': 'account-bed' }), held);
  assert.equal(nameable.has('phone-lettuce-1'), true);
});

void test('a new plant is not linked to an ended plant the account holds in its bed', () => {
  const held: readonly AccountSpace[] = [
    { id: 'account-space', plantings: [{ ...accountRow('row-1'), status: 'harvested' }] },
  ];
  const minted = { space: 'account-space', containers: { 'phone-bed': 'account-bed' } };
  const naming = namingFor(minted, lettuce('phone-lettuce-1'), held, new Set());
  assert.deepEqual(naming, { kind: 'absent' });
});
