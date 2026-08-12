import type { PublishStep } from './plan.js';
import { replaceChildRows, upsertCrop, upsertRevision, type PublishClient } from './supabase.js';

/**
 * Writes one crop, in the order the foreign keys allow.
 *
 * The `crops` row goes first because every other row points at it, the child
 * rows are replaced next, and the revision is appended last. PostgREST offers
 * no transaction to wrap the seven statements in, so the order is what decides
 * what a failure part way through leaves behind: a crop with too few children
 * and no revision for its version, which is the state `planCrop` detects and
 * repairs on the next run.
 *
 * @param client - The client to write with.
 * @param step - A step the planner said writes.
 * @throws {Error} When any statement fails.
 */
export async function applyStep(client: PublishClient, step: PublishStep): Promise<void> {
  const { rows } = step;
  const cropId = await upsertCrop(client, rows.crop);

  await replaceChildRows(client, 'crop_stages', cropId, rows.stages);
  await replaceChildRows(client, 'crop_greenhouse_targets', cropId, rows.greenhouseTargets);
  await replaceChildRows(client, 'crop_problems', cropId, rows.problems);
  await replaceChildRows(client, 'crop_sources', cropId, rows.sources);
  await replaceChildRows(client, 'crop_conflicts', cropId, rows.conflicts);

  await upsertRevision(client, cropId, rows.crop.published_version, rows.crop.document);
}
