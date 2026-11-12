import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import type { EngineClient } from '../supabase.js';

import { readSensorRainDays } from './sensors.js';

const SPACE = '6f1b2c3d-0000-4000-8000-000000000001';
const LOCATION = '6f1b2c3d-0000-4000-8000-0000000000bb';
const TODAY = calendarDay('2027-07-10');

interface Failure {
  readonly table: string;
  readonly code: string;
}

function clientHolding(
  held: Record<string, readonly unknown[]>,
  failure: Failure | null = null,
): EngineClient {
  const builder = (data: readonly unknown[], error: unknown): unknown =>
    new Proxy(
      {},
      {
        get: (_target, key) =>
          key === 'then'
            ? (resolve: (value: unknown) => void) => {
                resolve({ data, error });
              }
            : () => builder(data, error),
      },
    );
  return {
    from: (table: string) =>
      builder(
        held[table] ?? [],
        failure?.table === table
          ? {
              message: `${table} failed`,
              details: '',
              hint: '',
              code: failure.code,
            }
          : null,
      ),
  } as unknown as EngineClient;
}

await test('two sensors on one day give the day with the better coverage', async () => {
  const days = await readSensorRainDays(
    clientHolding({
      garden_spaces: [{ location_id: LOCATION }],
      sensor_days: [
        { local_date: '2027-07-09', value: 3, coverage: 0.5 },
        { local_date: '2027-07-09', value: 12, coverage: 1 },
      ],
    }),
    SPACE,
    TODAY,
  );
  assert.deepEqual(days, [{ date: '2027-07-09', precipitation_mm: 12, coverage: 1 }]);
});

await test('two sensors with equal coverage on one day give the larger reading in either order', async () => {
  const readings = [
    { local_date: '2027-07-09', value: 12, coverage: 1 },
    { local_date: '2027-07-09', value: 3, coverage: 1 },
  ];
  for (const sensorDays of [readings, [...readings].reverse()]) {
    const days = await readSensorRainDays(
      clientHolding({ garden_spaces: [{ location_id: LOCATION }], sensor_days: sensorDays }),
      SPACE,
      TODAY,
    );
    assert.deepEqual(days, [{ date: '2027-07-09', precipitation_mm: 12, coverage: 1 }]);
  }
});

await test('a space that is gone has no sensor days', async () => {
  assert.deepEqual(await readSensorRainDays(clientHolding({}), SPACE, TODAY), []);
});

await test('a space with no sensors has no sensor days', async () => {
  const days = await readSensorRainDays(
    clientHolding({ garden_spaces: [{ location_id: LOCATION }], sensor_days: [] }),
    SPACE,
    TODAY,
  );
  assert.deepEqual(days, []);
});

await test('sensor tables the database does not have yet give no sensor days', async () => {
  const days = await readSensorRainDays(
    clientHolding(
      { garden_spaces: [{ location_id: LOCATION }] },
      { table: 'sensor_days', code: 'PGRST205' },
    ),
    SPACE,
    TODAY,
  );
  assert.deepEqual(days, []);
});

await test('any other sensor read failure stops the pass', async () => {
  await assert.rejects(
    readSensorRainDays(
      clientHolding(
        { garden_spaces: [{ location_id: LOCATION }] },
        { table: 'sensor_days', code: 'PGRST200' },
      ),
      SPACE,
      TODAY,
    ),
    /sensor_days/,
  );
});
