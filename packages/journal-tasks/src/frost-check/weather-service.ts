import http from 'node:http';
import type { AddressInfo } from 'node:net';

const MILLISECONDS_PER_HOUR = 3_600_000;
const HOURS_PER_DAY = 24;
const MILLISECONDS_PER_DAY = MILLISECONDS_PER_HOUR * HOURS_PER_DAY;
const MILLISECONDS_PER_SECOND = 1000;
const LOCAL_MINUTE_LENGTH = 'YYYY-MM-DDTHH:MM'.length;
const LOCAL_DATE_LENGTH = 'YYYY-MM-DD'.length;
const DRY = 0;

export type NoReading = null;

export type HourlyTruth = (startOfHour: Date) => number | NoReading;

interface Asked {
  readonly params: URLSearchParams;
  readonly now: Date;
  readonly truth: HourlyTruth;
}

interface Span {
  readonly firstHour: number;
  readonly days: number;
  readonly offsetMs: number;
}

function offsetAt(timeZone: string, at: Date): number {
  const written = at.toLocaleString('sv-SE', { timeZone });
  const local = Date.parse(`${written.replace(' ', 'T')}Z`);
  return local - Math.floor(at.getTime() / MILLISECONDS_PER_SECOND) * MILLISECONDS_PER_SECOND;
}

/**
 * Finds the span a request covers. Open-Meteo holds one offset from UTC for the whole answer, the
 * offset in force when it is asked, so its days keep 24 hours through a clock change.
 */
function spanOf({ params, now }: Asked): Span {
  const offsetMs = offsetAt(params.get('timezone') ?? 'UTC', now);
  const localDay = Math.floor((now.getTime() + offsetMs) / MILLISECONDS_PER_DAY);
  const past = Number(params.get('past_days') ?? 0);
  return {
    firstHour: (localDay - past) * MILLISECONDS_PER_DAY - offsetMs,
    days: past + Number(params.get('forecast_days') ?? 1),
    offsetMs,
  };
}

function hoursOf({ firstHour, days }: Span): readonly Date[] {
  return Array.from(
    { length: days * HOURS_PER_DAY },
    (_, hour) => new Date(firstHour + hour * MILLISECONDS_PER_HOUR),
  );
}

function clockOf({ params }: Asked, { offsetMs }: Span) {
  const inSeconds = params.get('timeformat') === 'unixtime';
  return (at: Date, length: number): string | number =>
    inSeconds
      ? at.getTime() / MILLISECONDS_PER_SECOND
      : new Date(at.getTime() + offsetMs).toISOString().slice(0, length);
}

function dailyValue(variable: string, hours: readonly (number | null)[]): number | null {
  const answered = hours.filter((celsius) => celsius !== null);
  if (variable === 'temperature_2m_min')
    return answered.length === 0 ? null : Math.min(...answered);
  if (variable === 'temperature_2m_max')
    return answered.length === 0 ? null : Math.max(...answered);
  return DRY;
}

function namesFor(params: URLSearchParams, variable: string): readonly string[] {
  const models = params.get('models')?.split(',') ?? [];
  return models.length === 0 ? [variable] : models.map((model) => `${variable}_${model}`);
}

function series(
  asked: Asked,
  kind: 'hourly' | 'daily',
  valuesOf: (variable: string) => readonly (number | null)[],
): Record<string, readonly (number | null)[]> {
  const variables = asked.params.get(kind)?.split(',') ?? [];
  return Object.fromEntries(
    variables.flatMap((variable) =>
      namesFor(asked.params, variable).map((name) => [name, valuesOf(variable)]),
    ),
  );
}

function answerTo(asked: Asked): unknown {
  const { params, truth } = asked;
  const span = spanOf(asked);
  const hours = hoursOf(span);
  const written = clockOf(asked, span);
  const celsius = hours.map(truth);
  const daysStart = hours.filter((_, hour) => hour % HOURS_PER_DAY === 0);
  const inDay = (day: number) => celsius.slice(day * HOURS_PER_DAY, (day + 1) * HOURS_PER_DAY);
  const answer = {
    latitude: Number(params.get('latitude')),
    longitude: Number(params.get('longitude')),
    timezone: params.get('timezone') ?? 'UTC',
    utc_offset_seconds: span.offsetMs / MILLISECONDS_PER_SECOND,
  };
  const daily = {
    time: daysStart.map((at) => written(at, LOCAL_DATE_LENGTH)),
    ...series(asked, 'daily', (variable) =>
      daysStart.map((_, day) => dailyValue(variable, inDay(day))),
    ),
  };
  const hourly = {
    time: hours.map((at) => written(at, LOCAL_MINUTE_LENGTH)),
    ...series(asked, 'hourly', (variable) =>
      variable === 'temperature_2m' ? celsius : hours.map(() => DRY),
    ),
  };
  return {
    ...answer,
    ...(params.has('daily') ? { daily } : {}),
    ...(params.has('hourly') ? { hourly } : {}),
  };
}

/**
 * Runs `use` against a local service that answers as Open-Meteo does, with every daily and hourly
 * figure worked out from the same hours, so whichever the forecast reads it is told one truth.
 */
export async function withWeatherService<Result>(
  { now, truth }: { readonly now: Date; readonly truth: HourlyTruth },
  use: (host: string) => Promise<Result>,
): Promise<Result> {
  const server = http.createServer((request, response) => {
    const { searchParams: params } = new URL(request.url ?? '/', 'http://localhost');
    response
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify(answerTo({ params, now, truth })));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address() as AddressInfo;
    return await use(`http://127.0.0.1:${String(port)}`);
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
