import type { Result, SensorConnectAnswer, SensorConnectRequest } from '@trellis/domain';

import type { EcowittStation, StationRefusal } from './ecowitt-stations.js';

export type ConnectRefusal =
  | 'no_session'
  | 'not_set_up'
  | 'no_such_sensor'
  | 'keys_refused'
  | 'brand_unreachable'
  | 'the_engine_could_not_store_them';

export type ConnectOutcome =
  | { readonly kind: 'answered'; readonly answer: SensorConnectAnswer }
  | { readonly kind: 'refused'; readonly because: ConnectRefusal };

export interface OwnedSensor {
  readonly source: string;
  readonly vendor_ref: string | null;
}

export interface SensorConnectSteps {
  readonly readCaller: (token: string) => PromiseLike<Result<string, string>>;
  readonly listStations: (
    request: SensorConnectRequest,
  ) => PromiseLike<Result<readonly EcowittStation[], StationRefusal>>;
  readonly readOwnedSensor: (
    profileId: string,
    sensorId: string,
  ) => PromiseLike<Result<OwnedSensor | null, string>>;
  readonly readSealingKey: () => Result<Uint8Array, string>;
  readonly storeKeys: (
    sensorId: string,
    request: SensorConnectRequest,
    sealingKey: Uint8Array,
  ) => PromiseLike<Result<void, string>>;
}

function refused(because: ConnectRefusal): ConnectOutcome {
  return { kind: 'refused', because };
}

function isReachedBy(sensor: OwnedSensor, stations: readonly EcowittStation[]): boolean {
  return (
    sensor.source === 'ecowitt' &&
    sensor.vendor_ref !== null &&
    stations.some((station) => station.vendor_ref === sensor.vendor_ref)
  );
}

function refusalOf(
  sensor: Result<OwnedSensor | null, string>,
  stations: readonly EcowittStation[],
): ConnectRefusal | null {
  if (!sensor.ok) return 'the_engine_could_not_store_them';
  if (sensor.value === null) return 'no_such_sensor';
  return isReachedBy(sensor.value, stations) ? null : 'keys_refused';
}

async function storeForSensor(
  steps: SensorConnectSteps,
  caller: string,
  sensorId: string,
  request: SensorConnectRequest,
  stations: readonly EcowittStation[],
  sealingKey: Uint8Array,
): Promise<ConnectOutcome> {
  const refusal = refusalOf(await steps.readOwnedSensor(caller, sensorId), stations);
  if (refusal !== null) return refused(refusal);
  const stored = await steps.storeKeys(sensorId, request, sealingKey);
  return stored.ok
    ? { kind: 'answered', answer: { kind: 'connected' } }
    : refused('the_engine_could_not_store_them');
}

async function answerWith(
  steps: SensorConnectSteps,
  caller: string,
  request: SensorConnectRequest,
  stations: readonly EcowittStation[],
  sealingKey: Uint8Array,
): Promise<ConnectOutcome> {
  if (request.sensor_id === undefined) {
    return { kind: 'answered', answer: { kind: 'stations', stations: [...stations] } };
  }
  return storeForSensor(steps, caller, request.sensor_id, request, stations, sealingKey);
}

export async function connectSensor(
  steps: SensorConnectSteps,
  token: string,
  request: SensorConnectRequest,
): Promise<ConnectOutcome> {
  const caller = await steps.readCaller(token);
  if (!caller.ok) return refused('no_session');
  const sealingKey = steps.readSealingKey();
  if (!sealingKey.ok) return refused('not_set_up');
  const stations = await steps.listStations(request);
  if (!stations.ok) return refused(stations.error);
  return answerWith(steps, caller.value, request, stations.value, sealingKey.value);
}
