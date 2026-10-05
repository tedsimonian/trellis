import type { CatalogueRow } from './shortlist';
import type { CatalogueFilter, CropStatus } from './verdicts';

function searchedFor(search: string): string {
  return search.trim().toLowerCase();
}

function matchesSearch(row: CatalogueRow, search: string): boolean {
  const wanted = searchedFor(search);
  if (wanted === '') return true;
  const regional = Object.values(row.crop.regional_names ?? {});
  const names = [row.crop.common_name, ...regional, row.crop.scientific_name]
    .join(' ')
    .toLowerCase();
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
