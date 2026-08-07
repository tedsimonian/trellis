import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { CLIMATE_DIR } from '@trellis/config';
import { climateCellSchema, dayOfYear, fromDayOfYear, type ClimateCell } from '@trellis/domain';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

/** The file one cell lives in. The key contains a comma, which a filename should not. */
function fileNameFor(cellKey: string): string {
  return `${cellKey.replace(',', '_')}.yaml`;
}

/**
 * Reads every precomputed climate cell.
 *
 * @param directory - Where the cells live. Defaults to `data/climate`.
 * @returns The cells, indexed by cell key.
 */
export async function loadClimateCells(
  directory: string = CLIMATE_DIR,
): Promise<ReadonlyMap<string, ClimateCell>> {
  const entries = await readdir(directory);
  const cells = new Map<string, ClimateCell>();
  for (const file of entries.filter((name) => name.endsWith('.yaml')).sort()) {
    const text = await readFile(path.join(directory, file), 'utf8');
    const cell = climateCellSchema.parse(parseYaml(text));
    cells.set(cell.cell_key, cell);
  }
  return cells;
}

/**
 * Writes one cell, overwriting any previous derivation for the same coordinate.
 *
 * @param cell - The derived cell.
 * @param directory - Where to write it. Defaults to `data/climate`.
 * @returns The path written.
 */
export async function writeClimateCell(
  cell: ClimateCell,
  directory: string = CLIMATE_DIR,
): Promise<string> {
  const target = path.join(directory, fileNameFor(cell.cell_key));
  const banner =
    '# GENERATED FILE. Regenerate with: pnpm climate:derive -- --latitude <lat> --longitude <lon>\n' +
    '# Every number here is counted from a reanalysis archive. See source_note.\n';
  await writeFile(target, banner + stringifyYaml(cell), 'utf8');
  return target;
}

/**
 * The calendar date a frost percentile falls on, in a given year.
 *
 * @param year - The year to place the day of year in.
 * @param dayOfYearValue - The percentile's day of year.
 * @returns A UTC date at midnight.
 */
export function frostDateIn(year: number, dayOfYearValue: number): Date {
  return fromDayOfYear(year, dayOfYearValue);
}

/**
 * How many days separate a date from a frost percentile in the same year.
 *
 * Positive means the date is after the frost date.
 *
 * @param at - The date in question.
 * @param dayOfYearValue - The percentile's day of year.
 * @returns Whole days.
 */
export function daysFromFrostDay(at: Date, dayOfYearValue: number): number {
  return dayOfYear(at) - dayOfYearValue;
}
