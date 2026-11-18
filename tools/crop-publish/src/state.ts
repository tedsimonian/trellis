import type { SecretKeyClient } from '@trellis/db/secret-key-client';

import type { ChildRowCounts, PublishedCrop } from './publish-steps.js';
import {
  countChildRowsByCrop,
  readPublishedCrops,
  readRevisionKeys,
  revisionKey,
} from './supabase.js';

const CHILD_TABLES = {
  stages: 'crop_stages',
  greenhouseTargets: 'crop_greenhouse_targets',
  problems: 'crop_problems',
  sources: 'crop_sources',
  conflicts: 'crop_conflicts',
} as const satisfies Record<keyof ChildRowCounts, string>;

export async function readPublishedCatalogue(
  client: SecretKeyClient,
): Promise<ReadonlyMap<string, PublishedCrop>> {
  const [crops, revisions, stages, greenhouseTargets, problems, sources, conflicts] =
    await Promise.all([
      readPublishedCrops(client),
      readRevisionKeys(client),
      countChildRowsByCrop(client, CHILD_TABLES.stages),
      countChildRowsByCrop(client, CHILD_TABLES.greenhouseTargets),
      countChildRowsByCrop(client, CHILD_TABLES.problems),
      countChildRowsByCrop(client, CHILD_TABLES.sources),
      countChildRowsByCrop(client, CHILD_TABLES.conflicts),
    ]);

  return new Map(
    crops.map((crop) => [
      crop.slug,
      {
        id: crop.id,
        publishedVersion: crop.published_version,
        document: crop.document,
        childRowCounts: {
          stages: countIn(stages, crop.id),
          greenhouseTargets: countIn(greenhouseTargets, crop.id),
          problems: countIn(problems, crop.id),
          sources: countIn(sources, crop.id),
          conflicts: countIn(conflicts, crop.id),
        },
        hasRevisionForPublishedVersion: revisions.has(revisionKey(crop.id, crop.published_version)),
      },
    ]),
  );
}

function countIn(counts: ReadonlyMap<string, number>, cropId: string): number {
  return counts.get(cropId) ?? 0;
}
