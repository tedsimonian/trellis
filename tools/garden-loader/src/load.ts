import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { climateCellKey, guardFrostDates, loadClimateCells } from '@trellis/climate';
import { DATA_DIR } from '@trellis/config';
import { lintCropSet, loadCropRecords, type CropRecord } from '@trellis/crop-schema';
import {
  type CalendarDay,
  type ClimateCell,
  type GardenSpace,
  gardenSpaceSchema,
} from '@trellis/domain';
import { parse as parseYaml } from 'yaml';

export interface GuardedCell {
  readonly cell: ClimateCell;
  readonly warning: string | null;
}

export function resolveSpacePath(given: string): string {
  return path.isAbsolute(given) ? given : path.join(DATA_DIR, given);
}

export async function loadSpaceFile(given: string): Promise<GardenSpace> {
  return gardenSpaceSchema.parse(parseYaml(await readFile(resolveSpacePath(given), 'utf8')));
}

export async function loadSpaceFiles(
  given: readonly string[],
): Promise<readonly [GardenSpace, ...GardenSpace[]]> {
  const spaces = await Promise.all(given.map(loadSpaceFile));
  const [first, ...rest] = spaces;
  if (first === undefined) throw new Error('Missing --space. Name one file per garden space.');
  return [first, ...rest];
}

export async function loadValidatedCrops(): Promise<readonly CropRecord[]> {
  const { records, failures } = await loadCropRecords();
  if (failures.length > 0) {
    for (const failure of failures) console.error(`${failure.file}: ${failure.problem}`);
    throw new Error(
      `${String(failures.length)} crop records failed to load. Run pnpm crops:validate.`,
    );
  }
  const issues = lintCropSet(records);
  if (issues.length > 0) {
    throw new Error(`${String(issues.length)} crop consistency issues. Run pnpm crops:validate.`);
  }
  return records;
}

function deriveHint(space: GardenSpace, today: string): string {
  const { latitude, longitude, timezone } = space.location;
  return (
    `  pnpm climate:derive -- --latitude ${String(latitude)} ` +
    `--longitude ${String(longitude)} --timezone ${timezone} --today ${today}`
  );
}

export async function loadGuardedCell(
  space: GardenSpace,
  today: CalendarDay,
): Promise<GuardedCell> {
  const key = climateCellKey(space.location.latitude, space.location.longitude);
  const measured = (await loadClimateCells()).get(key);
  if (measured === undefined) {
    throw new Error(`No climate cell for ${key}. Derive one with:\n${deriveHint(space, today)}`);
  }
  return guardFrostDates(measured);
}
