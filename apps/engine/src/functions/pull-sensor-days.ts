import { readClock } from '../clock.js';
import { engineDependencies } from '../dependencies.js';
import { inngest } from '../inngest.js';
import {
  RAIN_QUANTITY,
  readEcowittSensors,
  readHeldRainDays,
  readSealedKeys,
  SENSOR_PULL_LOCAL_HOUR,
  sensorsDueAt,
  type PulledSensor,
} from '../read/sensors.js';
import { HOURLY_IN_UTC } from '../schedules.js';
import { ECOWITT_CALL_SPACING_MS, readRainHistory } from '../sensors/ecowitt.js';
import { daysStillWanted, pastDaysBefore, requestWindow, type PastDay } from '../sensors/pull.js';
import { foldRainDay } from '../sensors/rain-days.js';
import { openEcowittKeys, type EcowittKeys } from '../sensors/secret.js';
import type { EngineClient } from '../supabase.js';
import { markHeard, writeRainDays, type RainDayRow } from '../write/sensor-days.js';

async function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

interface PullSettings {
  readonly secretKey: string | undefined;
  readonly timeoutMs: number;
}

interface PulledDay {
  readonly row: RainDayRow | null;
  readonly lastHeard: Date | null;
}

function latestOf(times: readonly Date[]): Date | null {
  return times.reduce<Date | null>(
    (latest, time) => (latest === null || time > latest ? time : latest),
    null,
  );
}

async function pullDay(
  sensor: PulledSensor,
  day: PastDay,
  keys: EcowittKeys,
  timeoutMs: number,
): Promise<PulledDay> {
  const slots = await readRainHistory({
    keys,
    mac: sensor.mac,
    ...requestWindow(sensor.timeZone, day.window),
    timeoutMs,
  });
  const folded = foldRainDay(slots, day.window);
  return {
    lastHeard: latestOf(slots.map((slot) => slot.at)),
    row:
      folded === null
        ? null
        : { local_date: day.date, value: folded.rainMm, coverage: folded.coverage },
  };
}

async function foldWantedDays(
  sensor: PulledSensor,
  wanted: readonly PastDay[],
  keys: EcowittKeys,
  timeoutMs: number,
): Promise<{ readonly rows: readonly RainDayRow[]; readonly lastHeard: Date | null }> {
  const pulled: PulledDay[] = [];
  for (const day of wanted) {
    if (pulled.length > 0) await pause(ECOWITT_CALL_SPACING_MS);
    pulled.push(await pullDay(sensor, day, keys, timeoutMs));
  }
  return {
    rows: pulled.flatMap((day) => (day.row === null ? [] : [day.row])),
    lastHeard: latestOf(pulled.flatMap((day) => (day.lastHeard === null ? [] : [day.lastHeard]))),
  };
}

async function wantedDays(
  client: EngineClient,
  sensor: PulledSensor,
  at: Date,
): Promise<readonly PastDay[]> {
  const past = pastDaysBefore(sensor.timeZone, at);
  const oldest = past.at(-1);
  if (oldest === undefined) return [];
  return daysStillWanted(past, await readHeldRainDays(client, sensor.id, oldest.date));
}

async function pullSensor(
  client: EngineClient,
  sensor: PulledSensor,
  at: Date,
  settings: PullSettings,
): Promise<{ readonly sensorId: string; readonly wrote: number }> {
  const sealed = await readSealedKeys(client, sensor.id);
  if (sealed === null) throw new Error(`Sensor ${sensor.id} holds no keys.`);
  const keys = openEcowittKeys(sealed, settings.secretKey);
  const { rows, lastHeard } = await foldWantedDays(
    sensor,
    await wantedDays(client, sensor, at),
    keys,
    settings.timeoutMs,
  );
  await writeRainDays(client, sensor.id, rows);
  if (lastHeard !== null) await markHeard(client, sensor.id, lastHeard);
  return { sensorId: sensor.id, wrote: rows.length };
}

function failOnFailedSensors(failed: readonly string[], total: number): void {
  if (failed.length === 0) return;
  throw new Error(
    [
      `Sensors that failed this pull: ${failed.length} of ${total}. Every other sensor was done.`,
      ...failed,
    ].join('\n'),
  );
}

interface SensorPulled {
  readonly sensorId: string;
  readonly wrote: number;
}

async function pullEach(
  sensors: readonly PulledSensor[],
  pull: (sensor: PulledSensor) => Promise<SensorPulled>,
): Promise<{ readonly pulled: readonly SensorPulled[]; readonly failed: readonly string[] }> {
  const pulled: SensorPulled[] = [];
  const failed: string[] = [];
  for (const sensor of sensors) {
    try {
      pulled.push(await pull(sensor));
    } catch (error) {
      failed.push(`${sensor.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { pulled, failed };
}

export const pullSensorDays = inngest.createFunction(
  {
    id: 'pull-sensor-days',
    name: 'Pull the days a rain gauge measured',
    triggers: [{ cron: HOURLY_IN_UTC }],
  },
  async ({ step }) => {
    const at = await readClock(step);
    const { client, env, settings } = engineDependencies();

    const due = await step.run('sensors-due-now', async () =>
      sensorsDueAt(await readEcowittSensors(client), at, SENSOR_PULL_LOCAL_HOUR),
    );
    if (due.length === 0) return { at: at.toISOString(), sensors: 0 };

    const { pulled, failed } = await pullEach(due, (sensor) =>
      step.run(`pull-${sensor.id}`, () =>
        pullSensor(client, sensor, at, {
          secretKey: env.TRELLIS_SENSOR_SECRET_KEY,
          timeoutMs: settings.TRELLIS_REQUEST_TIMEOUT_MS,
        }),
      ),
    );
    failOnFailedSensors(failed, due.length);
    return { at: at.toISOString(), sensors: due.length, pulled, quantity: RAIN_QUANTITY };
  },
);
