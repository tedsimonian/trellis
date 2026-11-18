import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AccountIds } from '../model/account-id-ledger';
import {
  nameablePlantings,
  nameableSpaces,
  namingFor,
  owedPlantings,
  type AccountSpace,
  type AccountView,
  type SpaceOfPlantings,
} from './account-naming';
import type { AccountPlantingRow, AccountSpaceRow } from '../backend/stored-garden';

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

function accountIdsWith(containers: Readonly<Record<string, string>>): AccountIds {
  return { 'phone-space': { space: 'account-space', containers } };
}

const bed = (id: string) => ({
  id,
  name: 'Raised bed',
  exposure: 'outdoor' as const,
  placement: 'backyard' as const,
  containers: [],
});

const accountBed = (id: string): AccountSpaceRow => ({
  ...bed(id),
  device_id: null,
  locations: { id: 'place', climate_cell_key: 'cell' },
  plantings: [],
});

const accountSpaceWith = (plantings: readonly AccountPlantingRow[]): AccountSpaceRow => ({
  ...accountBed('account-space'),
  plantings: [...plantings],
});

function accountView(accountIds: AccountIds, accountRows: readonly AccountSpaceRow[]): AccountView {
  return { accountIds, accountRows, names: {}, cellKey: 'cell' };
}

void test('a plant whose container has no account id does not hold its answers', () => {
  const accountRows = [accountSpaceWith([])];
  const nameable = nameablePlantings([phoneSpace], accountView(accountIdsWith({}), accountRows));
  assert.equal(nameable.has('phone-lettuce-1'), false);
});

void test('plants beside account rows written before device ids do not hold their answers', () => {
  const accountRows = [accountSpaceWith([accountRow('row-1', null), accountRow('row-2', null)])];
  const nameable = nameablePlantings(
    [phoneSpace],
    accountView(accountIdsWith(minted.containers), accountRows),
  );
  assert.equal(nameable.has('phone-lettuce-1'), false);
  assert.equal(nameable.has('phone-lettuce-2'), false);
});

void test('a write whose reply was lost is linked, however far the plant has grown since', () => {
  const accountSpaces: readonly AccountSpace[] = [
    { id: 'account-space', plantings: [accountRow('row-1', 'phone-lettuce-1')] },
  ];
  const sown = { ...lettuce('phone-lettuce-1'), status: 'active' };
  assert.deepEqual(namingFor(minted, sown, accountSpaces, new Set()), {
    kind: 'linked',
    id: 'row-1',
  });
});

void test('a new plant is not linked to an old plant another phone wrote in its bed', () => {
  const accountSpaces: readonly AccountSpace[] = [
    { id: 'account-space', plantings: [accountRow('row-1', 'old-phone-lettuce')] },
  ];
  const naming = namingFor(minted, lettuce('phone-lettuce-1'), accountSpaces, new Set());
  assert.deepEqual(naming, { kind: 'absent' });
});

void test('a plant whose bed the account has archived does not hold its answers', () => {
  const nameable = nameablePlantings(
    [phoneSpace],
    accountView(accountIdsWith(minted.containers), []),
  );
  assert.equal(nameable.has('phone-lettuce-1'), false);
});

void test('a plant does not hold its answers while the phone has no measured cell', () => {
  const accountRows = [accountSpaceWith([])];
  const nameable = nameablePlantings([phoneSpace], {
    ...accountView(accountIdsWith(minted.containers), accountRows),
    cellKey: null,
  });
  assert.equal(nameable.has('phone-lettuce-1'), false);
});

void test('a plant moved to another space is not written to the account a second time', () => {
  const windowsill: SpaceOfPlantings<ReturnType<typeof lettuce>> = {
    id: 'phone-windowsill',
    plantings: [{ id: 'phone-lettuce-1', container_id: 'phone-pot' }],
  };
  const accountIds: AccountIds = {
    'phone-space': { ...minted, plantings: { 'phone-lettuce-1': 'row-1' } },
    'phone-windowsill': { space: 'account-windowsill', containers: { 'phone-pot': 'account-pot' } },
  };
  assert.deepEqual(owedPlantings([windowsill], accountIds), []);
});

void test('a bed the account has never seen holds its answers until catch-up writes it', () => {
  const nameable = nameableSpaces([bed('phone-bed-1')], accountView({}, []));
  assert.equal(nameable.has('phone-bed-1'), true);
});

void test('two alike beds on the phone do not hold their answers', () => {
  const nameable = nameableSpaces([bed('phone-bed-1'), bed('phone-bed-2')], accountView({}, []));
  assert.equal(nameable.has('phone-bed-1'), false);
  assert.equal(nameable.has('phone-bed-2'), false);
});

void test('a bed the account holds two alike rows for does not hold its answers', () => {
  const accountRows = [accountBed('row-1'), accountBed('row-2')];
  const nameable = nameableSpaces([bed('phone-bed-1')], accountView({}, accountRows));
  assert.equal(nameable.has('phone-bed-1'), false);
});
