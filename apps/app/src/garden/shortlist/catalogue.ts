import type { CropRecord } from '@trellis/crop-schema/pure';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import type { CatalogueRow } from './shortlist';
import type { CatalogueFilter, CropStatus } from './verdicts';

export const CATALOGUE_CROPS: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** Looks up each slug in the catalogue; a slug the catalogue does not hold is left out. */
export function catalogueCropsFor(slugs: readonly string[]): ReadonlyMap<string, CropRecord> {
  return new Map(
    slugs.flatMap((slug) => {
      const crop = CROP_CATALOGUE[slug];
      return crop === undefined ? [] : [[slug, crop] as const];
    }),
  );
}

function matchesSearch(row: CatalogueRow, search: string): boolean {
  const wanted = search.trim().toLowerCase();
  if (wanted === '') return true;
  const names = `${row.crop.common_name} ${row.crop.scientific_name}`.toLowerCase();
  return names.includes(wanted);
}

function searchedCatalogue(rows: readonly CatalogueRow[], search: string): readonly CatalogueRow[] {
  return rows.filter((row) => matchesSearch(row, search));
}

export interface CatalogueNarrowing {
  readonly search: string;
  readonly filter: CatalogueFilter;
}

export function narrowedCatalogue(
  rows: readonly CatalogueRow[],
  narrowing: CatalogueNarrowing,
): readonly CatalogueRow[] {
  const searched = searchedCatalogue(rows, narrowing.search);
  if (narrowing.filter === 'everything') return searched;
  return searched.filter((row) => row.report.status === narrowing.filter);
}

export function catalogueCounts(
  rows: readonly CatalogueRow[],
  search: string,
): Readonly<Record<CatalogueFilter, number>> {
  const searched = searchedCatalogue(rows, search);
  const inStatus = (status: CropStatus): number =>
    searched.filter((row) => row.report.status === status).length;
  return {
    everything: searched.length,
    fits_here: inStatus('fits_here'),
    will_struggle: inStatus('will_struggle'),
    cannot_grow_here: inStatus('cannot_grow_here'),
  };
}
