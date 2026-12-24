import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { climateCellKey } from '@trellis/climate/pure';
import { LOCAL_ADVICE_DIR } from '@trellis/config';
import { err, ok, type Result } from '@trellis/domain';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

import { localAdvicePlaceSchema, type LocalAdvicePlace } from './schema.js';

export interface LocalAdviceLoadFailure {
  readonly file: string;
  readonly problem: string;
}

function failure(file: string, problem: string): Result<never, LocalAdviceLoadFailure> {
  return err({ file, problem });
}

function yamlDocument(file: string, text: string): Result<unknown, LocalAdviceLoadFailure> {
  try {
    return ok(parseYaml(text));
  } catch (error) {
    return failure(file, error instanceof Error ? error.message : String(error));
  }
}

function parsedPlace(
  file: string,
  document: unknown,
): Result<LocalAdvicePlace, LocalAdviceLoadFailure> {
  const parsed = localAdvicePlaceSchema.safeParse(document);
  if (parsed.success) return ok(parsed.data);
  return failure(file, z.prettifyError(parsed.error));
}

function namedLikeItsFile(
  file: string,
  place: LocalAdvicePlace,
): Result<LocalAdvicePlace, LocalAdviceLoadFailure> {
  const id = path.basename(file, '.yaml');
  if (place.id === id) return ok(place);
  return failure(
    file,
    `The place id is "${place.id}" but the file is named "${id}.yaml". They must agree.`,
  );
}

function missingCellKey(place: LocalAdvicePlace): boolean {
  return place.match.climate_cell && place.cell_key === undefined;
}

function roundedCell(place: LocalAdvicePlace): string | null {
  if (place.latitude === undefined) return null;
  if (place.longitude === undefined) return null;
  return climateCellKey(place.latitude, place.longitude);
}

function coordinatesDisagree(place: LocalAdvicePlace): string | null {
  const expected = roundedCell(place);
  if (expected === null) return null;
  if (place.cell_key === expected) return null;
  return `The cell_key is "${place.cell_key ?? ''}" but the coordinates round to "${expected}".`;
}

function climateCellAgrees(
  file: string,
  place: LocalAdvicePlace,
): Result<LocalAdvicePlace, LocalAdviceLoadFailure> {
  if (missingCellKey(place)) return failure(file, 'A climate-cell match needs a cell_key.');
  const problem = coordinatesDisagree(place);
  if (problem === null) return ok(place);
  return failure(file, problem);
}

export function parseLocalAdvicePlace(
  file: string,
  text: string,
): Result<LocalAdvicePlace, LocalAdviceLoadFailure> {
  const document = yamlDocument(file, text);
  if (!document.ok) return document;
  const parsed = parsedPlace(file, document.value);
  if (!parsed.ok) return parsed;
  const named = namedLikeItsFile(file, parsed.value);
  if (!named.ok) return named;
  return climateCellAgrees(file, named.value);
}

export interface LocalAdviceLoadResult {
  readonly places: readonly LocalAdvicePlace[];
  readonly failures: readonly LocalAdviceLoadFailure[];
}

async function yamlNames(directory: string): Promise<readonly string[]> {
  const entries = await readdir(directory);
  return entries.filter((name) => name.endsWith('.yaml')).toSorted();
}

export async function loadLocalAdvicePlaces(
  directory: string = LOCAL_ADVICE_DIR,
): Promise<LocalAdviceLoadResult> {
  const places: LocalAdvicePlace[] = [];
  const failures: LocalAdviceLoadFailure[] = [];
  for (const file of await yamlNames(directory)) {
    const result = parseLocalAdvicePlace(file, await readFile(path.join(directory, file), 'utf8'));
    if (result.ok) places.push(result.value);
    else failures.push(result.error);
  }
  return { places, failures };
}
