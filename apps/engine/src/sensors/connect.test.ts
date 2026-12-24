import assert from 'node:assert/strict';
import { test } from 'node:test';

import { err, ok, type SensorConnectRequest } from '@trellis/domain';

import { connectSensor, type SensorConnectSteps } from './connect.js';

const TOKEN = 'session-token';
const PROFILE = '6f1b2c3d-0000-4000-8000-0000000000aa';
const SENSOR = '6f1b2c3d-0000-4000-8000-0000000000cc';
const KEY = new Uint8Array(32);

const FIND: SensorConnectRequest = {
  source: 'ecowitt',
  application_key: 'app-key',
  api_key: 'api-key',
};

const CONNECT: SensorConnectRequest = { ...FIND, sensor_id: SENSOR };

const STATION = { vendor_ref: 'station-1', name: 'Back yard' };

function stepsWhere(overrides: Partial<SensorConnectSteps>): SensorConnectSteps {
  return {
    readCaller: () => Promise.resolve(ok(PROFILE)),
    listStations: () => Promise.resolve(ok([STATION])),
    readOwnedSensor: () =>
      Promise.resolve(ok({ source: 'ecowitt', vendor_ref: STATION.vendor_ref })),
    readSealingKey: () => ok(KEY),
    storeKeys: () => Promise.resolve(ok(undefined)),
    ...overrides,
  };
}

void test('a signed-in gardener listing stations sees the stations those keys open', async () => {
  const outcome = await connectSensor(stepsWhere({}), TOKEN, FIND);
  assert.deepEqual(outcome, {
    kind: 'answered',
    answer: { kind: 'stations', stations: [STATION] },
  });
});

void test('a request with no session never lists stations', async () => {
  const outcome = await connectSensor(
    stepsWhere({ readCaller: () => Promise.resolve(err('no session')) }),
    TOKEN,
    FIND,
  );
  assert.deepEqual(outcome, { kind: 'refused', because: 'no_session' });
});

void test('keys that do not open the owned station are refused', async () => {
  const outcome = await connectSensor(
    stepsWhere({
      readOwnedSensor: () =>
        Promise.resolve(ok({ source: 'ecowitt', vendor_ref: 'other-station' })),
    }),
    TOKEN,
    CONNECT,
  );
  assert.deepEqual(outcome, { kind: 'refused', because: 'keys_refused' });
});

void test('keys that open the owned station are stored', async () => {
  const outcome = await connectSensor(stepsWhere({}), TOKEN, CONNECT);
  assert.deepEqual(outcome, { kind: 'answered', answer: { kind: 'connected' } });
});
