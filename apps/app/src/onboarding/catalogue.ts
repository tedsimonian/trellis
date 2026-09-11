import { bandFor, type WidthBand } from '../layout/width';
import { CROP_STATUSES, type CropStatus } from './conditions';
import type { CatalogueRow } from './shortlist';

/**
 * Narrowing and arranging the catalogue of every plant there is.
 *
 * The captain's playtest of 11 September 2026 asked for four things about this
 * view and every one of them is here rather than in the drawing: "Have a
 * dynamic list / grid view option, and have it filterable and searchable", and
 * "We want to list every plant there is, and allow the user to make the
 * decision."
 *
 * So nothing in this module ever drops a crop for being a poor fit. A filter is
 * the gardener asking to see one status, a search is the gardener naming a
 * plant, and both are answers the gardener gave; what the old list did instead
 * was decide for them, which is the whole of what the playtest refused.
 *
 * It is pure TypeScript with no React and no device in it, which is
 * `layout/width.ts`'s own rule about a decision: how many columns a band gets
 * and what a search matches are both claims a test can make without a renderer.
 */

/**
 * What a gardener can narrow the catalogue down to.
 *
 * `everything` first because that is where the view opens, then the three
 * statuses in their own order, which runs from the crop that fits to the one
 * that cannot grow here. Read off `CROP_STATUSES` rather than written out, so a
 * fourth status reaches this list the day it is declared.
 */
export const CATALOGUE_FILTERS = ['everything', ...CROP_STATUSES] as const;

/** One of those. */
export type CatalogueFilter = (typeof CATALOGUE_FILTERS)[number];

/**
 * Whether the catalogue is drawn as cards across or as rows down.
 *
 * The captain asked for both and for the choice: "make it a grid format so we
 * can see more at one time, but on smaller screens make it a list", then "Have
 * a dynamic list / grid view option". So the band answers it and the gardener
 * can overrule the band.
 */
export type CatalogueArrangement = 'grid' | 'list';

/**
 * How many cards stand across at each width, where the gardener has not said.
 *
 * A narrow window is one column, which is the list every card in the design
 * system draws. The two wider bands are the same arrangement with more of it
 * across, which is what the captain asked the grid for: seeing more at one
 * time. Three is the ceiling rather than a figure that keeps climbing, because
 * a card carries a name, a status and a row per condition, and a fourth column
 * at 840dp leaves each of them under 200dp.
 */
const COLUMNS_BY_BAND: Readonly<Record<WidthBand, number>> = {
  narrow: 1,
  medium: 2,
  wide: 3,
};

/**
 * How many columns the grid takes when the gardener chose it.
 *
 * Two, because a grid a gardener asked for on a phone has to be a grid: one
 * column is the list they could have chosen instead, so honouring the press
 * with a single column would be refusing it quietly.
 */
const GRID_MIN_COLUMNS = 2;

/**
 * Which arrangement is drawn.
 *
 * @param chosen - What the gardener pressed, or null where they have not.
 * @param width - The window's width in dp.
 * @returns Grid or list.
 */
export function catalogueArrangement(
  chosen: CatalogueArrangement | null,
  width: number,
): CatalogueArrangement {
  if (chosen !== null) return chosen;
  return COLUMNS_BY_BAND[bandFor(width)] > 1 ? 'grid' : 'list';
}

/**
 * How many cards stand across.
 *
 * A list is one column whatever the window is, and a grid is the band's own
 * answer floored at `GRID_MIN_COLUMNS` so a grid the gardener asked for is
 * really drawn as one.
 *
 * @param chosen - What the gardener pressed, or null where they have not.
 * @param width - The window's width in dp.
 * @returns The count of columns, which is one or more.
 */
export function catalogueColumns(chosen: CatalogueArrangement | null, width: number): number {
  const band = COLUMNS_BY_BAND[bandFor(width)];
  if (catalogueArrangement(chosen, width) === 'list') return 1;
  return Math.max(GRID_MIN_COLUMNS, band);
}

/**
 * What a search of this text is really looking for.
 *
 * Trimmed and lower cased, so a gardener who typed a trailing space or the
 * capital their keyboard offered finds the same plants.
 *
 * @param search - Whatever is in the field.
 * @returns The comparable form, which is empty where nothing was typed.
 */
function searchedFor(search: string): string {
  return search.trim().toLowerCase();
}

/**
 * Whether one row answers to what the gardener typed.
 *
 * Both names, because the catalogue publishes both and a gardener who knows a
 * plant by its botanical name is naming the same plant. An empty search matches
 * everything, which is what makes it the resting state rather than a filter
 * nobody asked for.
 *
 * @param row - The row and the crop behind it.
 * @param search - Whatever is in the field.
 * @returns True where the row should be drawn.
 */
export function matchesSearch(row: CatalogueRow, search: string): boolean {
  const wanted = searchedFor(search);
  if (wanted === '') return true;
  const names = `${row.crop.common_name} ${row.crop.scientific_name}`.toLowerCase();
  return names.includes(wanted);
}

/**
 * The rows this search leaves.
 *
 * @param rows - Every plant there is.
 * @param search - Whatever is in the field.
 * @returns The rows that answer to it, in the order they were given.
 */
export function searchedCatalogue(
  rows: readonly CatalogueRow[],
  search: string,
): readonly CatalogueRow[] {
  return rows.filter((row) => matchesSearch(row, search));
}

/** What the gardener has narrowed the catalogue to. */
export interface CatalogueNarrowing {
  readonly search: string;
  readonly filter: CatalogueFilter;
}

/**
 * The rows both of the gardener's answers leave.
 *
 * The search runs first and the filter second, which is the order the counts
 * are taken in: a filter names how many of the searched plants are in each
 * status, so filtering before searching would count plants the search has
 * already taken off the screen.
 *
 * @param rows - Every plant there is.
 * @param narrowing - What the gardener typed and pressed.
 * @returns The rows to draw, in the order they were given.
 */
export function narrowedCatalogue(
  rows: readonly CatalogueRow[],
  narrowing: CatalogueNarrowing,
): readonly CatalogueRow[] {
  const searched = searchedCatalogue(rows, narrowing.search);
  if (narrowing.filter === 'everything') return searched;
  return searched.filter((row) => row.report.status === narrowing.filter);
}

/**
 * How many plants each filter would leave, so the control can say so.
 *
 * A total `Record` written as an object literal rather than a loop over the
 * filters, which is the house rule about a closed set said about arithmetic: a
 * fourth status has to be given a line here before this compiles, and a loop
 * would have counted it silently under whatever key it invented.
 *
 * @param rows - Every plant there is.
 * @param search - Whatever is in the field.
 * @returns One count per filter, over the searched rows.
 */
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

/**
 * The rows laid out as lines of a grid, padded so the last line does not
 * stretch.
 *
 * A line is drawn as a row of cells that each take an equal share of it, so a
 * last line holding one card of three would draw that card three times the
 * width of every card above it. The padding is what stops that: a `null` cell
 * is a gap the drawing leaves empty, which is the same figure as a card and
 * carries nothing.
 *
 * It is here rather than in the drawing because it is arithmetic over a list,
 * which is what this module is for, and because a grid that loses or repeats a
 * plant is a claim a test can make without a renderer.
 *
 * @param rows - The plants to draw, in the order they are drawn.
 * @param columns - How many cards stand across, which is one or more.
 * @returns One line per row of the grid, each exactly `columns` long.
 */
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
