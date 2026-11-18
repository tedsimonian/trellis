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
  resolveHostedProject,
  type TrellisEnv,
} from '@trellis/config';
import { readAllPages, send } from '@trellis/db/postgrest';
import { createSecretKeyClient, type SecretKeyClient } from '@trellis/db/secret-key-client';
import { z } from 'zod';

import { daysToFill, lacksADay, type CellDays, type DayToFill } from './backfill-steps.js';

const SUCCESS = 0;

const FAILURE = 1;

const TIMEZONE_FROM_COORDINATES = 'auto';

const PAUSE_BETWEEN_CELLS_MS = 2000;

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

async function readStoredCells(client: SecretKeyClient): Promise<StoredCell[]> {
  return readAllPages(
    'climate_cells',
    (from, to) =>
      client
        .from('climate_cells')
        .select(
          'cell_key,latitude,longitude,computed_at,warm_nights_doy,warm_soil_doy,warm_soil_never',
        )
        .order('cell_key')
        .range(from, to),
    storedCellSchema,
  );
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

async function fillIfStillEmpty(
  client: SecretKeyClient,
  cellKey: string,
  one: DayToFill,
): Promise<void> {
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
  client: SecretKeyClient,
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

async function openClient(expectedProjectRef: string | undefined): Promise<SecretKeyClient> {
  const project = resolveHostedProject(expectedProjectRef);
  await refuseAProjectThatIsGone(
    project.projectRef,
    `${REPOSITORY_ENV_FILE_NAMES.development} at the repository root`,
  );
  console.log(`Supabase project ${project.projectRef}\n  ${project.url}`);
  return createSecretKeyClient(project.url, project.secretKey);
}

/**
 * Backfills the cells one at a time with a pause between them, because Open-Meteo's free plan
 * limits a minute's requests and a thirty-year read counts as several.
 */
async function backfillEach(
  client: SecretKeyClient,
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
