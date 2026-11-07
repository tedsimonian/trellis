import { argument, loadEnv, required } from '@trellis/config';

import { archiveSourceNote, climateNormalWindow, fetchArchive } from './archive.js';
import type { ClimateCell } from '@trellis/domain';
import { deriveClimateCell } from './derive.js';
import { frostDatesAreUntrustworthy } from './frost-confidence.js';
import { placeFromArguments } from './place.js';
import { writeClimateCell } from './store.js';

const SUCCESS = 0;

function officialZoneFromArguments() {
  const zone = argument('zone');
  const zoneSource = argument('zone-source');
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

export async function run(): Promise<number> {
  const env = loadEnv();
  const place = placeFromArguments();
  const today = new Date(`${required('today')}T00:00:00Z`);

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
    officialZone: officialZoneFromArguments(),
    sourceNote: archiveSourceNote(request),
    computedAt: today.toISOString(),
  });

  const written = await writeClimateCell(cell);
  console.log(`${String(days.length)} archive days over ${startDate} to ${endDate}.`);
  reportCell(cell);
  console.log(`wrote ${written}`);
  return SUCCESS;
}
