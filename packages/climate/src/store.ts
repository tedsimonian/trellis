import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { CLIMATE_DIR } from '@trellis/config';
import { climateCellSchema, dayOfYear, fromDayOfYear, type ClimateCell } from '@trellis/domain';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

function fileNameFor(cellKey: string): string {
  return `${cellKey.replace(',', '_')}.yaml`;
}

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

export function frostDateIn(year: number, dayOfYearValue: number): Date {
  return fromDayOfYear(year, dayOfYearValue);
}

export function daysFromFrostDay(at: Date, dayOfYearValue: number): number {
  return dayOfYear(at) - dayOfYearValue;
}
