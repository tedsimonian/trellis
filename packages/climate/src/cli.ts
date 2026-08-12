import { argument, loadEnv, required } from '@trellis/config';

import { archiveSourceNote, climateNormalWindow, fetchArchive } from './archive.js';
import { deriveClimateCell } from './derive.js';
import { frostDatesAreUntrustworthy } from './frost-confidence.js';
import { writeClimateCell } from './store.js';

/**
 * Derives one climate cell from the reanalysis archive and writes it to `data/climate`.
 *
 * Nothing about the cell is typed in by hand. The zone, the frost bands and the
 * soil gate are all counted from the same temperature series, which is what
 * makes the result reproducible: run it again on the same window and the file
 * is byte for byte the same.
 *
 * Usage:
 *   pnpm climate:derive -- --latitude 44.98 --longitude -93.26 \
 *     --timezone America/Chicago --today 2026-08-07 [--zone 5a --zone-source phzm]
 */
const env = loadEnv();
const latitude = Number(required('latitude'));
const longitude = Number(required('longitude'));
const timezone = required('timezone');
// The clock is injected rather than read, everywhere, so a derivation can be
// reproduced years later against the same window. Plan section 16.2.
const today = new Date(`${required('today')}T00:00:00Z`);

const { startDate, endDate } = climateNormalWindow(today);
const request = {
  host: env.TRELLIS_ARCHIVE_HOST,
  latitude,
  longitude,
  timezone,
  startDate,
  endDate,
  timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
};

const days = await fetchArchive(request);
const zone = argument('zone');
const zoneSource = argument('zone-source');
const officialZone =
  zone !== undefined && (zoneSource === 'usda_phzm' || zoneSource === 'nrcan')
    ? ({ zone, source: zoneSource } as const)
    : undefined;

const cell = deriveClimateCell({
  latitude,
  longitude,
  days,
  officialZone,
  sourceNote: archiveSourceNote(request),
  computedAt: today.toISOString(),
});

const written = await writeClimateCell(cell);
console.log(`${String(days.length)} archive days over ${startDate} to ${endDate}.`);
console.log(
  `zone ${cell.hardiness_zone} (${cell.zone_source}), derived ${cell.derived_hardiness_zone ?? '-'}`,
);
console.log(
  `last spring frost p10/p50/p90 = ${String(cell.last_spring_frost.p10_day_of_year)}/` +
    `${String(cell.last_spring_frost.p50_day_of_year)}/${String(cell.last_spring_frost.p90_day_of_year)}`,
);
// The file records the measurement either way. This line says whether the
// product will plan against it as it stands, which is the thing an operator
// deriving a mountain coordinate needs to know at the moment they derive it.
if (frostDatesAreUntrustworthy(cell)) {
  console.log(
    'The derived and official hardiness figures disagree by more than a half-zone, so the ' +
      'terrain guard will pull the planting window in at both ends and warn the gardener. ' +
      'See docs/climate-validation.md.',
  );
}
console.log(`wrote ${written}`);
