import { err, ok, type Result } from '@trellis/domain';
import { z } from 'zod';

export interface EcowittKeys {
  readonly application_key: string;
  readonly api_key: string;
}

export interface EcowittStation {
  readonly vendor_ref: string;
  readonly name: string;
}

export type StationRefusal = 'keys_refused' | 'brand_unreachable';

// https://doc.ecowitt.net/web/#/apiv3en?page_id=17
const DEVICE_LIST_URL = 'https://api.ecowitt.net/api/v3/device/list';

const STATIONS_PER_REQUEST = '50';

const SUCCESS_CODE = 0;

const ILLEGAL_APPLICATION_KEY_CODE = 40010;

const ILLEGAL_API_KEY_CODE = 40011;

const KEY_REFUSAL_CODES: ReadonlySet<number> = new Set([
  ILLEGAL_APPLICATION_KEY_CODE,
  ILLEGAL_API_KEY_CODE,
]);

const STATION_NAME_CEILING = 80;

const envelopeSchema = z.object({ code: z.number(), data: z.unknown().optional() });

// A station's coordinates come back in this list, and the schema drops them.
const stationsSchema = z.object({
  list: z.array(z.object({ mac: z.string().min(1), name: z.string().optional() })),
});

function requestUrl(keys: EcowittKeys): string {
  const query = new URLSearchParams({
    application_key: keys.application_key,
    api_key: keys.api_key,
    limit: STATIONS_PER_REQUEST,
  });
  return `${DEVICE_LIST_URL}?${query.toString()}`;
}

function stationOf(row: z.infer<typeof stationsSchema>['list'][number]): EcowittStation {
  const name = row.name?.trim() ?? '';
  return {
    vendor_ref: row.mac,
    name: (name === '' ? row.mac : name).slice(0, STATION_NAME_CEILING),
  };
}

function refusalFor(code: number): StationRefusal {
  return KEY_REFUSAL_CODES.has(code) ? 'keys_refused' : 'brand_unreachable';
}

function stationsIn(body: unknown): Result<readonly EcowittStation[], StationRefusal> {
  const envelope = envelopeSchema.safeParse(body);
  if (!envelope.success) return err('brand_unreachable');
  if (envelope.data.code !== SUCCESS_CODE) return err(refusalFor(envelope.data.code));
  const stations = stationsSchema.safeParse(envelope.data.data);
  return stations.success ? ok(stations.data.list.map(stationOf)) : err('brand_unreachable');
}

async function bodyOf(keys: EcowittKeys, timeoutMs: number): Promise<unknown> {
  const response = await fetch(requestUrl(keys), { signal: AbortSignal.timeout(timeoutMs) });
  return response.json();
}

/**
 * Lists the stations the keys reach, and reads anything thrown as the brand being unreachable. The
 * keys sit in the request address and an error from `fetch` can carry it, so none is passed on.
 */
export async function listEcowittStations(
  keys: EcowittKeys,
  timeoutMs: number,
): Promise<Result<readonly EcowittStation[], StationRefusal>> {
  let body: unknown;
  try {
    body = await bodyOf(keys, timeoutMs);
  } catch {
    return err('brand_unreachable');
  }
  return stationsIn(body);
}
