import { Buffer } from 'node:buffer';
import type { IncomingMessage, ServerResponse } from 'node:http';

import {
  SENSOR_CONNECT_METHOD,
  sensorConnectRequestSchema,
  type SensorConnectAnswer,
  type SensorConnectRequest,
} from '@trellis/domain';

import { engineDependencies } from '../dependencies.js';

import { connectSensor, type ConnectRefusal } from './connect.js';
import { sensorConnectSteps } from './steps.js';

const { client, settings } = engineDependencies();

const steps = sensorConnectSteps(client, settings);

const OK = 200;

const NOT_A_REQUEST = 400;

const NO_SESSION = 401;

const NO_SUCH_SENSOR = 404;

const WRONG_METHOD = 405;

const TOO_LARGE = 413;

const KEYS_REFUSED = 422;

const COULD_NOT_STORE = 500;

const THE_BRAND_IS_UNREACHABLE = 502;

const NOT_SET_UP = 503;

// Two keys of at most 128 characters, the source and a sensor id fit in a fraction of this.
const BODY_CEILING_BYTES = 4096;

const STATUS_BY_REFUSAL: Record<ConnectRefusal, number> = {
  no_session: NO_SESSION,
  not_set_up: NOT_SET_UP,
  no_such_sensor: NO_SUCH_SENSOR,
  keys_refused: KEYS_REFUSED,
  brand_unreachable: THE_BRAND_IS_UNREACHABLE,
  the_engine_could_not_store_them: COULD_NOT_STORE,
};

const KEYS_REFUSED_WHEN_FINDING = "Ecowitt didn't accept those keys. Check both and try again.";

const REASON_BY_REFUSAL: Record<ConnectRefusal, string> = {
  no_session: 'Sign in to connect a sensor.',
  not_set_up: "I can't connect sensors right now. Try again later.",
  no_such_sensor: "I can't find that sensor.",
  keys_refused: "Ecowitt didn't accept those keys for that station. Check both keys and try again.",
  brand_unreachable: "I couldn't reach Ecowitt. Try again in a minute.",
  the_engine_could_not_store_them: "I couldn't save those keys. Try again.",
};

const NOT_A_CONNECTION = `This route answers ${SENSOR_CONNECT_METHOD} and nothing else.`;

const NOT_A_SENSOR_REQUEST = "That wasn't a sensor connection request.";

const BODY_IS_TOO_LARGE = 'That request is too large.';

const BEARER = /^Bearer (.+)$/i;

const BODY_ENCODING = 'utf8';

function tokenIn(header: string | undefined): string | null {
  return BEARER.exec(header ?? '')?.[1] ?? null;
}

function answer(response: ServerResponse, status: number, body: SensorConnectAnswer): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

function refuse(response: ServerResponse, status: number, reason: string): void {
  answer(response, status, { kind: 'refused', reason });
}

// `null` is a body past the ceiling.
async function bodyWithinCeiling(request: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request) {
    const part = Buffer.from(chunk as Uint8Array);
    length += part.length;
    if (length > BODY_CEILING_BYTES) return null;
    chunks.push(part);
  }
  return Buffer.concat(chunks).toString(BODY_ENCODING);
}

function requestIn(body: string): SensorConnectRequest | null {
  try {
    const parsed = sensorConnectRequestSchema.safeParse(JSON.parse(body));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

type ReadConnection =
  | { readonly kind: 'read'; readonly token: string; readonly connection: SensorConnectRequest }
  | { readonly kind: 'refused'; readonly status: number; readonly reason: string };

async function connectionIn(request: IncomingMessage): Promise<ReadConnection> {
  const token = tokenIn(request.headers.authorization);
  if (token === null) {
    return { kind: 'refused', status: NO_SESSION, reason: REASON_BY_REFUSAL.no_session };
  }
  const body = await bodyWithinCeiling(request);
  if (body === null) return { kind: 'refused', status: TOO_LARGE, reason: BODY_IS_TOO_LARGE };
  const connection = requestIn(body);
  return connection === null
    ? { kind: 'refused', status: NOT_A_REQUEST, reason: NOT_A_SENSOR_REQUEST }
    : { kind: 'read', token, connection };
}

function reasonFor(because: ConnectRefusal, connection: SensorConnectRequest): string {
  const finding = connection.sensor_id === undefined;
  return finding && because === 'keys_refused'
    ? KEYS_REFUSED_WHEN_FINDING
    : REASON_BY_REFUSAL[because];
}

async function sensorConnectRoute(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  if (request.method !== SENSOR_CONNECT_METHOD) {
    response.setHeader('allow', SENSOR_CONNECT_METHOD);
    refuse(response, WRONG_METHOD, NOT_A_CONNECTION);
    return;
  }
  const read = await connectionIn(request);
  if (read.kind === 'refused') {
    refuse(response, read.status, read.reason);
    return;
  }
  const outcome = await connectSensor(steps, read.token, read.connection);
  if (outcome.kind === 'answered') {
    answer(response, OK, outcome.answer);
    return;
  }
  refuse(response, STATUS_BY_REFUSAL[outcome.because], reasonFor(outcome.because, read.connection));
}

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  try {
    await sensorConnectRoute(request, response);
  } catch {
    refuse(response, COULD_NOT_STORE, REASON_BY_REFUSAL.the_engine_could_not_store_them);
  }
}
