import { tokens } from '@trellis/design-tokens';

import { drawnTextWidth } from '../layout/text-advance';
import {
  CONDITION_MARK_GAP,
  CONDITION_SHAPE_SIZE,
  CONDITION_SHAPE_TO_WORD_GAP,
} from './condition-appearance';
import { CROP_STATUSES, type CropStatus } from './conditions';
import { CONDITION_LABEL } from './copy';
import type { CatalogueRow } from './shortlist';

export const CATALOGUE_FILTERS = ['everything', ...CROP_STATUSES] as const;

export type CatalogueFilter = (typeof CATALOGUE_FILTERS)[number];

export type CatalogueArrangement = 'grid' | 'list';

export const CATALOGUE_COLUMN_GAP = tokens.space.sm;

const MARKS_ON_A_ROW = 2;

const WIDEST_MARK: number = Math.max(
  ...Object.values(CONDITION_LABEL).map(
    (label) =>
      CONDITION_SHAPE_SIZE + CONDITION_SHAPE_TO_WORD_GAP + drawnTextWidth(label, 'counted'),
  ),
);

const CARD_CHROME: number = tokens.space.md * 2 + tokens.border.hairline * 2 + tokens.border.heavy;

const CARD_MIN_WIDTH: number =
  CARD_CHROME + MARKS_ON_A_ROW * WIDEST_MARK + (MARKS_ON_A_ROW - 1) * CONDITION_MARK_GAP;

function columnsThatFit(width: number): number {
  const perColumn = CARD_MIN_WIDTH + CATALOGUE_COLUMN_GAP;
  return Math.max(1, Math.floor((width + CATALOGUE_COLUMN_GAP) / perColumn));
}

const GRID_MIN_COLUMNS = 2;

export function catalogueArrangement(
  chosen: CatalogueArrangement | null,
  width: number,
): CatalogueArrangement {
  if (chosen !== null) return chosen;
  return columnsThatFit(width) > 1 ? 'grid' : 'list';
}

export function catalogueColumns(chosen: CatalogueArrangement | null, width: number): number {
  if (catalogueArrangement(chosen, width) === 'list') return 1;
  return Math.max(GRID_MIN_COLUMNS, columnsThatFit(width));
}

function searchedFor(search: string): string {
  return search.trim().toLowerCase();
}

function matchesSearch(row: CatalogueRow, search: string): boolean {
  const wanted = searchedFor(search);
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

export function gridLines(
  rows: readonly CatalogueRow[],
  columns: number,
): readonly (readonly (CatalogueRow | null)[])[] {
  const lines: (CatalogueRow | null)[][] = [];
  for (let start = 0; start < rows.length; start += columns) {
    const line: (CatalogueRow | null)[] = rows.slice(start, start + columns);
    while (line.length < columns) line.push(null);
    lines.push(line);
  }
  return lines;
}
