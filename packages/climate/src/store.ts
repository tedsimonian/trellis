import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { CLIMATE_DIR } from '@trellis/config';
import { climateCellSchema, dayOfYear, fromDayOfYear, type ClimateCell } from '@trellis/domain';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

const CONTENT_HASH_PREFIX = '# content-sha256: ';

function fileNameFor(cellKey: string): string {
  return `${cellKey.replace(',', '_')}.yaml`;
}

function contentHash(cell: ClimateCell): string {
  return createHash('sha256')
    .update(JSON.stringify(climateCellSchema.parse(cell)))
    .digest('hex');
}

function bannerHash(text: string): string | undefined {
  return text
    .split('\n')
    .find((line) => line.startsWith(CONTENT_HASH_PREFIX))
    ?.slice(CONTENT_HASH_PREFIX.length)
    .trim();
}

async function cellFileNames(directory: string): Promise<readonly string[]> {
  return (await readdir(directory)).filter((name) => name.endsWith('.yaml')).sort();
}

export async function loadClimateCells(
  directory: string = CLIMATE_DIR,
): Promise<ReadonlyMap<string, ClimateCell>> {
  const cells = new Map<string, ClimateCell>();
  for (const file of await cellFileNames(directory)) {
    const text = await readFile(path.join(directory, file), 'utf8');
    const cell = climateCellSchema.parse(parseYaml(text));
    cells.set(cell.cell_key, cell);
  }
  return cells;
}

export async function editedClimateCells(
  directory: string = CLIMATE_DIR,
): Promise<{ readonly checked: number; readonly edited: readonly string[] }> {
  const files = await cellFileNames(directory);
  const edited: string[] = [];
  for (const file of files) {
    const text = await readFile(path.join(directory, file), 'utf8');
    try {
      const cell = climateCellSchema.parse(parseYaml(text));
      if (bannerHash(text) !== contentHash(cell)) edited.push(file);
    } catch {
      edited.push(file);
    }
  }
  return { checked: files.length, edited };
}

export async function writeClimateCell(
  cell: ClimateCell,
  directory: string = CLIMATE_DIR,
): Promise<string> {
  const target = path.join(directory, fileNameFor(cell.cell_key));
  const body = stringifyYaml(cell);
  const banner =
    '# GENERATED FILE. Regenerate with: pnpm climate:derive -- --latitude <lat> --longitude <lon>\n' +
    '# Every number here is counted from a reanalysis archive. See source_note.\n' +
    `${CONTENT_HASH_PREFIX}${contentHash(cell)}\n`;
  await writeFile(target, banner + body, 'utf8');
  return target;
}

export function frostDateIn(year: number, dayOfYearValue: number): Date {
  return fromDayOfYear(year, dayOfYearValue);
}

export function daysFromFrostDay(at: Date, dayOfYearValue: number): number {
  return dayOfYear(at) - dayOfYearValue;
}
