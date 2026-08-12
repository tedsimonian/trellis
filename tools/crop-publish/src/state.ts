import type { ChildRowCounts, PublishedCrop } from './plan.js';
import {
  countChildRowsByCrop,
  readPublishedCrops,
  readRevisionKeys,
  revisionKey,
  type PublishClient,
} from './supabase.js';

/**
 * The five child tables, against the field each is counted into.
 *
 * One list, read by the reader below and by the planner's gap check, so the two
 * cannot come to disagree about which tables make a crop whole.
 */
const CHILD_TABLES = {
  stages: 'crop_stages',
  greenhouseTargets: 'crop_greenhouse_targets',
  problems: 'crop_problems',
  sources: 'crop_sources',
  conflicts: 'crop_conflicts',
} as const satisfies Record<keyof ChildRowCounts, string>;

/**
 * Reads everything the database already holds about the crop catalogue.
 *
 * One pass over each table rather than a query per crop, because the decision
 * needs every crop's counts and a per-crop round trip turns a catalogue of
 * forty crops into two hundred requests.
 *
 * @param client - The client to read with.
 * @returns What is published, against the slug it is published under.
 * @throws {Error} When any read fails.
 */
export async function readPublishedCatalogue(
  client: PublishClient,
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

/**
 * How many rows one crop has in a counted table.
 *
 * A crop with no rows at all is absent from the map rather than present with a
 * zero, and zero is the honest reading of that: nothing was written for it.
 *
 * @param counts - The counts for one table.
 * @param cropId - The crop to look up.
 * @returns The count, or zero.
 */
function countIn(counts: ReadonlyMap<string, number>, cropId: string): number {
  return counts.get(cropId) ?? 0;
}
