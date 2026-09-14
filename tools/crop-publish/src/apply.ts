import type { PublishStep } from './plan.js';
import { replaceChildRows, upsertCrop, upsertRevision, type PublishClient } from './supabase.js';

// PostgREST has no transaction to wrap these statements in, so a failure part way through leaves the crop half written.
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
