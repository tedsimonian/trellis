import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import type { EngineClient } from '../supabase.js';

import { readSensorRainDays } from './sensors.js';

const SPACE = '6f1b2c3d-0000-4000-8000-000000000001';
const LOCATION = '6f1b2c3d-0000-4000-8000-0000000000bb';
const TODAY = calendarDay('2027-07-10');

function clientHolding(
  held: Record<string, readonly unknown[]>,
  missing: readonly string[] = [],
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
        missing.includes(table)
          ? {
              message: `Could not find the table 'public.${table}' in the schema cache`,
              details: '',
              hint: '',
              code: 'PGRST205',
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
    clientHolding({ garden_spaces: [{ location_id: LOCATION }] }, ['sensor_days']),
    SPACE,
    TODAY,
  );
  assert.deepEqual(days, []);
});
