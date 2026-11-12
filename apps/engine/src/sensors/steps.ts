import { Buffer } from 'node:buffer';
import { sensorSecretKeyOf, type TrellisEnv } from '@trellis/config';
import { err, ok, type Result, type SensorConnectRequest } from '@trellis/domain';
import { send } from '@trellis/db/postgrest';
import { z } from 'zod';

import { readCaller, reasonFor } from '../identity/steps.js';
import { readOne, type EngineClient } from '../supabase.js';

import type { SensorConnectSteps } from './connect.js';
import { listEcowittStations } from './ecowitt-stations.js';
import { SENSOR_SECRET_KEY_VERSION, sealSensorKeys } from './secret-box.js';

const sensorRowSchema = z.object({ source: z.string(), vendor_ref: z.string().nullable() });

// PostgREST takes a bytea as a hex string behind this prefix.
const BYTEA_PREFIX = '\\x';

const HEX = 'hex';

async function readOwnedSensor(
  client: EngineClient,
  profileId: string,
  sensorId: string,
): Promise<Result<z.infer<typeof sensorRowSchema> | null, string>> {
  try {
    const row = await readOne(
      'sensors',
      () =>
        client
          .from('sensors')
          .select('source, vendor_ref')
          .eq('id', sensorId)
          .eq('profile_id', profileId)
          .limit(1),
      sensorRowSchema,
    );
    return ok(row);
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

async function storeKeys(
  client: EngineClient,
  sensorId: string,
  request: SensorConnectRequest,
  sealingKey: Uint8Array,
): Promise<Result<void, string>> {
  try {
    const keys = JSON.stringify({
      application_key: request.application_key,
      api_key: request.api_key,
    });
    const box = sealSensorKeys(keys, sealingKey);
    await send('sensor_secrets', () =>
      client.from('sensor_secrets').upsert({
        sensor_id: sensorId,
        ciphertext: `${BYTEA_PREFIX}${Buffer.from(box).toString(HEX)}`,
        key_version: SENSOR_SECRET_KEY_VERSION,
      }),
    );
    return ok(undefined);
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

function readSealingKey(settings: TrellisEnv): Result<Uint8Array, string> {
  try {
    return ok(sensorSecretKeyOf(settings));
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

export function sensorConnectSteps(client: EngineClient, settings: TrellisEnv): SensorConnectSteps {
  return {
    readCaller: async (token) => readCaller(client, token),
    listStations: async (request) =>
      listEcowittStations(request, settings.TRELLIS_REQUEST_TIMEOUT_MS),
    readOwnedSensor: async (profileId, sensorId) => readOwnedSensor(client, profileId, sensorId),
    readSealingKey: () => readSealingKey(settings),
    storeKeys: async (sensorId, request, sealingKey) =>
      storeKeys(client, sensorId, request, sealingKey),
  };
}
