import { parseArgs } from 'node:util';

import {
  archiveSourceNote,
  climateNormalWindow,
  deriveClimateCell,
  fetchArchive,
} from '@trellis/climate';
import {
  loadEnv,
  refuseAProjectThatIsGone,
  REPOSITORY_ENV_FILE_NAMES,
  type TrellisEnv,
} from '@trellis/config';
import { resolvePublishTarget } from '@trellis/crop-publish';
import type { Database } from '@trellis/db/database';
import { send } from '@trellis/db/postgrest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import { daysToFill, lacksADay, type CellDays, type DayToFill } from './plan.js';

const SUCCESS = 0;

const FAILURE = 1;

// A stored cell does not keep the timezone its first gardener's place carried, so the archive is asked to name it from the coordinates.
const TIMEZONE_FROM_COORDINATES = 'auto';

// Open-Meteo's free plan limits a minute's requests, and a thirty-year read counts for several.
const PAUSE_BETWEEN_CELLS_MS = 2000;

// A thousand rows is PostgREST's ceiling on a Supabase project, so a request for more silently returns a thousand.
const POSTGREST_MAX_ROWS = 1000;

type Client = SupabaseClient<Database>;

const storedCellSchema = z.object({
  cell_key: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  computed_at: z.string().min(1),
  warm_nights_doy: z.number().int().nullable(),
  warm_soil_doy: z.number().int().nullable(),
  warm_soil_never: z.boolean().nullable(),
});
type StoredCell = z.infer<typeof storedCellSchema>;

async function readStoredCells(client: Client): Promise<StoredCell[]> {
  const cells: StoredCell[] = [];
  for (let first = 0; ; first += POSTGREST_MAX_ROWS) {
    const { data } = await send('climate_cells', () =>
      client
        .from('climate_cells')
        .select(
          'cell_key,latitude,longitude,computed_at,warm_nights_doy,warm_soil_doy,warm_soil_never',
        )
        .order('cell_key')
        .range(first, first + POSTGREST_MAX_ROWS - 1),
    );
    const page = z.array(storedCellSchema).parse(data);
    cells.push(...page);
    if (page.length < POSTGREST_MAX_ROWS) return cells;
  }
}

async function derivedDays(cell: StoredCell, env: TrellisEnv): Promise<CellDays> {
  const { startDate, endDate } = climateNormalWindow(new Date(cell.computed_at));
  const request = {
    host: env.TRELLIS_ARCHIVE_HOST,
    latitude: cell.latitude,
    longitude: cell.longitude,
    timezone: TIMEZONE_FROM_COORDINATES,
    startDate,
    endDate,
    timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
  };
  const derived = deriveClimateCell({
    latitude: cell.latitude,
    longitude: cell.longitude,
    days: await fetchArchive(request),
    sourceNote: archiveSourceNote(request),
    computedAt: cell.computed_at,
  });
  return {
    warm_nights_doy: derived.warm_nights_day_of_year,
    warm_soil_doy: derived.warm_soil_day_of_year,
    warm_soil_never: derived.warm_soil_never,
  };
}

// The filter on a null field is what keeps a day another write stored in the meantime.
async function fillIfStillEmpty(client: Client, cellKey: string, one: DayToFill): Promise<void> {
  const cell = client.from('climate_cells');
  await send('climate_cells', () =>
    one.kind === 'warm_nights'
      ? cell
          .update({ warm_nights_doy: one.day })
          .eq('cell_key', cellKey)
          .is('warm_nights_doy', null)
      : cell
          .update({ warm_soil_doy: one.day, warm_soil_never: one.never })
          .eq('cell_key', cellKey)
          .is('warm_soil_never', null),
  );
}

async function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function describeOne(one: DayToFill): string {
  if (one.kind === 'warm_nights') return `warm_nights_doy = ${String(one.day)}`;
  return one.never ? 'warm_soil_never' : `warm_soil_doy = ${String(one.day)}`;
}

function describe(fills: readonly DayToFill[]): string {
  return fills.length === 0 ? 'nothing to fill' : fills.map(describeOne).join(', ');
}

async function backfillCell(
  client: Client,
  cell: StoredCell,
  env: TrellisEnv,
  dryRun: boolean,
): Promise<void> {
  const fills = daysToFill(cell, await derivedDays(cell, env));
  if (!dryRun) {
    for (const one of fills) await fillIfStillEmpty(client, cell.cell_key, one);
  }
  console.log(`  ${cell.cell_key.padEnd(16)}${describe(fills)}`);
}

async function openClient(expectedProjectRef: string | undefined): Promise<Client> {
  const target = resolvePublishTarget(expectedProjectRef);
  await refuseAProjectThatIsGone(
    target.projectRef,
    `${REPOSITORY_ENV_FILE_NAMES.development} at the repository root`,
  );
  console.log(`Supabase project ${target.projectRef}\n  ${target.url}`);
  return createClient<Database>(target.url, target.secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Backfills the cells one at a time with a pause between them, because Open-Meteo's free plan
 * limits a minute's requests and a thirty-year read counts as several.
 */
async function backfillEach(
  client: Client,
  cells: readonly StoredCell[],
  dryRun: boolean,
): Promise<readonly string[]> {
  const env = loadEnv();
  const failed: string[] = [];
  for (const cell of cells) {
    try {
      await backfillCell(client, cell, env, dryRun);
    } catch (cause) {
      failed.push(cell.cell_key);
      console.error(`  ${cell.cell_key.padEnd(16)}FAILED: ${(cause as Error).message}`);
    }
    await pause(PAUSE_BETWEEN_CELLS_MS);
  }
  return failed;
}

export async function run(argv: readonly string[]): Promise<number> {
  const { values } = parseArgs({
    args: [...argv.slice(2)],
    options: { 'expect-project-ref': { type: 'string' }, 'dry-run': { type: 'boolean' } },
  });
  const dryRun = values['dry-run'] ?? false;
  const client = await openClient(values['expect-project-ref']);
  const wanting = (await readStoredCells(client)).filter(lacksADay);
  console.log(`\n${String(wanting.length)} stored climate cell(s) lack a day.`);

  const failed = await backfillEach(client, wanting, dryRun);
  if (failed.length > 0) {
    console.error(`\n${String(failed.length)} cell(s) failed. Run it again: a filled day is kept.`);
    return FAILURE;
  }
  console.log(dryRun ? '\n--dry-run, so nothing was written.' : '\nDone.');
  return SUCCESS;
}
