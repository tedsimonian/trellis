import { loadEnv } from '@trellis/config';
import {
  archiveSourceNote,
  climateNormalWindow,
  deriveClimateCell,
  fetchArchive,
} from '@trellis/climate';
import type { ClimateCell } from '@trellis/domain';

import { climateCellKey } from '@trellis/climate/pure';

const ARCHIVE_TIMEOUT_MS = 20_000;

export interface ClimateQuery {
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly at: Date;
}

export type ClimateLookup = (query: ClimateQuery) => Promise<ClimateCell>;

const cells = new Map<string, ClimateCell>();

export async function climateCellFor(query: ClimateQuery): Promise<ClimateCell> {
  const key = climateCellKey(query.latitude, query.longitude);
  const held = cells.get(key);
  if (held !== undefined) return held;
  const cell = await derivePlaceClimate(query);
  cells.set(key, cell);
  return cell;
}

async function derivePlaceClimate(query: ClimateQuery): Promise<ClimateCell> {
  const env = loadEnv();
  const window = climateNormalWindow(query.at);
  const request = {
    host: env.TRELLIS_ARCHIVE_HOST,
    latitude: query.latitude,
    longitude: query.longitude,
    timezone: query.timezone,
    startDate: window.startDate,
    endDate: window.endDate,
    timeoutMs: ARCHIVE_TIMEOUT_MS,
  };
  const days = await fetchArchive(request);
  return deriveClimateCell({
    latitude: query.latitude,
    longitude: query.longitude,
    days,
    sourceNote: archiveSourceNote(request),
    computedAt: query.at.toISOString(),
  });
}

export function gardenerClimate(cell: ClimateCell) {
  return {
    cell_key: cell.cell_key,
    growing_season_days: cell.growing_season_days,
    mean_annual_extreme_min_c: cell.mean_annual_extreme_min_c,
    hardiness_zone: cell.hardiness_zone,
  };
}
