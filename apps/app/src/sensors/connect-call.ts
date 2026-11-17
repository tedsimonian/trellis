import {
  SENSOR_CONNECT_METHOD,
  SENSOR_CONNECT_ROUTE,
  sensorConnectAnswerSchema,
  type SensorConnectAnswer,
} from '@trellis/domain';

import { supabase } from '../backend/supabase';
import { env } from '../device/env';
import { WRITE_TIMEOUT_MS } from '../garden/writes/write-timeout';

import { NO_ENGINE_ADDRESS, NOT_SIGNED_IN, THE_ENGINE_DID_NOT_ANSWER } from './copy';

const TRAILING_SLASHES = /\/+$/u;

export interface EcowittKeys {
  readonly application_key: string;
  readonly api_key: string;
}

export interface Station {
  readonly vendor_ref: string;
  readonly name: string;
}

export type FoundStations =
  | { readonly kind: 'found'; readonly stations: readonly Station[] }
  | { readonly kind: 'refused'; readonly reason: string };

export type Stored =
  { readonly kind: 'stored' } | { readonly kind: 'refused'; readonly reason: string };

// A gateway can answer HTML where JSON was expected, so a parse failure is an answer and not an exception.
function answerIn(body: string): SensorConnectAnswer | null {
  try {
    const answer = sensorConnectAnswerSchema.safeParse(JSON.parse(body));
    return answer.success ? answer.data : null;
  } catch {
    return null;
  }
}

interface Credentials {
  readonly engine: string;
  readonly token: string;
}

async function credentials(): Promise<Credentials | string> {
  const engine = env.EXPO_PUBLIC_ENGINE_URL;
  if (engine === undefined) return NO_ENGINE_ADDRESS;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token === undefined ? NOT_SIGNED_IN : { engine, token };
}

/**
 * Joins the write timeout and a cancel into one signal by hand, because `AbortSignal.any` is not in
 * every runtime this app ships on.
 */
function stopsOnTimeoutOrCancel(cancel: AbortSignal | undefined): AbortSignal {
  const stop = new AbortController();
  const abort = (): void => {
    stop.abort();
  };
  AbortSignal.timeout(WRITE_TIMEOUT_MS).addEventListener('abort', abort);
  cancel?.addEventListener('abort', abort);
  return stop.signal;
}

async function ask(
  keys: EcowittKeys,
  sensorId: string | null,
  cancel?: AbortSignal,
): Promise<SensorConnectAnswer> {
  const held = await credentials();
  if (typeof held === 'string') return { kind: 'refused', reason: held };
  const response = await fetch(
    `${held.engine.replace(TRAILING_SLASHES, '')}${SENSOR_CONNECT_ROUTE}`,
    {
      method: SENSOR_CONNECT_METHOD,
      headers: { authorization: `Bearer ${held.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        source: 'ecowitt',
        ...keys,
        ...(sensorId === null ? {} : { sensor_id: sensorId }),
      }),
      signal: stopsOnTimeoutOrCancel(cancel),
    },
  );
  return answerIn(await response.text()) ?? { kind: 'refused', reason: THE_ENGINE_DID_NOT_ANSWER };
}

export async function findStations(
  keys: EcowittKeys,
  cancel?: AbortSignal,
): Promise<FoundStations> {
  const answer = await ask(keys, null, cancel);
  if (answer.kind === 'stations') return { kind: 'found', stations: answer.stations };
  return {
    kind: 'refused',
    reason: answer.kind === 'refused' ? answer.reason : THE_ENGINE_DID_NOT_ANSWER,
  };
}

export async function storeKeys(keys: EcowittKeys, sensorId: string): Promise<Stored> {
  const answer = await ask(keys, sensorId);
  if (answer.kind === 'connected') return { kind: 'stored' };
  return {
    kind: 'refused',
    reason: answer.kind === 'refused' ? answer.reason : THE_ENGINE_DID_NOT_ANSWER,
  };
}
