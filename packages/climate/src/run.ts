import { parseArgs } from 'node:util';

import { loadEnv, requiredFlag } from '@trellis/config';

import { archiveSourceNote, climateNormalWindow, fetchArchive } from './archive.js';
import type { ClimateCell } from '@trellis/domain';
import { deriveClimateCell } from './derive.js';
import { frostDatesAreUntrustworthy } from './frost-confidence.js';
import { PLACE_OPTIONS, placeFromFlags } from './place.js';
import { writeClimateCell } from './store.js';

const SUCCESS = 0;

interface ZoneFlags {
  readonly zone?: string | undefined;
  readonly 'zone-source'?: string | undefined;
}

function officialZoneFrom({ zone, 'zone-source': zoneSource }: ZoneFlags) {
  if (zone === undefined) return undefined;
  return zoneSource === 'usda_phzm' || zoneSource === 'nrcan'
    ? ({ zone, source: zoneSource } as const)
    : undefined;
}

function reportCell(cell: ClimateCell): void {
  console.log(
    `zone ${cell.hardiness_zone} (${cell.zone_source}), derived ${cell.derived_hardiness_zone ?? '-'}`,
  );
  console.log(
    `last spring frost p10/p50/p90 = ${String(cell.last_spring_frost.p10_day_of_year)}/` +
      `${String(cell.last_spring_frost.p50_day_of_year)}/${String(cell.last_spring_frost.p90_day_of_year)}`,
  );
  if (!frostDatesAreUntrustworthy(cell)) return;
  console.log(
    'The derived and official hardiness figures disagree by more than a half-zone, so the ' +
      'terrain guard will pull the planting window in at both ends and warn the gardener. ' +
      'See decisions/0005.',
  );
}

export async function run(argv: readonly string[]): Promise<number> {
  const { values } = parseArgs({
    args: [...argv.slice(2)],
    options: {
      ...PLACE_OPTIONS,
      today: { type: 'string' },
      zone: { type: 'string' },
      'zone-source': { type: 'string' },
    },
  });
  const env = loadEnv();
  const place = placeFromFlags(values);
  const today = new Date(`${requiredFlag('today', values.today)}T00:00:00Z`);

  const { startDate, endDate } = climateNormalWindow(today);
  const request = {
    host: env.TRELLIS_ARCHIVE_HOST,
    ...place,
    startDate,
    endDate,
    timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
  };

  const days = await fetchArchive(request);
  const cell = deriveClimateCell({
    latitude: place.latitude,
    longitude: place.longitude,
    days,
    officialZone: officialZoneFrom(values),
    sourceNote: archiveSourceNote(request),
    computedAt: today.toISOString(),
  });

  const written = await writeClimateCell(cell);
  console.log(`${String(days.length)} archive days over ${startDate} to ${endDate}.`);
  reportCell(cell);
  console.log(`wrote ${written}`);
  return SUCCESS;
}
