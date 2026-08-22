import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { climateCellKey, guardFrostDates, loadClimateCells } from '@trellis/climate';
import { DATA_DIR } from '@trellis/config';
import { lintCropSet, loadCropRecords, type CropRecord } from '@trellis/crop-schema';
import { gardenSpaceSchema, type ClimateCell, type GardenSpace } from '@trellis/domain';
import { parse as parseYaml } from 'yaml';

/**
 * Reading the curated world a command line tool plans against.
 *
 * Three tools open the same three things in the same order before they can do
 * anything: the garden, the crop catalogue, and the climate cell for where the
 * garden is. Each had grown its own copy of that preamble, with its own wording
 * for the same failures, which is how two tools come to disagree about what a
 * missing climate cell means.
 *
 * This reads files, so it is a tool-side module and not a package the phone can
 * reach: `@trellis/crop-schema` here is the loader half rather than the
 * Metro-bundlable `/pure` half.
 */

/** A cell the terrain guard has already had its say about. */
export interface GuardedCell {
  /** What the gardener is planned against, which may not be what was measured. */
  readonly cell: ClimateCell;
  /** What the guard said, or null where it had nothing to say. */
  readonly warning: string | null;
}

/** Resolves `fixtures/x.yaml` against `data/`, and leaves an absolute path alone. */
export function resolveSpacePath(given: string): string {
  return path.isAbsolute(given) ? given : path.join(DATA_DIR, given);
}

/**
 * One garden space, read off disk and validated.
 *
 * @param given - A path under `data/`, or an absolute one.
 * @returns The validated space.
 */
export async function loadSpaceFile(given: string): Promise<GardenSpace> {
  return gardenSpaceSchema.parse(parseYaml(await readFile(resolveSpacePath(given), 'utf8')));
}

/**
 * A garden of one or more spaces, read off disk and validated.
 *
 * The return type is a tuple with a rest rather than a plain array, so the
 * first space is a value rather than something the caller has to guard. Every
 * reader of a garden wants it: the units, the coordinate and the timezone are
 * account level, so one space answers for all of them.
 *
 * @param given - One path per space, each under `data/` or absolute.
 * @returns The validated spaces, in the order they were named.
 * @throws {Error} When no path is given, because a garden with no space in it
 *         is not a garden the engine can plan for.
 */
export async function loadSpaceFiles(
  given: readonly string[],
): Promise<readonly [GardenSpace, ...GardenSpace[]]> {
  const spaces = await Promise.all(given.map(loadSpaceFile));
  const [first, ...rest] = spaces;
  if (first === undefined) throw new Error('Missing --space. Name one file per garden space.');
  return [first, ...rest];
}

/**
 * Every curated crop record, loaded and held to the cross-crop linter.
 *
 * The linter runs here rather than at each call site because a record set that
 * fails it is not a smaller catalogue, it is a catalogue nobody should plan
 * against: two crops sharing a scientific name means one of the two records is
 * about a plant that is not what it says it is.
 *
 * @returns Every record.
 * @throws {Error} When a record fails to load or the set fails the linter.
 */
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

/** What to run when no cell has been derived for a garden yet. */
function deriveHint(space: GardenSpace, today: string): string {
  const { latitude, longitude, timezone } = space.location;
  return (
    `  pnpm climate:derive -- --latitude ${String(latitude)} ` +
    `--longitude ${String(longitude)} --timezone ${timezone} --today ${today}`
  );
}

/**
 * The climate cell for a garden, after the terrain guard has run.
 *
 * The guard runs here on purpose, between reading the cell and planning against
 * it. `data/climate` records what the archive measured; where that measurement
 * cannot be trusted, this is what the gardener is planned for instead. Every
 * edge that plans against a cell has to do this, so doing it inside the read is
 * what stops one of them forgetting.
 *
 * @param space - The garden, which carries the coordinate.
 * @param today - The date to print in the derive hint, when there is no cell.
 * @returns The guarded cell and whatever the guard had to say.
 * @throws {Error} When no cell has been derived for the garden's coordinate.
 */
export async function loadGuardedCell(space: GardenSpace, today: string): Promise<GuardedCell> {
  const key = climateCellKey(space.location.latitude, space.location.longitude);
  const measured = (await loadClimateCells()).get(key);
  if (measured === undefined) {
    throw new Error(`No climate cell for ${key}. Derive one with:\n${deriveHint(space, today)}`);
  }
  return guardFrostDates(measured);
}
