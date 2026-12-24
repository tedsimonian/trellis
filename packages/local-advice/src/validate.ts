import { readdir } from 'node:fs/promises';

import { CROP_DIR } from '@trellis/config';

import {
  loadLocalAdvicePlaces,
  type LocalAdviceLoadFailure,
  type LocalAdviceLoadResult,
} from './load.js';
import type { LocalAdvicePlace } from './schema.js';

async function cropSlugs(): Promise<ReadonlySet<string>> {
  const entries = await readdir(CROP_DIR);
  return new Set(
    entries.filter((name) => name.endsWith('.yaml')).map((name) => name.slice(0, -'.yaml'.length)),
  );
}

function unknownCropFailure(
  file: string,
  crops: readonly string[],
  known: ReadonlySet<string>,
): LocalAdviceLoadFailure | null {
  const unknown = crops.filter((slug) => !known.has(slug));
  if (unknown.length === 0) return null;
  return { file, problem: `These crop slugs are not in the catalogue: ${unknown.join(', ')}.` };
}

function cropFailures(
  place: LocalAdvicePlace,
  known: ReadonlySet<string>,
): readonly LocalAdviceLoadFailure[] {
  return place.facts.flatMap((fact) => {
    const problem = unknownCropFailure(`${place.id}.yaml`, fact.crops, known);
    return problem === null ? [] : [problem];
  });
}

export async function loadValidatedLocalAdvicePlaces(): Promise<LocalAdviceLoadResult> {
  const loaded = await loadLocalAdvicePlaces();
  const known = await cropSlugs();
  const failures = [...loaded.failures];
  const places: LocalAdvicePlace[] = [];
  for (const place of loaded.places) {
    const problems = cropFailures(place, known);
    failures.push(...problems);
    if (problems.length === 0) places.push(place);
  }
  return { places, failures };
}
