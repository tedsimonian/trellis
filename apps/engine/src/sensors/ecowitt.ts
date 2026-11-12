import { z } from 'zod';

import type { RainTotalSlot } from './rain-days.js';
import type { EcowittKeys } from './secret.js';

const ECOWITT_HOST = 'https://api.ecowitt.net';
const HISTORY_PATH = '/api/v3/device/history';
const SUCCESS_CODE = 0;
const FIVE_MINUTE_CYCLE = '5min';
const RAIN_CALLBACK = 'rainfall';
const MILLIMETRES_UNIT_ID = '12';
const MILLIMETRES = 'mm';
const MILLISECONDS_PER_SECOND = 1000;

// Ecowitt allows one call a second to an API key. https://doc.ecowitt.net/web/#/apiv3en?page_id=1
export const ECOWITT_CALL_SPACING_MS = 1100;

const historySchema = z.object({
  code: z.number(),
  msg: z.string(),
  data: z.unknown(),
});

const nothingSchema = z.tuple([]).transform(() => null);

const yearlyRainSchema = z.object({
  unit: z.string(),
  list: z.union([nothingSchema, z.record(z.string(), z.union([z.string(), z.number()]))]),
});

const rainHistoryDataSchema = z.union([
  nothingSchema,
  z.object({
    rainfall: z.union([nothingSchema, z.object({ yearly: yearlyRainSchema })]).optional(),
  }),
]);

export interface RainHistoryRequest {
  readonly keys: EcowittKeys;
  readonly mac: string;
  readonly from: string;
  readonly to: string;
  readonly timeoutMs: number;
}

export type FetchLike = (url: string, init: { signal: AbortSignal }) => Promise<Response>;

function historyUrl(request: RainHistoryRequest): string {
  const url = new URL(HISTORY_PATH, ECOWITT_HOST);
  url.searchParams.set('application_key', request.keys.application_key);
  url.searchParams.set('api_key', request.keys.api_key);
  url.searchParams.set('mac', request.mac);
  url.searchParams.set('start_date', request.from);
  url.searchParams.set('end_date', request.to);
  url.searchParams.set('cycle_type', FIVE_MINUTE_CYCLE);
  url.searchParams.set('call_back', RAIN_CALLBACK);
  url.searchParams.set('rain_unitid', MILLIMETRES_UNIT_ID);
  return url.toString();
}

type YearlyRain = z.infer<typeof yearlyRainSchema>;

function yearlyRainOf(data: unknown): YearlyRain | null {
  return rainHistoryDataSchema.parse(data)?.rainfall?.yearly ?? null;
}

function rainSlotsFrom(data: unknown): readonly RainTotalSlot[] {
  const yearly = yearlyRainOf(data);
  if (yearly === null || yearly.list === null) return [];
  if (yearly.unit !== MILLIMETRES)
    throw new Error(`Ecowitt answered in ${yearly.unit} and the request asked for ${MILLIMETRES}.`);
  return Object.entries(yearly.list).map(([seconds, total]) => ({
    at: new Date(Number(seconds) * MILLISECONDS_PER_SECOND),
    totalMm: typeof total === 'number' ? total : Number.parseFloat(total),
  }));
}

// The error names the status and Ecowitt's own message and never the URL, which carries the gardener's keys.
export async function readRainHistory(
  request: RainHistoryRequest,
  fetchUrl: FetchLike = fetch,
): Promise<readonly RainTotalSlot[]> {
  const response = await fetchUrl(historyUrl(request), {
    signal: AbortSignal.timeout(request.timeoutMs),
  });
  if (!response.ok) throw new Error(`Ecowitt answered HTTP ${response.status}.`);
  const body = historySchema.parse(await response.json());
  if (body.code !== SUCCESS_CODE)
    throw new Error(`Ecowitt refused the request: ${body.code} ${body.msg}.`);
  return rainSlotsFrom(body.data);
}
